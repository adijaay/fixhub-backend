import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class DocsRelatedService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
  ) {}

  async findDocsRelated(id: number) {
    return this.prisma.announcement_DocsRelated.findMany({
      where: {
        announcement_id: id,
      },
      include: {
        detail: true,
      },
    });
  }

  async delete(id: number, logs?: any, delasset?: boolean) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.announcement_DocsRelated.delete({
        where: {
          id,
        },
        include: {
          detail: true,
        },
      });

      if (delasset) {
        const doc = await tx.documents.delete({
          where: {
            id: result.document_id,
          },
        });

        await tx.asset.delete({
          where: {
            id: doc.assetId,
          },
        });
      }

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          logs.old_value,
          logs.userId,
          tx,
        );
      }
      return result;
    });

    return transaction;
  }

  async findOne(id: number) {
    return this.prisma.announcement_DocsRelated.findUnique({
      where: {
        id,
      },
      include: {
        detail: true,
      },
    });
  }

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    data.docs_id = Number(data.docs_id);
    data.announcement_id = Number(data.announcement_id);

    const transaction = await prisma.$transaction(async (tx) => {
      const doc = await tx.documents.findUnique({
        where: {
          id: data.docs_id,
        },
      });

      if (!doc) {
        throw new NotFoundException(
          'Document # ' + data.docs_id + ' not found',
        );
      }

      const announcement = await tx.announcement.findUnique({
        where: {
          id: data.announcement_id,
        },
      });

      if (!announcement) {
        throw new NotFoundException(
          'Announcement # ' + data.announcement_id + ' not found',
        );
      }

      const result = await tx.announcement_DocsRelated.create({
        data: {
          announcement_id: data.announcement_id,
          document_id: data.docs_id,
        },
        include: {
          detail: true,
        },
      });

      if (logs) {
        await this.logService.createLog(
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
}
