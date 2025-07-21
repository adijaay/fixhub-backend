import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class SettingsService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) {}

  async findOne(id: number) {
    return this.prisma.settings.findUnique({
      where: {
        id: id,
      },
    });
  }

  async findUniqueKey(key: string) {
    return this.prisma.settings.findUnique({
      where: {
        key: key,
      },
    });
  }

  async findAll(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [
        { key: { contains: data.search }, value: { contains: data.search } },
      ];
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

    const totalItems = await this.prisma.settings.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.settings.findMany({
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

  async create(data: any, Logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.settings.create({
        data,
      });

      if (Logs) {
        await this.logService.createLog(
          Logs.item_type,
          result,
          Logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }

  async update(id: number, data: any, Logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.settings.update({
        where: {
          id,
        },
        data,
      });

      if (Logs) {
        await this.logService.createLog(
          Logs.item_type,
          result,
          Logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }

  async delete(id: number, Logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.settings.delete({
        where: {
          id,
        },
      });

      if (Logs) {
        await this.logService.createLog(
          Logs.item_type,
          result,
          Logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }
}
