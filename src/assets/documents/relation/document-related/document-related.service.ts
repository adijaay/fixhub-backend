import { Injectable } from '@nestjs/common';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma/prisma.service';
import { LogService, UploadService } from 'src/utils';

@Injectable()
export class DocumentRelatedService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
  ) {}

  async getData(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ name: { contains: data.search } }];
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

    return this.prisma.documents_RelatedDocument.findMany({
      where: {
        document_parent: Number(data.id),
      },
      skip: skip,
      take: perPage,
    });
  }

  async create(
    document_parent: any,
    dataDocument: any,
    document?: Express.Multer.File,
    logs?: any,
  ) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.create({
        data: {
          name: dataDocument.name,
          item_type: Table.documents,
        },
      });

      let fileUrl: string | null = null;
      let fileName: string | null = null;

      if (document) {
        fileUrl = this.uploadService.getFileUrl(document);
        fileName = document.originalname;
      }

      const result = await tx.documents.create({
        data: {
          ...dataDocument,
          parent_id: document_parent,
          filename: fileName,
          filepath: fileUrl,
          assetId: asset.id,
        },
      });

      await tx.documents_RelatedDocument.create({
        data: {
          document_child: result.id,
          document_parent: document_parent,
        },
      });

      if (logs) {
        await this.logService.createLog(
          Table.documentRelateds,
          result,
          logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }

  async remove(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const dataRelated = await tx.documents_RelatedDocument.findUnique({
        where: {
          id: id,
        },
      });

      const result = await tx.documents_RelatedDocument.delete({
        where: {
          id: id,
        },
      });

      await tx.asset.delete({
        where: {
          id: dataRelated.document_child,
        },
      });

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          logs.old_value,
          logs.userId,
          tx,
        );

        return result;
      }
    });
    return transaction;
  }

  async findOne(id: number) {
    return this.prisma.documents_RelatedDocument.findUnique({
      where: {
        id: id,
      },
      include: {
        detailChild: true,
      },
    });
  }
}
