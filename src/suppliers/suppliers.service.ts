import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class SuppliersService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
  ) {}

  async findOne(id: number) {
    return this.prisma.supplier.findUnique({
      where: {
        id: id,
      },
      include: {
        location: true,
      },
    });
  }

  async findAll(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ supplier_name: { contains: data.search } }];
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

    const sortBy = data.sortBy || 'created_at';
    const order = data.order === 'asc' ? 'asc' : 'desc';

    const skip = (page - 1) * perPage;
    const totalItems = await this.prisma.supplier.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.supplier.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: {
        location: true,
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

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    if (data.location_id) {
      data.location_id = Number(data.location_id);
      const location = await prisma.mD_Locations.findUnique({
        where: {
          id: data.location_id,
        },
      });
      if (!location) {
        throw new NotFoundException(
          'Location #' + data.location_id + ' not found',
        );
      }
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const existingSupplier = await tx.supplier.findFirst({
        where: {
          supplier_name: data.supplier_name,
        },
      });

      if (existingSupplier) {
        throw new BadRequestException(
          'Supplier ' + data.supplier_name + ' already exists',
        );
      }

      const result = await tx.supplier.create({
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

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.supplier.delete({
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
    const exist = await this.findOne(id);

    if (!exist) {
      throw new NotFoundException('Project not found');
    }
    const prisma = this.prisma;

    if (data.location_id) {
      data.location_id = Number(data.location_id);
      const location = await prisma.mD_Locations.findUnique({
        where: {
          id: data.location_id,
        },
      });
      if (!location) {
        throw new NotFoundException(
          'Location #' + data.location_id + ' not found',
        );
      }
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.supplier.update({
        where: {
          id,
        },
        data,
        include: {
          location: true,
        },
      });

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          exist,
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
