import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as PDFParser from 'pdf2json';

@Injectable()
export class PdfParserService {
  private readonly logger = new Logger(PdfParserService.name);

  /**
   * Parse PDF file dan extract text
   * Menggunakan pdf-parse (primary) dengan fallback ke pdf2json
   */
  async parsePdf(filePath: string): Promise<string> {
    const absolutePath = path.resolve(filePath);

    if (!fs.existsSync(absolutePath)) {
      this.logger.warn(`File not found: ${absolutePath}`);
      return 'File tidak ditemukan';
    }

    // Try pdf-parse first (better quality)
    try {
      const pdfParse = await import('pdf-parse');
      const dataBuffer = fs.readFileSync(absolutePath);
      const data = await pdfParse.default(dataBuffer);

      if (data.text && data.text.trim().length > 0) {
        const cleanedText = this.cleanText(data.text);
        this.logger.debug(
          `pdf-parse extracted ${cleanedText.length} chars from ${path.basename(filePath)}`,
        );
        return cleanedText;
      }
    } catch (error) {
      this.logger.warn(
        `pdf-parse failed for ${path.basename(filePath)}: ${error.message}, trying pdf2json fallback`,
      );
    }

    // Fallback to pdf2json
    return this.parsePdfWithPdf2Json(absolutePath, filePath);
  }

  /**
   * Fallback parser menggunakan pdf2json
   */
  private parsePdfWithPdf2Json(absolutePath: string, originalPath: string): Promise<string> {
    const pdfParser = new (PDFParser as any)(null, 1);

    return new Promise((resolve, reject) => {
      pdfParser.on('pdfParser_dataError', (err) => {
        this.logger.error(
          `pdf2json failed for ${path.basename(originalPath)}: ${err.parserError}`,
        );
        reject(err.parserError);
      });

      pdfParser.on('pdfParser_dataReady', () => {
        const text = pdfParser.getRawTextContent();
        if (text && text.trim().length > 0) {
          const cleanedText = this.cleanText(text);
          this.logger.debug(
            `pdf2json extracted ${cleanedText.length} chars from ${path.basename(originalPath)}`,
          );
          resolve(cleanedText);
        } else {
          this.logger.warn(`pdf2json extracted empty text from ${path.basename(originalPath)}`);
          resolve('');
        }
      });

      pdfParser.loadPDF(absolutePath);
    });
  }

  /**
   * Clean extracted text:
   * - Normalize whitespace
   * - Remove control characters
   * - Join hyphenated words
   * - Preserve structure (Pasal, Ayat patterns)
   */
  private cleanText(text: string): string {
    let cleaned = text;

    // Remove control characters (except newline, tab)
    cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // Join hyphenated words at line breaks (e.g., "per-\naturan" -> "peraturan")
    cleaned = cleaned.replace(/(\w)-\s*\n\s*(\w)/g, '$1$2');

    // Normalize multiple spaces to single space
    cleaned = cleaned.replace(/[ \t]+/g, ' ');

    // Normalize line endings
    cleaned = cleaned.replace(/\r\n/g, '\n');

    // Remove excessive blank lines (keep max 2)
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

    // Trim each line
    cleaned = cleaned
      .split('\n')
      .map((line) => line.trim())
      .join('\n');

    // Final trim
    cleaned = cleaned.trim();

    return cleaned;
  }
}
