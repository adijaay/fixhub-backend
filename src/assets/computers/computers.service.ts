import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class ComputersService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) { }

  async findOne(id: number) {
    const computer = await this.prisma.computers.findUnique({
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

    if (!computer) {
      throw new NotFoundException('Computer not found');
    }

    const result = {
      ...computer,
      items:
        computer.asset?.Items?.map((item) => {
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

  async findAll(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [{ name: { contains: data.search } }];
    }

    if (data.manufacturer_id) {
      where.manufacturer_id = Number(data.manufacturer_id);
    }

    if (data.type_id) {
      where.type_id = Number(data.type_id);
    }

    if (data.status_id) {
      where.status_id = Number(data.status_id);
    }
    if (data.security) {
      where.security = {
        contains: data.security,
      };
    }

    if (data.inventory_number) {
      where.inventory_number = { contains: data.inventory_number };
    }

    if (data.models_id) {
      where.models_id = Number(data.models_id);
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

    const totalItems = await this.prisma.computers.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.computers.findMany({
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

    if (data.manufacturer_id) {
      where.manufacturer_id = Number(data.manufacturer_id);
    }

    if (data.type_id) {
      where.type_id = Number(data.type_id);
    }

    if (data.status_id) {
      where.status_id = Number(data.status_id);
    }

    if (data.inventory_number) {
      where.inventory_number = { contains: data.inventory_number };
    }

    if (data.models_id) {
      where.models_id = Number(data.models_id);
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

    const totalItems = await this.prisma.computers.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.computers.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: {
        computer_type: true,
        manufacturer: true,
        status: true,
        model: true,
        location: true,
      },
    });

    const result = items.map((item) => ({
      ...item,
      manufacturer_name: item.manufacturer?.name,
      computer_type_name: item.computer_type?.name,
      status_name: item.status?.name,
      model_name: item.model?.name,
      location_name: item.location?.name,
    }));

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: result,
    };
  }

  async create(data: any, logs?: any) {
    if (data.manufacturer_id) {
      data.manufacturer_id = Number(data.manufacturer_id);
      await this.validateId(
        data.manufacturer_id,
        'Manufacturer',
        this.prisma.mD_Manufacturer,
      );
    }

    if (data.models_id) {
      data.models_id = Number(data.models_id);
      await this.validateId(data.models_id, 'Model', this.prisma.mD_Models);
    }

    if (data.type_id) {
      data.type_id = Number(data.type_id);
      await this.validateId(data.type_id, 'Type', this.prisma.mD_Type);
    }

    if (data.status_id) {
      data.status_id = Number(data.status_id);
      await this.validateId(data.status_id, 'Status', this.prisma.mD_Status);
    }

    if (data.location_id) {
      data.location_id = Number(data.location_id);
      await this.validateId(
        data.location_id,
        'Location',
        this.prisma.mD_Locations,
      );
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
      if (data.serial_number) {
        const snExist = await tx.computers.findUnique({
          where: { serial_number: data.serial_number },
        });

        if (snExist) {
          throw new BadRequestException(
            `Computer with serial number ${data.serial_number} already exists`,
          );
        }
      }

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
          item_type: Table.computers,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      const createData: any = {
        name: data.name || null,
        serial_number: data.serial_number || null,
        inventory_number: data.inventory_number || null,
        price: data.price || null,
        security: data.security || null,
        expiration: data.expiration || null,
        owner_name: owner?.name || null,
        ...(owner && {
          owner: {
            connect: { id: owner.id },
          },
        }),
      };

      createData.asset = {
        connect: { id: asset.id },
      };

      if (data.manufacturer_id) {
        createData.manufacturer = {
          connect: { id: Number(data.manufacturer_id) },
        };
      }

      if (data.models_id) {
        createData.model = {
          connect: { id: Number(data.models_id) },
        };
      }

      if (data.type_id) {
        createData.computer_type = {
          connect: { id: Number(data.type_id) },
        };
      }

      if (data.status_id) {
        createData.status = {
          connect: { id: Number(data.status_id) },
        };
      }

      if (data.location_id) {
        createData.location = {
          connect: { id: Number(data.location_id) },
        };
      }

      const result = await tx.computers.create({
        data: createData,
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

        const assetMappings = assets.map((asset) => ({
          asset_parent: result.asset_id,
          asset_child: asset.id,
        }));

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

      const fullResult = await tx.computers.findUnique({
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
            if (Licenses && Licenses.length > 0) filteredItem.push(Licenses[0]); // Ambil item pertama dari Licenses
            if (Documents && Documents.length > 0)
              filteredItem.push(Documents[0]);

            return filteredItem;
          })?.flat() || [],
      };

      if (filteredResult.asset) {
        delete filteredResult.asset;
      }
      return filteredResult;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.computers.delete({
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
    const prisma = this.prisma;

    const computer = await prisma.computers.findUnique({
      where: { id },
    });

    if (!computer) {
      throw new NotFoundException(`Computer with ID ${id} not found`);
    }

    if (data.manufacturer_id) {
      data.manufacturer_id = Number(data.manufacturer_id);
      await this.validateId(
        data.manufacturer_id,
        'Manufacturer',
        prisma.mD_Manufacturer,
      );
    }

    if (data.models_id) {
      data.models_id = Number(data.models_id);
      await this.validateId(data.models_id, 'Model', prisma.mD_Models);
    }

    if (data.type_id) {
      data.type_id = Number(data.type_id);
      await this.validateId(data.type_id, 'Type', prisma.mD_Type);
    }

    if (data.status_id) {
      data.status_id = Number(data.status_id);
      await this.validateId(data.status_id, 'Status', prisma.mD_Status);
    }

    if (data.location_id) {
      data.location_id = Number(data.location_id);
      await this.validateId(
        data.location_id,
        'Location',
        this.prisma.mD_Locations,
      );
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
      }

      const updateData: any = {
        name: data.name || undefined,
        serial_number: data.serial_number || undefined,
        inventory_number: data.inventory_number || undefined,
        security: data.security || null,
        price: data.price || undefined,
        expiration: data.expiration || undefined,
        owner_name: owner?.name || undefined,
        ...(owner && {
          owner: {
            connect: { id: owner.id },
          },
        }),
      };

      if (data.manufacturer_id) {
        updateData.manufacturer = {
          connect: { id: data.manufacturer_id },
        };
      }

      if (data.models_id) {
        updateData.model = {
          connect: { id: data.models_id },
        };
      }

      if (data.type_id) {
        updateData.computer_type = {
          connect: { id: data.type_id },
        };
      }

      if (data.status_id) {
        updateData.status = {
          connect: { id: data.status_id },
        };
      }

      if (data.location_id) {
        updateData.location = {
          connect: { id: Number(data.location_id) },
        };
      }

      const result = await tx.computers.update({
        where: { id },
        data: updateData,
      });

      await tx.asset.update({
        where: {
          id: computer.asset_id,
        },
        data: {
          name: data.name,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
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
            asset_parent: result.asset_id,
          },
        });

        const assetMappings = assets.map((asset) => ({
          asset_parent: result.asset_id,
          asset_child: asset.id,
        }));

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

      const fullResult = await tx.computers.findUnique({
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
            if (Licenses && Licenses.length > 0) filteredItem.push(Licenses[0]); // Ambil item pertama dari Licenses
            if (Documents && Documents.length > 0)
              filteredItem.push(Documents[0]);

            return filteredItem;
          })?.flat() || [],
      };

      if (filteredResult.asset) {
        delete filteredResult.asset;
      }
      return filteredResult;
    });

    return transaction;
  }

  validateId = async (id: number, tableName: string, prismaModel: any) => {
    const record = await prismaModel.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`${tableName} with ID ${id} not found`);
    }
  };

  async getComputersExpiringInDays(days: number) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    return this.prisma.computers.findMany({
      where: {
        expiration: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });
  }

  async getExpiringComputers(): Promise<{
    in7Days: any[];
    in14Days: any[];
    in30Days: any[];
  }> {
    const in7Days = await this.getComputersExpiringInDays(7);
    const in14Days = await this.getComputersExpiringInDays(14);
    const in30Days = await this.getComputersExpiringInDays(30);

    return {
      in7Days,
      in14Days,
      in30Days,
    };
  }

  async updateStatusExpired() {
    const statusInactive = await this.prisma.mD_Status.findFirst({
      where: { name: 'Inactive', item_status: 'computer_status' },
      select: { id: true },
    });
    const statusActive = await this.prisma.mD_Status.findFirst({
      where: { name: 'Active', item_status: 'computer_status' },
      select: { id: true },
    });

    const computers = await this.prisma.computers.findMany({
      where: {
        expiration: {
          lt: new Date(),
        },
        status_id: statusActive.id,
      },
    });

    if (computers.length > 0) {
      await this.prisma.computers.updateMany({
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
