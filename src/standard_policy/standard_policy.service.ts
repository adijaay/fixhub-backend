import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as sanitizeHtml from 'sanitize-html';
import { PdfParserService } from 'src/ai/pdfparse.service';
import { Table, TableAsset } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { logger, LogService, UploadService } from 'src/utils';

@Injectable()
export class StandardPolicyService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
    private pdfParserService: PdfParserService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ title: { contains: data.search } }];
    }

    if (data.categoryId) {
      where.categoryId = Number(data.categoryId);
    }

    if (data.type) {
      where.type = data.type;
    }

    if (data.startDate && data.endDate) {
      where.created_at = {
        gte: new Date(data.startDate),
        lte: new Date(
          new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
        ),
      };
    }

    if (data.status !== undefined) {
      if (data.status === '1') {
        where.status = true;
      } else if (data.status === '0') {
        where.status = false;
      }
    }

    if (data.owner_id) {
      where.owner_id = Number(data.owner_id);
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const sortBy = data.sortBy || 'created_at';
    const order = data.order === 'asc' ? 'asc' : 'desc';

    const skip = (page - 1) * perPage;
    const totalItems = await this.prisma.standard_Policy.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.standard_Policy.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: { [sortBy]: order },
      include: {
        category: true,
        author: {
          select: {
            name: true,
            email: true,
            role: true,
            image: true,
            np: true,
          },
        },
        owner: {
          select: {
            id: true,
            name: true,
            unit_code: true,
          },
        },
        standardspolices_docsrelated: true,
      },
    });

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: items,
    };
  }

  async findOne(id: number) {
    return this.prisma.standard_Policy.findUnique({
      where: {
        id: id,
      },
      include: {
        category: true,
        author: {
          select: {
            name: true,
            email: true,
            role: true,
            image: true,
            np: true,
          },
        },
        owner: {
          select: {
            id: true,
            name: true,
            parent: {
              select: {
                id: true,
                name: true,
              }
            },
            unit_code: true,
          },
        },
        standardspolices_docsrelated: {
          include: {
            document: true,
          },
        },
      },
    });
  }

  async findOneByLink(link: string) {
    return this.prisma.standard_Policy.findFirst({
      where: {
        link,
      },
      include: {
        category: true,
        author: {
          select: {
            name: true,
            email: true,
            role: true,
            image: true,
            np: true,
          },
        },
        owner: {
          select: {
            id: true,
            name: true,
            parent: {
              select: {
                id: true,
                name: true,
              }
            },
            unit_code: true,
          },
        },
        standardspolices_docsrelated: {
          include: {
            document: true,
          },
        },
      },
    });
  }

  private generateLinkFromTitle(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private async ensureUniqueLink(
    link: string,
    tx: any,
    id?: number,
  ): Promise<string> {
    let uniqueLink = link;
    let counter = 1;
    while (true) {
      const exists = await tx.standard_Policy.findFirst({
        where: {
          link: uniqueLink,
          ...(id ? { id: { not: id } } : {}),
        },
      });

      if (!exists) {
        break;
      }

      uniqueLink = `${link}-${counter}`;
      counter++;
    }

    return uniqueLink;
  }

  private async handleDocuments(
    documents: Express.Multer.File[],
    standard_policy_id: number,
    userId: number | undefined,
    tx: Prisma.TransactionClient,
  ) {
    for (const document of documents) {
      try {
        const fileUrl = this.uploadService.getFileUrl(document);
        const fileName = document.originalname;

        const asset = await tx.asset.create({
          data: {
            name: fileName,
            item_type: Table.documents,
          },
        });

        const uploadedDocument = await tx.documents.create({
          data: {
            name: fileName,
            isPublic: true,
            filename: fileName,
            filepath: fileUrl,
            assetId: asset.id,
          },
        });

        // Extract text from PDF files
        const isPdf = fileName?.toLowerCase().endsWith('.pdf');
        if (isPdf) {
          try {
            const fullFilePath = path.join(
              process.cwd(),
              'public',
              'assets',
              'documents',
              fileUrl,
            );
            const extractedText = await this.pdfParserService.parsePdf(fullFilePath);
            if (extractedText && extractedText !== 'File tidak ditemukan' && extractedText.trim().length > 0) {
              await tx.document_Extraction.create({
                data: {
                  documentsId: uploadedDocument.id,
                  extracted_text: extractedText,
                },
              });
              logger.info(`Extracted ${extractedText.length} chars from PDF: ${fileName}`);
            }
          } catch (extractErr) {
            logger.warn(`Failed to extract PDF "${fileName}": ${extractErr.message || extractErr}`);
          }
        }

        const log = {
          item_type: TableAsset.document,
          userId: userId,
        };
        await this.logService.createLog(
          log.item_type,
          uploadedDocument,
          log.userId,
          tx,
        );

        await tx.standar_Policy_DocsRelated.create({
          data: {
            standardsPoliciesId: standard_policy_id,
            documentsId: uploadedDocument.id,
          },
        });
      } catch (err) {
        throw err;
      }
    }
  }

  async create(data: any, documents?: Express.Multer.File[], logs?: any) {
    const prisma = this.prisma;
    const transaction = await prisma.$transaction(async (tx) => {
      if (data.category_id) {
        data.category_id = Number(data.category_id);

        const category = await tx.mD_Categories.findUnique({
          where: {
            id: data.category_id,
            item_category: 'standard_policy_category',
          },
        });

        if (!category) {
          throw new NotFoundException(
            `Category with ID ${data.category_id} not found`,
          );
        }
      }

      data.title = sanitizeHtml(data.title, {
        allowedTags: [],
        allowedAttributes: {},
      });
      data.content = sanitizeHtml(data.content, {
        allowedTags: [
          'b',
          'i',
          'em',
          'strong',
          'a',
          'ul',
          'ol',
          'li',
          'p',
          'br',
          'blockquote',
          'h1',
          'h2',
          'h3',
        ],
        allowedAttributes: {
          a: ['href', 'target'],
        },
        disallowedTagsMode: 'discard',
      });

      let link = await this.generateLinkFromTitle(data.title);
      link = await this.ensureUniqueLink(link, tx);
      if (data.link) {
        data.link = await this.generateLinkFromTitle(data.link);
        data.link = await this.ensureUniqueLink(data.link, tx);
      } else {
        data.link = link;
      }

      if (data.status) {
        if (data.status !== 1 && data.status !== 0) {
          throw new BadRequestException(
            'Invalid status. It must be either 1 or 0.',
          );
        }
      }

      if (data.owner_id) {
        data.owner_id = Number(data.owner_id);
        const owner = await tx.mD_Owner.findUnique({
          where: {
            id: data.owner_id,
          },
        });

        if (!owner) {
          throw new NotFoundException(
            `Owner with ID ${data.owner_id} not found`,
          );
        }
      }
      const result = await tx.standard_Policy.create({
        data: {
          title: data.title,
          content: data.content,
          link: data.link,
          status: data.status == 1 ? true : false,
          categoriesId: data.category_id,
          type: data.type,
          author_id: data.author_id,
          owner_id: data.owner_id || null,
          document_number: data.document_number || null,
          effective_date: data.effective_date ? new Date(data.effective_date) : null,
          revision: data.revision !== undefined ? Number(data.revision) : null,
          revision_date: data.revision_date ? new Date(data.revision_date) : null,
          document_classification: data.document_classification || null,
        },
      });

      if (documents && documents.length > 0) {
        await this.handleDocuments(documents, result.id, logs?.userId, tx);
      }

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          result,
          logs.userId,
          tx,
        );
      }

      const fullResult = await tx.standard_Policy.findUnique({
        where: {
          id: result.id,
        },
        include: {
          standardspolices_docsrelated: {
            include: {
              document: true,
            },
          },
          category: true,
        },
      });

      return fullResult;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const docs_relateds = await tx.standar_Policy_DocsRelated.findMany({
        where: {
          standardsPoliciesId: id,
        },
        include: {
          document: true,
        },
      });

      for (const docs_related of docs_relateds) {
        const filePath = path.join(
          process.cwd(),
          'public',
          'assets',
          'documents',
          docs_related.document.filepath,
        );

        try {
          await fs.unlink(filePath);
        } catch (err) {
          logger.error(err);
        }

        const doc = await tx.documents.delete({
          where: {
            id: docs_related.documentsId,
          },
        });

        if (doc.assetId) {
          await tx.asset.delete({
            where: {
              id: doc.assetId,
            },
          });
        }
      }

      const result = await tx.standard_Policy.delete({
        where: {
          id,
        },
      });

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          result,
          logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }

  async update(
    id: number,
    data: any,
    documents?: Express.Multer.File[],
    logs?: any,
  ) {
    const prisma = this.prisma;
    const transaction = await prisma.$transaction(async (tx) => {
      if (data.title)
        data.title = sanitizeHtml(data.title, {
          allowedTags: [],
          allowedAttributes: {},
        });
      if (data.content) {
        data.content = sanitizeHtml(data.content, {
          allowedTags: [
            'b',
            'i',
            'em',
            'strong',
            'a',
            'ul',
            'ol',
            'li',
            'p',
            'br',
            'blockquote',
            'h1',
            'h2',
            'h3',
          ],
          allowedAttributes: {
            a: ['href', 'target'],
          },
          disallowedTagsMode: 'discard',
        });
      }

      if (data.category_id) {
        data.category_id = Number(data.category_id);

        const category = await tx.mD_Categories.findUnique({
          where: {
            id: data.category_id,
            item_category: 'standard_policy_category',
          },
        });

        if (!category) {
          throw new NotFoundException(
            `Category with ID ${data.category_id} not found`,
          );
        }
      }

      if (data.status) {
        if (data.status !== 1 && data.status !== 0) {
          throw new BadRequestException(
            'Invalid status. It must be either 1 or 0.',
          );
        }
      }

      if (data.owner_id) {
        data.owner_id = Number(data.owner_id);
        const owner = await tx.mD_Owner.findUnique({
          where: {
            id: data.owner_id,
          },
        });

        if (!owner) {
          throw new NotFoundException(
            `Owner with ID ${data.owner_id} not found`,
          );
        }
      }

      const existStandard = await tx.standard_Policy.findUnique({
        where: { id },
      });

      if (!existStandard) {
        throw new NotFoundException(
          `Standard or Policy with ID ${id} not found`,
        );
      }

      if (data.title) {
        let link = await this.generateLinkFromTitle(data.title);
        link = await this.ensureUniqueLink(link, tx, id);
        if (data.link) {
          data.link = await this.generateLinkFromTitle(data.link);
          data.link = await this.ensureUniqueLink(data.link, tx, id);
        } else {
          data.link = link;
        }
      }

      const updateStandard = await tx.standard_Policy.update({
        where: { id },
        data: {
          title: data.title || existStandard.title,
          content: data.content || existStandard.content,
          link: data.link || existStandard.link,
          type: data.type || existStandard.type,
          status: data.status || existStandard.status,
          categoriesId: data.category_id || existStandard.categoriesId,
          owner_id:
            data.owner_id !== undefined
              ? data.owner_id
              : existStandard.owner_id,
          document_number:
            data.document_number !== undefined
              ? data.document_number
              : existStandard.document_number,
          effective_date:
            data.effective_date !== undefined
              ? new Date(data.effective_date)
              : existStandard.effective_date,
          revision:
            data.revision !== undefined
              ? Number(data.revision)
              : existStandard.revision,
          revision_date:
            data.revision_date !== undefined
              ? new Date(data.revision_date)
              : existStandard.revision_date,
          document_classification:
            data.document_classification !== undefined
              ? data.document_classification
              : existStandard.document_classification,
        },
      });

      // if (documents === undefined) {
      //   // Dokumen tidak diubah, biarkan status dokumen tetap
      // } else if (documents.length === 0) {
      //   // Jika disertakan dan kosong, hapus semua dokumen terkait
      //   const relatedDocs = await tx.standar_Policy_DocsRelated.findMany({
      //     where: { standardsPoliciesId: updateStandard.id },
      //     include: { document: true },
      //   });
      //   for (const doc of relatedDocs) {
      //     const filePath = path.join(
      //       process.cwd(),
      //       'public',
      //       'assets',
      //       'documents',
      //       doc.document.filepath,
      //     );
      //     try {
      //       await fs.unlink(filePath);
      //     } catch (err) {
      //       logger.error(err);
      //     }
      //   }
      //   await tx.standar_Policy_DocsRelated.deleteMany({
      //     where: { standardsPoliciesId: updateStandard.id },
      //   });
      // } else if (documents && documents.length > 0) {
      //   // Jika disertakan dan ada dokumen baru
      //   // Hapus dokumen lama
      //   const relatedDocs = await tx.standar_Policy_DocsRelated.findMany({
      //     where: { standardsPoliciesId: updateStandard.id },
      //     include: { document: true },
      //   });
      //   for (const doc of relatedDocs) {
      //     const filePath = path.join(
      //       process.cwd(),
      //       'public',
      //       'assets',
      //       'documents',
      //       doc.document.filepath,
      //     );
      //     try {
      //       await fs.unlink(filePath);
      //     } catch (err) {
      //       logger.error(err);
      //     }
      //   }
      //   await tx.standar_Policy_DocsRelated.deleteMany({
      //     where: { standardsPoliciesId: updateStandard.id },
      //   });
      //   // Tambahkan dokumen baru
      //   await this.handleDocuments(
      //     documents,
      //     updateStandard.id,
      //     logs?.userId,
      //     tx,
      //   );
      // }

      if (data.deletedDocIds?.length) {
        await tx.standar_Policy_DocsRelated.deleteMany({
          where: {
            id: { in: data.deletedDocIds },
            standardsPoliciesId: id,
          },
        });
      }

      // Tambah dokumen baru
      if (documents && documents.length > 0) {
        await this.handleDocuments(
          documents,
          updateStandard.id,
          logs?.userId,
          tx,
        );
      }

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          updateStandard,
          logs.userId,
          tx,
        );
      }

      const fullResult = await tx.standard_Policy.findUnique({
        where: { id: updateStandard.id },
        include: {
          standardspolices_docsrelated: {
            include: {
              document: true,
            },
          },
          category: true,
        },
      });
      return fullResult;
    });

    return transaction;
  }

  async backfillExtractions() {
    const result = {
      total_pdf_found: 0,
      total_extracted: 0,
      total_skipped: 0,
      total_failed: 0,
      failed_documents: [] as Array<{ documentsId: number; filename: string; error: string }>,
    };

    // Cari semua Dokumen PDF dari Standard_Policy yang BELUM punya ekstraksi
    const pdfDocs = await this.prisma.documents.findMany({
      where: {
        OR: [
          { filename: { endsWith: '.pdf' } },
          { filepath: { endsWith: '.pdf' } },
        ],
        Standar_Policy_DocsRelated: { some: {} }, // hanya yang dipakai standard_policy
        extraction: null, // yang belum punya Document_Extraction
      },
      select: {
        id: true,
        filename: true,
        filepath: true,
      },
    });

    result.total_pdf_found = pdfDocs.length;

    for (const doc of pdfDocs) {
      const fullFilePath = path.join(
        process.cwd(),
        'public',
        'assets',
        'documents',
        doc.filepath || '',
      );

      try {
        const extractedText = await this.pdfParserService.parsePdf(fullFilePath);
        if (
          extractedText &&
          extractedText !== 'File tidak ditemukan' &&
          extractedText.trim().length > 0
        ) {
          await this.prisma.document_Extraction.create({
            data: {
              documentsId: doc.id,
              extracted_text: extractedText,
            },
          });
          result.total_extracted++;
          logger.info(`Backfill: extracted ${extractedText.length} chars from ${doc.filename} (id=${doc.id})`);
        } else {
          result.total_skipped++;
          logger.warn(`Backfill: skipped (empty/missing): ${doc.filename} (id=${doc.id})`);
        }
      } catch (err) {
        result.total_failed++;
        result.failed_documents.push({
          documentsId: doc.id,
          filename: doc.filename || '',
          error: err?.message || String(err),
        });
        logger.error(`Backfill: failed ${doc.filename}: ${err?.message || err}`);
      }
    }

    return result;
  }
}
