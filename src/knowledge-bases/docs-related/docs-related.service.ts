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
    return this.prisma.knowledge_DocsRelated.findMany({
      where: {
        knowledgeBaseId: id,
      },
      include: {
        document: true,
      },
    });
  }

  async delete(id: number, logs?: any, delasset?: boolean) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.knowledge_DocsRelated.delete({
        where: {
          id,
        },
        include: {
          document: true,
        },
      });

      if (delasset) {
        const doc = await tx.documents.delete({
          where: {
            id: result.documentsId,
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
    return this.prisma.knowledge_DocsRelated.findUnique({
      where: {
        id,
      },
      include: {
        document: true,
      },
    });
  }

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    data.docs_id = Number(data.docs_id);
    data.knowledge_id = Number(data.knowledge_id);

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

      const knowledge = await tx.knowledgeBase.findUnique({
        where: {
          id: data.knowledge_id,
        },
      });

      if (!knowledge) {
        throw new NotFoundException(
          'knowledge # ' + data.knowledge_id + ' not found',
        );
      }

      const result = await tx.knowledge_DocsRelated.create({
        data: {
          knowledgeBaseId: data.knowledge_id,
          documentsId: data.docs_id,
        },
        include: {
          document: true,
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
