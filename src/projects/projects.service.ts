import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class ProjectsService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) { }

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

    if (data.owner_id) {
      where.owner_id = Number(data.owner_id);
    }

    if (data.status) {
      where.status = data.status;
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const sortBy = data.sortBy || 'created_at';
    const order = data.order === 'asc' ? 'asc' : 'desc';

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.project.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.project.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: {
        status: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const formattedItems = items.map(({ status_id, status, ...rest }) => ({
      ...rest,
      status_name: status?.name || null,
    }));

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: formattedItems,
    };
  }

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: { id: data.owner_id },
        });
        if (!owner) {
          throw new BadRequestException('Owner not found');
        }
      }

      const assetsInput = data.items ? JSON.parse(data.items) : null;
      delete data.items;

      const result = await tx.project.create({
        data: {
          ...data,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      if (assetsInput && Array.isArray(assetsInput)) {
        const assets = await tx.asset.findMany({
          where: { id: { in: assetsInput.map((id: number) => Number(id)) } },
          select: { id: true, item_type: true },
        });

        const foundAssetIds = assets.map((asset) => asset.id);
        const missingAssets = assetsInput.filter(
          (id: number) => !foundAssetIds.includes(id),
        );
        if (missingAssets.length > 0) {
          throw new BadRequestException(
            `Assets not found: ${missingAssets.join(', ')}`,
          );
        }

        const assetMappings = assets.map((asset) => ({
          projectId: result.id,
          assetId: asset.id,
        }));

        await tx.projectAsset.createMany({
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

      const project = await tx.project.findUnique({
        where: {
          id: result.id,
        },
        include: {
          assets: {
            include: {
              asset: {
                include: {
                  Licenses: true,
                  Documents: true,
                  Computers: true,
                },
              },
            },
          },
        },
      });

      const cleanProject = {
        ...project,
        assets: project.assets.map((asset) => {
          let detail;

          // Pilih hanya satu kategori yang memiliki data
          if (asset.asset.Licenses?.length) {
            detail = asset.asset.Licenses;
          } else if (asset.asset.Documents?.length) {
            detail = asset.asset.Documents;
          } else if (asset.asset.Computers?.length) {
            detail = asset.asset.Computers;
          }

          return {
            ...asset,
            asset: {
              id: asset.asset.id,
              name: asset.asset.name,
              item_type: asset.asset.item_type,
              owner_name: asset.asset.owner_name,
              created_at: asset.asset.created_at,
              updated_at: asset.asset.updated_at,
              detail,
            },
          };
        }),
      };

      return cleanProject;
    });

    return transaction;
  }

  async findOne(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        assets: {
          include: {
            asset: {
              include: {
                Licenses: true,
                Documents: true,
                Computers: true,
              },
            },
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    let totalValue = 0;

    const formattedAssets = project.assets.map((projectAsset) => {
      const asset = projectAsset.asset;
      let detail;

      if (asset.Licenses?.length) {
        detail = asset.Licenses;
      } else if (asset.Documents?.length) {
        detail = asset.Documents;
      } else if (asset.Computers?.length) {
        detail = asset.Computers;
      }

      const assetValue = detail
        ? detail.reduce((sum, item) => sum + (item.price || 0), 0)
        : 0;
      totalValue += assetValue;

      return {
        ...projectAsset,
        asset: {
          id: asset.id,
          name: asset.name,
          item_type: asset.item_type,
          owner_name: asset.owner_name,
          created_at: asset.created_at,
          updated_at: asset.updated_at,
          detail,
        },
      };
    });
    const total_value_with_asset = project.value + totalValue;
    return {
      ...project,
      total_value_asset: totalValue,
      total_value_with_asset,
      assets: formattedAssets,
    };
  }

  async update(id: number, data: any, logs?: any) {
    const exist = await this.findOne(id);

    if (!exist) {
      throw new NotFoundException('Project not found');
    }
    const prisma = this.prisma;

    const assetsInput = JSON.parse(data.items);
    delete data.items;

    const transaction = await prisma.$transaction(async (tx) => {
      let owner = null;
      if (data.owner_id) {
        owner = await tx.mD_Owner.findUnique({
          where: { id: data.owner_id },
        });
        if (!owner) {
          throw new BadRequestException('Owner not found');
        }
      }

      const result = await tx.project.update({
        where: {
          id,
        },
        data: {
          ...data,
          owner_name: owner?.name || null,
          owner_id: owner?.id || null,
        },
      });

      if (assetsInput && Array.isArray(assetsInput)) {
        const assets = await tx.asset.findMany({
          where: { id: { in: assetsInput.map((id: number) => Number(id)) } },
          select: { id: true, item_type: true },
        });

        const foundAssetIds = assets.map((asset) => asset.id);
        const missingAssets = assetsInput.filter(
          (id: number) => !foundAssetIds.includes(id),
        );

        if (missingAssets.length > 0) {
          throw new BadRequestException(
            `Assets not found: ${missingAssets.join(', ')}`,
          );
        }

        await tx.projectAsset.deleteMany({
          where: {
            projectId: id,
          },
        });

        const assetMappings = assets.map((asset) => ({
          projectId: result.id,
          assetId: asset.id,
        }));

        await tx.projectAsset.createMany({
          data: assetMappings,
        });
      }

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

      const project = await tx.project.findUnique({
        where: {
          id: result.id,
        },
        include: {
          assets: {
            include: {
              asset: true,
            },
          },
        },
      });
      return project;
    });
    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.project.delete({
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

  async updateStatusExpired() {
    const statusInactive = await this.prisma.mD_Status.findFirst({
      where: { name: 'Inactive', item_status: 'project_status' },
      select: { id: true },
    });
    const statusActive = await this.prisma.mD_Status.findFirst({
      where: { name: 'Active', item_status: 'project_status' },
      select: { id: true },
    });

    const projects = await this.prisma.project.findMany({
      where: {
        end_date: {
          lt: new Date(),
        },
        status_id: statusActive.id,
      },
    });

    if (projects.length > 0) {
      await this.prisma.project.updateMany({
        where: {
          end_date: {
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
