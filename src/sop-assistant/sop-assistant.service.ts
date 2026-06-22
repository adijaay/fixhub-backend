import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { SummaryService } from 'src/ai/summary.service';
import { SearchQueryDTO } from './dto/search-query.dto';

@Injectable()
export class SopAssistantService {
  private readonly logger = new Logger(SopAssistantService.name);
  private readonly TOTAL_PROMPT_BUDGET = 30000; // Total chars budget for all documents sent to Gemini

  // Relevance score weights
  private readonly WEIGHT_TITLE = 10;
  private readonly WEIGHT_TYPE = 3;
  private readonly WEIGHT_CLASSIFICATION = 2;
  private readonly WEIGHT_DOC_NUMBER = 5;
  private readonly WEIGHT_EXTRACTED_TEXT = 1;

  // Indonesian stopwords (expanded for legal/regulatory text)
  private readonly STOPWORDS = new Set([
    // Common Indonesian stopwords
    'saya', 'mau', 'buat', 'tentang', 'cari', 'yang', 'dan', 'atau',
    'untuk', 'dari', 'dengan', 'pada', 'adalah', 'ini', 'itu', 'di',
    'ke', 'a', 'the', 'bisa', 'tolong', 'mohon', 'ada', 'tidak',
    'juga', 'akan', 'sudah', 'belum', 'harus', 'dapat', 'oleh',
    'agar', 'supaya', 'kalau', 'jika', 'saat', 'ketika', 'bagai',
    'seperti', 'tapi', 'tetapi', 'namun', 'karena', 'sebab',
    'jadi', 'maka', 'serta', 'apa', 'berapa', 'mana',
    'siapa', 'mengapa', 'bagaimana', 'dimana', 'kapan', 'hal',
    'tersebut', 'terkait', 'berdasarkan', 'sesuai', 'perihal',
    'kepada', 'hanya', 'lebih', 'sangat', 'atas', 'bawah',
    'antara', 'tiap', 'setiap', 'banyak', 'sedikit', 'semua',
    'lain', 'lainnya', 'yakni', 'yaitu', 'bahkan', 'para',
    'selain', 'dalam', 'luar', 'sebagian',
    // Legal/regulatory stopwords (too generic)
    'tahun', 'nomor', 'bab', 'pasal', 'ayat', 'bagian', 'huruf',
    'angka', 'poin', 'lampiran', 'peraturan', 'perihal', 'dasar',
    'menimbang', 'mengingat', 'memutuskan', 'menetapkan',
  ]);

  constructor(
    private prisma: PrismaService,
    private summaryService: SummaryService,
  ) {}

  async searchAndAnalyze(query: SearchQueryDTO) {
    const { question, type, category_id, limit = 10, min_relevance_score = 0 } = query;

    // Step 1: Extract keywords
    const keywords = this.extractKeywords(question);
    if (keywords.length === 0) {
      return {
        question,
        keywords: [],
        total_documents_found: 0,
        total_pdf_analyzed: 0,
        matched_documents: [],
        ai_analysis: '<p>Pertanyaan terlalu singkat atau tidak mengandung kata kunci yang valid.</p>',
      };
    }

    // Step 2: Search dengan relevance scoring
    const matched = await this.searchFromDatabase(keywords, type, category_id, limit, min_relevance_score);

    if (matched.length === 0) {
      return {
        question,
        keywords,
        total_documents_found: 0,
        total_pdf_analyzed: 0,
        matched_documents: [],
        ai_analysis: '<p>Tidak ditemukan dokumen yang relevan dengan pertanyaan Anda.</p>',
      };
    }

    // Step 3: Build prompt dari teks yang sudah ada di DB
    const docsForPrompt = matched.filter(m => m.extractedText && m.extractedText.length > 0);

    let aiAnalysis = '';
    if (docsForPrompt.length > 0) {
      try {
        const prompt = this.buildGeminiPrompt(question, matched, docsForPrompt);
        const result = await this.summaryService.generateSummary(prompt, 0.2);
        aiAnalysis = result.data || '<p>Tidak ada hasil analisis dari AI.</p>';
      } catch (error) {
        this.logger.error(`Gemini API error: ${error.message}`);
        aiAnalysis = `<p><strong>Catatan:</strong> Analisis AI tidak tersedia (${error.message}). Berikut dokumen terkait yang ditemukan berdasarkan relevansi.</p>`;
      }
    } else {
      aiAnalysis = '<p>Dokumen ditemukan namun tidak memiliki teks yang telah diekstrak dari PDF.</p>';
    }

    // Step 4: Build response
    const matchedDocuments = matched.map((m) => ({
      id: m.policy.id,
      title: m.policy.title,
      type: m.policy.type,
      document_number: m.policy.document_number,
      document_classification: m.policy.document_classification,
      effective_date: m.policy.effective_date,
      revision: m.policy.revision,
      relevance_score: m.score,
      category: m.policy.category ? { id: m.policy.category.id, name: m.policy.category.name } : null,
      owner: m.policy.owner ? { id: m.policy.owner.id, name: m.policy.owner.name } : null,
      attachments: m.attachments,
      has_extracted_text: !!m.extractedText,
    }));

    return {
      question,
      keywords,
      total_documents_found: matched.length,
      total_pdf_analyzed: docsForPrompt.length,
      matched_documents: matchedDocuments,
      ai_analysis: aiAnalysis,
    };
  }

