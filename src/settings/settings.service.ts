import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { SettingConstantKey } from 'src/constants/settings.constant';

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
    return this.prisma.settings.findMany({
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

  private validateValueByKey(key: string, value: any): void {
    if (key === SettingConstantKey.picReminderAsset) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        throw new BadRequestException(
          `Value untuk key "${key}" harus berupa alamat email yang valid`,
        );
      }
    }

    if (key === SettingConstantKey.emailEnabled) {
      if (value !== 'true' && value !== 'false') {
        throw new BadRequestException(
          `Value untuk key "${key}" hanya boleh "true" atau "false"`,
        );
      }
    }
  }

  async create(data: any, Logs?: any) {
    this.validateValueByKey(data.key, data.value);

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
    if (data.value !== undefined && data.key) {
      this.validateValueByKey(data.key, data.value);
    } else if (data.value !== undefined) {
      const existing = await this.findOne(id);
      if (existing) {
        this.validateValueByKey(existing.key, data.value);
      }
    }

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

