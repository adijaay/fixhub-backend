import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { LogService } from 'src/utils';
import { DocumentsService } from '../../documents.service';
import { AssociatedItemDto } from '../dto/create-associatedItem.dto';

@Injectable()
export class AssociatedItemsService {
  constructor(
    private prisma: PrismaService,
    private readonly documentsService: DocumentsService,
    private logService: LogService,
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

    return this.prisma.documents_AssociatedItem.findMany({
      where: {
        documentsId: Number(data.id),
      },
      skip: skip,
      take: perPage,
    });
  }

  async create(data: any, logs?: any) {
    data.documentsId = Number(data.documentsId);
    data.assetId = Number(data.assetId);

    const document = await this.documentsService.findOne(data.documentsId);
    if (!document) {
      throw new NotFoundException(
        `Document with ID ${data.documentsId} not found`,
      );
    }

    const asset = await this.prisma.asset.findUnique({
      where: {
        id: data.assetId,
      },
    });
    if (!asset) {
      throw new NotFoundException(`Asset with ID ${data.assetId} not found`);
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.documents_AssociatedItem.create({
        data: {
          ...data,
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

  async createAssociatedItems(associatedItems: AssociatedItemDto[]) {
    return this.prisma.documents_AssociatedItem.createMany({
      data: associatedItems.map((item) => ({
        documentsId: item.documentsId,
        assetId: item.assetId,
        // item_id: item.item_id,
        // item_type: item.item_type,
      })),
      skipDuplicates: true,
    });
  }

  async findOne(id: number) {
    return this.prisma.documents_AssociatedItem.findUnique({
      where: {
        id,
      },
      include: {
        asset: true,
        document: true,
      },
    });
  }

  async remove(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.documents_AssociatedItem.delete({
        where: {
          id,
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
      }

      return result;
    });
    return transaction;
  }

  async update(id: number, data: any, logs?: any) {
    if (data.item_id) {
      data.item_id = Number(data.item_id);
    }

    if (data.documentsId) {
      data.documentsId = Number(data.documentsId);
      const document = await this.documentsService.findOne(data.documentsId);
      if (!document) {
        throw new NotFoundException(
          `Document with ID ${data.documentsId} not found`,
        );
      }
    }
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.documents_AssociatedItem.update({
        where: {
          id,
        },
        data,
      });

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          logs.old_value,
          result,
          logs.userId,
          tx,
        );
      }

      return result;
    });
    return transaction;
  }

  async findAssociatedItems(id: number) {
    return this.prisma.documents_AssociatedItem.findMany({
      where: {
        documentsId: id,
      },
    });
  }
}
