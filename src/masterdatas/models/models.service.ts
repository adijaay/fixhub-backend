import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class ModelsService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) {}

  async create(data: any, logs?: any) {
    try {
      const prisma = this.prisma;
      const exist = await prisma.mD_Models.findFirst({
        where: {
          name: data.name,
          item_model: data.item_model,
        },
      });

      if (exist) {
        throw new BadRequestException(
          'Item Model with this name already exists',
        );
      }

      const transaction = await prisma.$transaction(async (tx) => {
        const result = await tx.mD_Models.create({
          data,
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
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error while creating',
        error: error.message,
      };
    }
  }

  async findOne(id: number) {
    return this.prisma.mD_Models.findUnique({
      where: {
        id: id,
      },
    });
  }

  async findAll(data?: any) {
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

    if (data.item_type) {
      where.item_type = data.item_type;
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.mD_Models.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.mD_Models.findMany({
      where,
      skip: skip,
      take: perPage,
    });

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: items,
    };
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Models.delete({
        where: {
          id: id,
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
    const prisma = this.prisma;
    const exist = await prisma.mD_Models.findFirst({
      where: {
        name: data.name,
        item_model: data.item_model,
        NOT: {
          id: id,
        },
      },
    });

    if (exist) {
      throw new BadRequestException('Item Model with this name already exists');
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Models.update({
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
}
