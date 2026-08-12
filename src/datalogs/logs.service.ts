import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';

@Injectable()
export class DataLogsService {
  constructor(private prisma: PrismaService) { }

  async findAll(data?: any, admin?: boolean) {
    const where: any = {};
    if (data.search) {
      where.OR = [
        { item_type: { contains: data.search } },
        { action_type: { contains: data.search } },
      ];
    }

    if (data.action_type) {
      where.action_type = { startsWith: data.action_type };
    }

    const dateFrom = data.date_from || data.startDate;
    const dateTo = data.date_to || data.endDate;

    if (dateFrom && dateTo) {
      where.created_at = {
        gte: new Date(dateFrom),
        lte: new Date(
          new Date(dateTo).setDate(new Date(dateTo).getDate() + 1),
        ),
      };
    } else if (dateFrom) {
      where.created_at = {
        gte: new Date(dateFrom),
      };
    } else if (dateTo) {
      where.created_at = {
        lte: new Date(
          new Date(dateTo).setDate(new Date(dateTo).getDate() + 1),
        ),
      };
    }

    if (data.user) {
      where.userId = data.user;
    }

    if (!admin) {
      where.userId = data.currentUserId;
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.logs.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    // return this.prisma.logs.findMany({
    //   where,
    //   skip: skip,
    //   take: perPage,
    //   orderBy: {
    //     created_at: 'desc',
    //   },
    // });

    const items = await this.prisma.logs.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        created_at: 'desc',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            np: true,
            image: true,
            created_at: true,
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

  async findByAsset(assetId: number | string, assetType: string) {
    return this.prisma.logs.findMany({
      where: {
        // item_id: assetId,
        item_id: String(assetId),
        item_type: assetType,
      },
      orderBy: {
        created_at: 'desc',
      },
    });
  }

  async findOlderThanThreeMonths(data?: any, admin?: boolean) {
    const where: any = {};

    // Opsional: pertahankan filter search seperti findAll
    if (data?.search) {
      where.OR = [
        { item_type: { contains: data.search } },
        { action_type: { contains: data.search } },
      ];
    }

    // Filter user (admin bisa lihat user lain, non-admin hanya currentUserId)
    if (data?.user) {
      where.userId = data.user;
    }
    if (!admin) {
      where.userId = data?.currentUserId;
    }

    // Tanggal patokan: hari ini minus 3 bulan
    const now = new Date();
    const threeMonthsAgo = new Date(now);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    // "Lebih dari 3 bulan" artinya created_at lebih kecil dari tanggal patokan
    where.created_at = { lt: threeMonthsAgo };

    const page = Number(data?.page) || 1;
    const perPage = Number(data?.per_page) || 10;
    const skip = (page - 1) * perPage;

    // const totalItems = await this.prisma.logs.count({ where });
    // const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.logs.findMany({
      where,
      // skip,
      // take: perPage,
      orderBy: { created_at: 'desc' },
    });

    return {
      // total_items: totalItems,
      // total_pages: totalPages,
      // current_page: page,
      // per_page: perPage,
      data: items,
    };
  }

  async findOne(id: number) {
    return this.prisma.logs.findUnique({ where: { id } });
  }

  async delete(id: number) {
    return this.prisma.logs.delete({ where: { id } }); 
  }
}
