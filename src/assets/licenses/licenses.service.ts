import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma/prisma.service';
import { LogService } from 'src/utils';

@Injectable()
export class LicensesService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ name: { contains: data.search } }];
    }

    if (data.type_license) {
      where.md_type_license = data.type_license;
    }

    if (data.publisher_id) {
      where.md_publisher = Number(data.publisher_id);
    }

    if (data.status_id) {
      where.status_id = Number(data.status_id);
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

    const totalItems = await this.prisma.licenses.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.licenses.findMany({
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

  async exportData(data?: any) {
    const where: any = {};
    if (data.search) {
      where.OR = [{ name: { contains: data.search } }];
    }

    if (data.type_license) {
      where.md_type_license = data.type_license;
    }

    if (data.publisher_id) {
      where.md_publisher = Number(data.publisher_id);
    }

    if (data.status_id) {
      where.status_id = Number(data.status_id);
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

    const totalItems = await this.prisma.licenses.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.licenses.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: {
        status: true,
        publisher: true,
        type: true,
      },
    });

    const mappedItems = items.map((item) => ({
      ...item,
      status_name: item.status?.name || null,
      publisher_name: item.publisher?.name || null,
      type_name: item.type?.name || null,
    }));

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: mappedItems,
    };
  }

  async findOne(id: number) {
    const license = await this.prisma.licenses.findUnique({
      where: {
        id: id,
      },
      include: {
        asset: {
          include: {
            Items: {
              include: {
                items_child: {
                  include: {
                    Computers: {
                      include: {
                        asset: true,
                      },
                    },
                    Licenses: {
                      include: {
                        asset: true,
                      },
                    },
                    Documents: {
                      include: {
                        asset: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!license) {
      throw new NotFoundException('License not found');
    }

    const result = {
      ...license,
      items:
        license.asset?.Items?.map((item) => {
          const { Computers, Licenses, Documents } = item.items_child;

          const filteredItem = [];

          if (Computers && Computers.length > 0)
            filteredItem.push(Computers[0]);
          if (Licenses && Licenses.length > 0) filteredItem.push(Licenses[0]); // Ambil item pertama dari Licenses
          if (Documents && Documents.length > 0)
            filteredItem.push(Documents[0]);

          return filteredItem;
        })?.flat() || [],
    };

    if (result.asset) {
      delete result.asset;
    }

    return result;
  }

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    if (data.status_id) {
      const statusExists = await prisma.mD_Status.findUnique({
        where: { id: Number(data.status_id), item_status: 'licenses_status' },
      });

      if (!statusExists) {
        throw new NotFoundException(
          `Status with ID ${data.status_id} not found`,
        );
      }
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
      }

      const asset = await tx.asset.create({
        data: {
          name: data.name,
          item_type: Table.license,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      const createData: any = {
        name: data.name,
        expiration: data.expiration,
        description: data.description,
        serial_number: data.serial_number,
        price: data.price || null,
        owner_name: owner?.name || null,
        ...(owner && {
          owner: {
            connect: { id: owner.id },
          },
        }),
        asset: {
          connect: { id: asset.id },
        },
      };

      if (data.status_id) {
        createData.status = {
          connect: { id: Number(data.status_id) },
        };
      }

      if (data.publisher_id) {
        createData.publisher = {
          connect: { id: Number(data.publisher_id) },
        };
      }

      if (data.type_id) {
        createData.type = {
          connect: { id: Number(data.type_id) },
        };
      }
      const result = await tx.licenses.create({
        data: createData,
      });

      let itemsInput = [];

      if (data.items) {
        if (typeof data.items === 'string') {
          try {
            itemsInput = JSON.parse(data.items);

            if (!Array.isArray(itemsInput)) {
              throw new BadRequestException('Items must be a valid array');
            }
          } catch (e) {
            throw new BadRequestException('Invalid JSON format for items', e);
          }
        } else if (Array.isArray(data.items)) {
          itemsInput = data.items;
        } else {
          throw new BadRequestException('Invalid items format');
        }
      }

      if (itemsInput && Array.isArray(itemsInput) && itemsInput.length > 0) {
        const assets = await tx.asset.findMany({
          where: { id: { in: itemsInput.map((id: number) => Number(id)) } },
          select: { id: true, item_type: true },
        });

        const foundAssetIds = assets.map((asset) => asset.id);
        const missingAssets = itemsInput.filter(
          (id: number) => !foundAssetIds.includes(id),
        );
        if (missingAssets.length > 0) {
          throw new BadRequestException(
            `Assets not found: ${missingAssets.join(', ')}`,
          );
        }

        const assetMappings = assets.map((asset) => ({
          asset_parent: result.asset_id,
          asset_child: asset.id,
        }));

        console.log(assetMappings);

        await tx.mappingAssetsItems.createMany({
          data: assetMappings,
        });
      }

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          result,
          logs.userId,
          tx,
        );
      }

      if (result) {
        const fullResult = await tx.licenses.findUnique({
          where: { id: result.id },
          include: {
            asset: {
              include: {
                Items: {
                  include: {
                    items_child: {
                      include: {
                        Computers: {
                          include: {
                            asset: true,
                          },
                        },
                        Licenses: {
                          include: {
                            asset: true,
                          },
                        },
                        Documents: {
                          include: {
                            asset: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        });
        const filteredResult = {
          ...fullResult,
          items:
            fullResult.asset?.Items?.map((item) => {
              const { Computers, Licenses, Documents } = item.items_child;

              const filteredItem = [];

              if (Computers && Computers.length > 0)
                filteredItem.push(Computers[0]);
              if (Licenses && Licenses.length > 0)
                filteredItem.push(Licenses[0]);
              if (Documents && Documents.length > 0)
                filteredItem.push(Documents[0]);

              return filteredItem;
            })?.flat() || [],
        };

        if (filteredResult.asset) {
          delete filteredResult.asset;
        }
        return filteredResult;
      }

      return result;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.licenses.delete({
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
      throw new NotFoundException('License #' + id + ' not found');
    }
    let itemsInput = [];
    if (data.items) {
      if (typeof data.items === 'string') {
        try {
          itemsInput = JSON.parse(data.items);
          delete data.items;
        } catch (e) {
          throw new BadRequestException('Invalid JSON format for items', e);
        }
      } else if (Array.isArray(data.items)) {
        itemsInput = data.items;
      } else {
        throw new BadRequestException('Invalid items format');
      }
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      if (data.publisher_id) {
        const publisherExists = await tx.mD_Type.findUnique({
          where: { id: Number(data.publisher_id), item_type: 'publisher' },
        });

        if (!publisherExists) {
          throw new NotFoundException(
            `Publisher with ID ${data.publisher_id} not found`,
          );
        }
      }

      if (data.type_id) {
        const typeExists = await tx.mD_Type.findUnique({
          where: { id: Number(data.type_id), item_type: 'type' },
        });

        if (!typeExists) {
          throw new NotFoundException(`Type with ID ${data.type_id} not found`);
        }
      }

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
      }

      if (data.status_id) {
        const statusExists = await tx.mD_Status.findUnique({
          where: { id: Number(data.status_id), item_status: 'licenses_status' },
        });

        if (!statusExists) {
          throw new NotFoundException(
            `Status with ID ${data.status_id} not found`,
          );
        }
      }

      const updatedLicense = await tx.licenses.update({
        where: {
          id,
        },
        data: {
          name: data.name,
          expiration: data.expiration,
          description: data.description,
          serial_number: data.serial_number,
          price: data.price || null,
          owner_name: owner?.name || null,
          ...(owner?.id && {
            owner: {
              connect: { id: owner.id },
            },
          }),
          ...(data.status_id && {
            status: {
              connect: { id: Number(data.status_id) },
            },
          }),
          ...(data.publisher_id && {
            publisher: {
              connect: { id: Number(data.publisher_id) },
            },
          }),
          ...(data.type_id && {
            type: {
              connect: { id: Number(data.type_id) },
            },
          }),
        },
      });
      if (itemsInput && Array.isArray(itemsInput) && itemsInput.length > 0) {
        const assets = await tx.asset.findMany({
          where: { id: { in: itemsInput.map((id: number) => Number(id)) } },
          select: { id: true, item_type: true },
        });

        const foundAssetIds = assets.map((asset) => asset.id);
        const missingAssets = itemsInput.filter(
          (id: number) => !foundAssetIds.includes(id),
        );

        if (missingAssets.length > 0) {
          throw new BadRequestException(
            `Assets not found: ${missingAssets.join(', ')}`,
          );
        }

        await tx.mappingAssetsItems.deleteMany({
          where: {
            asset_parent: updatedLicense.asset_id,
          },
        });

        const assetMappings = assets.map((asset) => ({
          asset_parent: updatedLicense.asset_id,
          asset_child: asset.id,
        }));

        await tx.mappingAssetsItems.createMany({
          data: assetMappings,
        });
      }
      // Update asset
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
          logs.item_id,
          logs.item_type,
          exist,
          updatedLicense,
          logs.userId,
          tx,
        );
      }

      return updatedLicense;
    });

    return transaction;
  }

  async getLicensesExpiringInDays(days: number): Promise<any[]> {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    return this.prisma.licenses.findMany({
      where: {
        expiration: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });
  }

  async getExpiringLicenses(): Promise<{
    in7Days: any[];
    in14Days: any[];
    in30Days: any[];
  }> {
    const in7Days = await this.getLicensesExpiringInDays(7);
    const in14Days = await this.getLicensesExpiringInDays(14);
    const in30Days = await this.getLicensesExpiringInDays(30);

    return { in7Days, in14Days, in30Days };
  }

  async updateStatusExpired() {
    const statusInactive = await this.prisma.mD_Status.findFirst({
      where: { name: 'Inactive', item_status: 'licenses_status' },
      select: { id: true },
    });
    const statusActive = await this.prisma.mD_Status.findFirst({
      where: { name: 'Active', item_status: 'licenses_status' },
      select: { id: true },
    });

    const licenses = await this.prisma.licenses.findMany({
      where: {
        expiration: {
          lt: new Date(),
        },
        status_id: statusActive.id,
      },
    });

    if (licenses.length > 0) {
      await this.prisma.licenses.updateMany({
        where: {
          expiration: {
            lt: new Date(),
          },
          status_id: statusActive.id,
        },
        data: {
          status_id: statusInactive.id,
        },
      });
    }
  }
}
