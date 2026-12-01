import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { handleError, LogService } from 'src/utils';

@Injectable()
export class OwnerService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [{ name: { contains: data.search } }, { unit_code: { contains: data.search } }];
    }

    // Filter by parent_id (for department/section filtering)
    if (data.parent_id !== undefined && data.parent_id !== null && data.parent_id !== '') {
      where.parent_id = Number(data.parent_id);
    } else if (data.isParent !== undefined) {
      // isParent=true means top-level (parent_id IS NULL)
      if (data.isParent == true || data.isParent === 'true') {
        where.parent_id = null;
      } else {
        where.parent_id = { not: null };
      }
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.mD_Owner.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.mD_Owner.findMany({
      where,
      include: { parent: true },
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
    const prisma = this.prisma;

    const exist = await prisma.mD_Owner.findFirst({
      where: {
        OR: [
          { name: data.name },
          { unit_code: data.unit_code }
        ],
      },
    });

    if (exist) {
      throw new BadRequestException('Owner name or unit code already exists');
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Owner.create({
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

  async findAllActive() {
    return this.prisma.mD_Owner.findMany({
      select: {
        id: true,
        name: true,
        unit_code: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async findOne(id: number) {
    return this.prisma.mD_Owner.findUnique({
      where: {
        id: id,
      },
      include: {
        parent: true
      }
    });
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Owner.delete({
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
    
    const exist = await prisma.mD_Owner.findFirst({
      where: {
        OR: [
          { name: data.name },
          { unit_code: data.unit_code },
        ],
        NOT: {
          id: id,
        },
      },
    });

    if (exist) {
      throw new BadRequestException('Owner already exists');
    }

    if (data.parent_id) {
      if (data.parent_id === id) {
        throw new BadRequestException('Parent ID cannot be the same as the current owner ID');
      }

      const parentExist = await prisma.mD_Owner.findUnique({
        where: {
          id: data.parent_id,
        },
      });

      if (!parentExist) {
        throw new BadRequestException('Parent owner not found');
      }
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.mD_Owner.update({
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
