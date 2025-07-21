import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class DomainService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
  ) {}

  async findAll(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ domain_name: { contains: data.search } }];
    }

    if (data.status) {
      const status = data.status == 1 ? true : false;
      where.status = status;
    }

    if (data.owner_id) {
      where.owner_id = Number(data.owner_id);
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

    const totalItems = await this.prisma.domains.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.domains.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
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

  async findOne(id: number) {
    return await this.prisma.domains.findUnique({
      where: {
        id: id,
      },
      include: {
        registar: true,
      },
    });
  }

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    let registar = null;
    if (data.registar_id) {
      registar = await this.prisma.supplier.findUnique({
        where: {
          id: data.registar_id,
        },
      });
      if (!registar) {
        throw new NotFoundException(
          `Registar with ID ${data.registar_id} not found`,
        );
      }
      delete data.registar_id;
    }

    const transaction = await prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: {
            id: data.owner_id,
          },
        });
        if (!owner) {
          throw new BadRequestException('Owner not found');
        }
        delete data.owner_id;
      }

      const existingdomain = await tx.domains.findFirst({
        where: {
          domain_name: data.domain_name,
        },
      });

      if (existingdomain) {
        throw new NotFoundException(
          `Domain with name ${data.domain_name} already exists`,
        );
      }

      const asset = await tx.asset.create({
        data: {
          name: data.domain_name,
          item_type: Table.domains,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      const result = await tx.domains.create({
        data: {
          domain_name: data.domain_name,
          nameservers: data.nameservers,
          ip_address: data.ip_address,
          registration_date: data.registration_date,
          expiration_date: data.expiration_date,
          ssl_status: data.ssl_status,
          ssl_expiry: data.ssl_expiry,
          notes: data.notes,
          price: data.price,
          status: data.status,
          owner_name: owner?.name || null,

          ...(owner && {
            owner: {
              connect: { id: owner.id },
            },
          }),
          ...(asset && {
            asset: {
              connect: { id: asset.id },
            },
          }),
          ...(registar && {
            registar: {
              connect: { id: registar.id },
            },
          }),
        },
        include: {
          registar: true,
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

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.domains.delete({
        where: {
          id,
        },
      });

      await tx.asset.delete({
        where: {
          id: result.asset_id,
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
      throw new NotFoundException('Domain #' + id + ' not found');
    }

    const prisma = this.prisma;

    let registar = null;
    if (data.registar_id) {
      registar = await prisma.supplier.findUnique({
        where: {
          id: data.registar_id,
        },
      });
      if (!registar) {
        throw new NotFoundException(
          `Registar with ID ${data.registar_id} not found`,
        );
      }
      delete data.registar_id;
    }

    const transaction = await prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: { id: data.owner_id },
        });

        if (!owner) {
          throw new NotFoundException(
            `Owner with ID ${data.owner_id} not found`,
          );
        }

        delete data.owner_id;
      }

      const result = await tx.domains.update({
        where: {
          id: id,
        },
        data: {
          domain_name: data.domain_name,
          nameservers: data.nameservers,
          ip_address: data.ip_address,
          registration_date: data.registration_date,
          expiration_date: data.expiration_date,
          ssl_status: data.ssl_status,
          ssl_expiry: data.ssl_expiry,
          notes: data.notes,
          price: data.price,
          status: data.status,
          owner_name: owner?.name || null,

          ...(owner && {
            owner: {
              connect: { id: owner.id },
            },
          }),
          ...(registar && {
            registar: {
              connect: { id: registar.id },
            },
          }),
        },
        include: {
          registar: true,
        },
      });

      await tx.asset.update({
        where: {
          id: exist.asset_id,
        },
        data: {
          name: data.name,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      if (logs) {
        await this.logService.updateLog(
          id,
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

  async exportData(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ name: { contains: data.search } }];
    }

    if (data.status) {
      const status = data.status == 1 ? true : false;
      where.status = status;
    }

    if (data.owner) {
      where.owner = data.owner;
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

    const totalItems = await this.prisma.domains.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.domains.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: {
        registar: true,
      },
    });

    const mappedItem = items.map((item) => ({
      ...item,
      registar: item.registar?.supplier_name || null,
    }));

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: mappedItem,
    };
  }

  async getDomainsExpiringInDays(days: number) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    return this.prisma.domains.findMany({
      where: {
        expiration_date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });
  }

  async getExpiringDomains(): Promise<{
    in7Days: any[];
    in14Days: any[];
    in30Days: any[];
  }> {
    const in7Days = await this.getDomainsExpiringInDays(7);
    const in14Days = await this.getDomainsExpiringInDays(14);
    const in30Days = await this.getDomainsExpiringInDays(30);

    return {
      in7Days,
      in14Days,
      in30Days,
    };
  }

  async updateDomainExpired() {
    const domains = await this.prisma.domains.findMany({
      where: {
        expiration_date: {
          lt: new Date(),
        },
        status: true,
      },
    });

    if (domains.length > 0) {
      await this.prisma.domains.updateMany({
        where: {
          expiration_date: {
            lt: new Date(),
          },
          status: true,
        },
        data: {
          status: false,
        },
      });
    }
  }

  async updateSSLDomainExpired() {
    const domains = await this.prisma.domains.findMany({
      where: {
        ssl_expiry: {
          lt: new Date(),
        },
        status: true,
      },
    });

    if (domains.length > 0) {
      await this.prisma.domains.updateMany({
        where: {
          ssl_expiry: {
            lt: new Date(),
          },
          status: true,
        },
        data: {
          ssl_status: false,
        },
      });
    }
  }
}
