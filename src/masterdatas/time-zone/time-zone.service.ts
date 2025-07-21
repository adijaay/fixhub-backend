import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class TimeZoneService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) {}

  async findAll(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [{ day: { contains: data.search } }];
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

    const totalItems = await this.prisma.mD_Timezone.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.mD_Timezone.findMany({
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

  async create(data: any, logs?: any) {
    if (data.day) {
      const existingDay = await this.prisma.mD_Timezone.findFirst({
        where: {
          day: data.day,
        },
      });
      if (existingDay) {
        throw new BadRequestException(`The day '${data.day}' already exists.`);
      }
    }
    const normalizedStartTime = new Date(`1970-01-01T${data.start_time}`)
      .toTimeString()
      .split(' ')[0];
    const normalizedEndTime = new Date(`1970-01-01T${data.end_time}`)
      .toTimeString()
      .split(' ')[0];
    if (normalizedStartTime >= normalizedEndTime) {
      throw new BadRequestException(
        'start_time must be earlier than end_time.',
      );
    }

    data.start_time = normalizedStartTime;
    data.end_time = normalizedEndTime;

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Timezone.create({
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
  }

  async findOne(id: number) {
    return this.prisma.mD_Timezone.findUnique({
      where: {
        id: id,
      },
    });
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Timezone.delete({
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
    if (data.day) {
      const existingDay = await prisma.mD_Timezone.findFirst({
        where: {
          day: data.day,
          NOT: { id },
        },
      });

      if (existingDay) {
        throw new BadRequestException(`The day '${data.day}' already exists.`);
      }
    }

    if (data.start_time && data.end_time) {
      const normalizedStartTime = new Date(`1970-01-01T${data.start_time}`)
        .toTimeString()
        .split(' ')[0];
      const normalizedEndTime = new Date(`1970-01-01T${data.end_time}`)
        .toTimeString()
        .split(' ')[0];

      if (normalizedStartTime >= normalizedEndTime) {
        throw new BadRequestException(
          'start_time must be earlier than end_time.',
        );
      }

      data.start_time = normalizedStartTime;
      data.end_time = normalizedEndTime;
    } else if (data.start_time || data.end_time) {
      throw new BadRequestException(
        'Both start_time and end_time must be provided together.',
      );
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Timezone.update({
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