  private async searchFromDatabase(
    keywords: string[],
    type?: string,
    categoryId?: number,
    limit = 10,
    minRelevanceScore = 0,
  ) {
    // Build where clause for Standard_Policy
    const policyWhere: any = { status: true };
    if (type) policyWhere.type = type;
    if (categoryId) policyWhere.categoriesId = categoryId;

    // Get all active policies (with optional filters)
    const allPolicies = await this.prisma.standard_Policy.findMany({
      where: policyWhere,
      include: {
        category: true,
        owner: { select: { id: true, name: true, unit_code: true } },
        standardspolices_docsrelated: {
          include: { document: true },
        },
      },
    });

    // Build a map of policyId -> extracted text
    const extractionMap = new Map<number, string>();
    const allDocIds = allPolicies.flatMap(
      (p) => (p.standardspolices_docsrelated || []).map((dr: any) => dr.documentsId),
    );

    if (allDocIds.length > 0) {
      const extractions = await this.prisma.document_Extraction.findMany({
        where: { documentsId: { in: allDocIds } },
      });
      for (const ext of extractions) {
        extractionMap.set(ext.documentsId, ext.extracted_text || '');
      }
    }

    // Score each policy
    const scoredResults: Array<{
      policy: any;
      extractedText: string | null;
      attachments: Array<{ id: number; filename: string; filepath: string }>;
      score: number;
    }> = [];

    for (const policy of allPolicies) {
      let score = 0;
      const titleLower = (policy.title || '').toLowerCase();
      const typeLower = (policy.type || '').toLowerCase();
      const classLower = (policy.document_classification || '').toLowerCase();
      const docNumLower = (policy.document_number || '').toLowerCase();

      for (const kw of keywords) {
        // Title match (highest weight)
        if (titleLower.includes(kw)) score += this.WEIGHT_TITLE;
        // Type match
        if (typeLower.includes(kw)) score += this.WEIGHT_TYPE;
        // Classification match
        if (classLower.includes(kw)) score += this.WEIGHT_CLASSIFICATION;
        // Document number match
        if (docNumLower.includes(kw)) score += this.WEIGHT_DOC_NUMBER;
      }

      // Check extracted text for keyword matches
      let extractedText: string | null = null;
      const docRelations = policy.standardspolices_docsrelated || [];

      for (const dr of docRelations) {
        const doc = dr.document;
        if (!doc) continue;

        const extText = extractionMap.get(doc.id);
        if (extText) {
          if (!extractedText) extractedText = extText;
          else extractedText += '\n\n' + extText;

          // Score based on text matches
          const textLower = extText.toLowerCase();
          for (const kw of keywords) {
            const matches = (textLower.match(new RegExp(this.escapeRegex(kw), 'g')) || []).length;
            // Cap text match contribution per keyword to 5 occurrences
            score += Math.min(matches, 5) * this.WEIGHT_EXTRACTED_TEXT;
          }
        }
      }

      // Minimum match threshold: at least 1 keyword must match something meaningful
      // For single-keyword queries, score >= WEIGHT_TITLE (must match at least title or have many text hits)
      // For multi-keyword queries, require score > 0
      const minScore = keywords.length <= 2
        ? this.WEIGHT_EXTRACTED_TEXT  // very low bar for 1-2 keyword queries
        : this.WEIGHT_EXTRACTED_TEXT * 2;

      if (score >= minScore && score >= minRelevanceScore) {
        scoredResults.push({
          policy,
          extractedText,
          score,
          attachments: docRelations.map((dr: any) => ({
            id: dr.document?.id,
            filename: dr.document?.filename,
            filepath: dr.document?.filepath,
          })),
        });
      }
    }

    // Sort by score DESC, then by effective_date DESC
    scoredResults.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const dateA = a.policy.effective_date ? new Date(a.policy.effective_date).getTime() : 0;
      const dateB = b.policy.effective_date ? new Date(b.policy.effective_date).getTime() : 0;
      return dateB - dateA;
    });

    return scoredResults.slice(0, limit);
  }

  private extractKeywords(question: string): string[] {
    return question
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ') // Replace non-alphanumeric with space (not empty)
      .split(/\s+/)
      .filter((word) => word.length >= 3 && !this.STOPWORDS.has(word));
  }

  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private buildGeminiPrompt(
    question: string,
    allMatched: Array<{ policy: any; score: number }>,
    docsForPrompt: Array<{ policy: any; extractedText: string; score: number }>,
  ): string {
    const docList = allMatched
      .map((m, i) => `${i + 1}. "${m.policy.title}" (Tipe: ${m.policy.type}, No. Dokumen: ${m.policy.document_number || '-'}, Skor Relevansi: ${m.score})`)
      .join('\n');

    // Distribute text budget evenly across documents
    const budgetPerDoc = docsForPrompt.length > 0
      ? Math.floor(this.TOTAL_PROMPT_BUDGET / docsForPrompt.length)
      : this.TOTAL_PROMPT_BUDGET;

    const pdfContents = docsForPrompt
      .map((d, i) => {
        const truncatedText = d.extractedText.substring(0, budgetPerDoc);
        return `--- Dokumen ${i + 1}: "${d.policy.title}" (Skor: ${d.score}) ---\n${truncatedText}`;
      })
      .join('\n\n');

    return `Kamu adalah asisten hukum dan kebijakan yang ahli dalam menganalisis dokumen regulasi, peraturan, dan kebijakan perusahaan di Indonesia.

## Pertanyaan User:
"${question}"

## Dokumen yang ditemukan (${allMatched.length} dokumen, diurutkan berdasarkan relevansi):
${docList}

## Isi Dokumen (teks yang sudah diekstrak dari PDF):
${pdfContents}

## Instruksi:
Berdasarkan dokumen-dokumen di atas, lakukan hal berikut:
1. Identifikasi pasal-pasal, ayat, atau bagian yang relevan dengan pertanyaan user.
2. Untuk setiap pasal yang ditemukan, KUTIP TEKS ASLINYA secara persis dari dokumen (jangan parafrase) dan jelaskan relevansinya dengan pertanyaan.
3. Sebutkan SUMBER dokumen (judul dan nomor dokumen) untuk setiap pasal yang dikutip.
4. Jika ada dokumen yang berisi informasi penting namun tidak memiliki nomor pasal spesifik, tetap sertakan sebagai referensi.
5. Urutkan dari yang paling relevan ke yang kurang relevan.
6. Berikan ringkasan singkat di akhir tentang dokumen mana yang paling relevan dan mengapa.

## Format Output:
Berikan output dalam format HTML yang terstruktur. Gunakan tag HTML: <h3>, <h4>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <blockquote>. JANGAN gunakan markdown. Jika tidak ada pasal yang relevan, beri tahu user bahwa tidak ditemukan pasal yang relevan dengan pertanyaan tersebut.`;
  }
}
