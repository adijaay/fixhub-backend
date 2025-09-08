import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as sanitizeHtml from 'sanitize-html';
import { Table, TableAsset } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { logger, LogService, UploadService } from 'src/utils';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class KnowledgeBasesService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ title: { contains: data.search } }];
    }

    if (data.startDate && data.endDate) {
      where.created_at = {
        gte: new Date(data.startDate),
        lte: new Date(
          new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
        ),
      };
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const sortBy = data.sortBy || 'created_at';
    const order = data.order === 'asc' ? 'asc' : 'desc';

    const skip = (page - 1) * perPage;
    const totalItems = await this.prisma.knowledgeBase.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.knowledgeBase.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: {
        category: true,
        author: {
          select:
          {
            id: true,
            name: true,
            email: true,
            Role: true,
            image: true,
            department_id: true,
            Position: true,
          }
        },
        knowledge_docsrelated: true,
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

  async create(data: any, documents?: Express.Multer.File[], logs?: any) {
    const prisma = this.prisma;
    const transaction = await prisma.$transaction(async (tx) => {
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

      if (data.category_id) {
        data.category_id = Number(data.category_id);

        const category = await tx.mD_Categories.findUnique({
          where: {
            id: data.category_id,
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

      let link = await this.generateLinkFromTitle(data.title);
      link = await this.ensureUniqueLink(link, tx);
      if (data.link) {
        data.link = await this.generateLinkFromTitle(data.link);
        data.link = await this.ensureUniqueLink(data.link, tx);
      } else {
        data.link = link;
      }

      const result = await tx.knowledgeBase.create({
        data: {
          title: data.title,
          content: data.content,
          link: data.link,
          status: data.status == 1 ? true : false,
          categoriesId: data.category_id,
          author_id: data.author_id,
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

      const fullResult = await tx.knowledgeBase.findUnique({
        where: {
          id: result.id,
        },
        include: {
          knowledge_docsrelated: {
            include: {
              document: true,
            },
          },
        },
      });

      return fullResult;
    });

    return transaction;
  }

  private async handleDocuments(
    documents: Express.Multer.File[],
    knowledge_id: number,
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

        await tx.knowledge_DocsRelated.create({
          data: {
            knowledgeBaseId: knowledge_id,
            documentsId: uploadedDocument.id,
          },
        });
      } catch (err) {
        throw err;
      }
    }
  }

  async findOne(id: number) {
    return this.prisma.knowledgeBase.findUnique({
      where: {
        id: id,
      },
      include: {
        knowledge_docsrelated: {
          include: {
            document: true,
          },
        },
      },
    });
  }
  async findOneByLink(link: string) {
    return this.prisma.knowledgeBase.findFirst({
      where: {
        link,
      },
      include: {
        knowledge_docsrelated: {
          include: {
            document: true,
          },
        },
      },
    });
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const docs_relateds = await tx.knowledge_DocsRelated.findMany({
        where: {
          knowledgeBaseId: id,
        },
        include: {
          document: true,
        }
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

      const result = await tx.knowledgeBase.delete({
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

      if (data.category_id) {
        data.category_id = Number(data.category_id);

        const category = await tx.mD_Categories.findUnique({
          where: {
            id: data.category_id,
          },
        });

        if (!category) {
          throw new NotFoundException(
            `Category with ID ${data.category_id} not found`,
          );
        }
      }

      const existKnowledge = await tx.knowledgeBase.findUnique({
        where: { id },
      });

      if (!existKnowledge) {
        throw new NotFoundException(`Knowledge Base with ID ${id} not found`);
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

      if (data.status) {
        if (data.status !== 1 && data.status !== 0) {
          throw new BadRequestException(
            'Invalid status. It must be either 1 or 0.',
          );
        }
      }

      const updatedKnowledge = await tx.knowledgeBase.update({
        where: { id },
        data: {
          title: data.title || existKnowledge.title,
          content: data.content || existKnowledge.content,
          link: data.link || existKnowledge.link,
          status: data.status,
        },
      });

      if (data.deletedDocIds?.length) {
        await tx.aTS_DocsRelated.deleteMany({
          where: {
            id: { in: data.deletedDocIds },
            atsId: id,
          },
        });
      }

      // Tambah dokumen baru
      if (documents && documents.length > 0) {
        await this.handleDocuments(
          documents,
          updatedKnowledge.id,
          logs?.userId,
          tx,
        );
      }

      if (logs) {
        await this.logService.updateLog(
          updatedKnowledge.id,
          logs.item_type,
          existKnowledge,
          updatedKnowledge,
          logs.userId,
          tx,
        );
      }

      const fullResult = await tx.knowledgeBase.findUnique({
        where: {
          id: updatedKnowledge.id,
        },
        include: {
          knowledge_docsrelated: {
            include: {
              document: true,
            },
          },
        },
      });

      return fullResult;
    });

    return transaction;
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
}
