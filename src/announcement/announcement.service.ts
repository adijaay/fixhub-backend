import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as sanitizeHtml from 'sanitize-html';
import { DocumentsService } from 'src/assets/documents/documents.service';
import { Table, TableAsset } from 'src/constants';
import { PrismaService } from 'src/prisma/prisma.service';
import { logger, LogService, UploadService } from 'src/utils';

@Injectable()
export class AnnouncementService {
  constructor(
    private prisma: PrismaService,
    private readonly documentsService: DocumentsService,
    private logService: LogService,
    private uploadService: UploadService,
  ) {}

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

      let link = await this.generateLinkFromTitle(data.title);
      link = await this.ensureUniqueLink(link, tx);
      if (data.link) {
        data.link = await this.generateLinkFromTitle(data.link);
        data.link = await this.ensureUniqueLink(data.link, tx);
      } else {
        data.link = link;
      }
      const result = await tx.announcement.create({
        data: {
          title: data.title,
          content: data.content,
          link: data.link,
          status: data.status,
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

      const fullResult = await tx.announcement.findUnique({
        where: {
          id: result.id,
        },
        include: {
          docs_related: {
            include: {
              detail: true,
            },
          },
        },
      });

      return fullResult;
    });

    return transaction;
  }

  private async generateLinkFromTitle(title: string): Promise<string> {
    const link = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return encodeURIComponent(link);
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
    announcementId: number,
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

        await tx.announcement_DocsRelated.create({
          data: {
            announcement_id: announcementId,
            document_id: uploadedDocument.id,
          },
        });
      } catch (err) {
        throw err;
      }
    }
  }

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

    const skip = (page - 1) * perPage;
    const totalItems = await this.prisma.announcement.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.announcement.findMany({
      where,
      skip: skip,
      take: perPage,
      include: {
        docs_related: {
          include: {
            detail: true,
          },
        },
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
    return this.prisma.announcement.findUnique({
      where: {
        id: id,
      },
      include: {
        docs_related: {
          include: {
            detail: true,
          },
        },
      },
    });
  }

  async findOneByLink(link: string) {
    return this.prisma.announcement.findFirst({
      where: {
        link: link,
      },
      include: {
        docs_related: {
          include: {
            detail: true,
          },
        },
      },
    });
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const docs_relateds = await tx.announcement_DocsRelated.findMany({
        where: {
          announcement_id: id,
        },
        include: {
          detail: true,
        },
      });

      for (const docs_related of docs_relateds) {
        const filePath = path.join(
          process.cwd(),
          'public',
          'assets',
          'documents',
          docs_related.detail.filepath,
        );

        try {
          await fs.unlink(filePath);
        } catch (err) {
          logger.error(err);
        }

        const doc = await tx.documents.delete({
          where: {
            id: docs_related.document_id,
          },
        });

        await tx.asset.delete({
          where: {
            id: doc.assetId,
          },
        });
      }

      const result = await tx.announcement.delete({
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

      const existingAnnouncement = await tx.announcement.findUnique({
        where: { id },
      });

      if (!existingAnnouncement) {
        throw new NotFoundException(`Announcement with ID ${id} not found`);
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

      const updatedAnnouncement = await tx.announcement.update({
        where: { id },
        data: {
          title: data.title || existingAnnouncement.title,
          content: data.content || existingAnnouncement.content,
          link: data.link || existingAnnouncement.link,
          status: data.status,
        },
      });

      if (!documents || documents.length === 0) {
        const relatedDocs = await tx.announcement_DocsRelated.findMany({
          where: {
            announcement_id: updatedAnnouncement.id,
          },
          include: {
            detail: true,
          },
        });

        for (const doc of relatedDocs) {
          const filePath = path.join(
            process.cwd(),
            'public',
            'assets',
            'documents',
            doc.detail.filepath,
          );

          try {
            await fs.unlink(filePath);
          } catch (err) {
            logger.error(err);
          }
        }

        await tx.announcement_DocsRelated.deleteMany({
          where: {
            announcement_id: updatedAnnouncement.id,
          },
        });
      } else {
        const relatedDocs = await tx.announcement_DocsRelated.findMany({
          where: {
            announcement_id: updatedAnnouncement.id,
          },
          include: {
            detail: true,
          },
        });

        for (const doc of relatedDocs) {
          const filePath = path.join(
            process.cwd(),
            'public',
            'assets',
            'documents',
            doc.detail.filepath,
          );

          try {
            await fs.unlink(filePath);
          } catch (err) {
            logger.error(err);
          }
        }

        await tx.announcement_DocsRelated.deleteMany({
          where: {
            announcement_id: updatedAnnouncement.id,
          },
        });

        await this.handleDocuments(
          documents,
          updatedAnnouncement.id,
          logs?.userId,
          tx,
        );
      }

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          updatedAnnouncement,
          logs.userId,
          tx,
        );
      }

      const fullResult = await tx.announcement.findUnique({
        where: {
          id: updatedAnnouncement.id,
        },
        include: {
          docs_related: {
            include: {
              detail: true,
            },
          },
        },
      });

      return fullResult;
    });

    return transaction;
  }
}
