import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { logger, LogService } from 'src/utils';
import { PhaseProject } from './dto/project.dto';

const accountWeights: Record<string, number> = {
  Enterprise: 0.3,
  Government: 2,
};

const typeOutputWeights: Record<string, number> = {
  COTS: 0.1,
  Customation: 0.2,
  COTS_Onpremise: 0.2,
  Customation_Onpremise: 0.3,
  Solution: 2,
};

const phaseWeights: Record<string, number> = {
  'Solution_Design_(Presales)_EA': 0.2,
  'Solution_Design_(Presales)_GA': 1,
  Solution_Service_Delivery: 0.2,
  PoC: 0.2,
  Delivery: 0.2,
  Operational_Maintenance: 1,
  'Development_from_Scratch_(including_STG)': 2,
};

function getValueWeight(value: number): number {
  if (value <= 100_000_000) return 0.1;
  if (value <= 300_000_000) return 0.2;
  if (value <= 2_000_000_000) return 0.5;
  if (value <= 10_000_000_000) return 1;
  return 2;
}

const riskWeights: Record<string, number> = {
  SMALL: 0.3,
  MEDIUM: 1,
  HIGH: 2,
};

const frequencyWeights: Record<string, number> = {
  lte10: 0.1,   // ≤ 10 jam/minggu
  gt10: 0.2,    // > 10 jam/minggu
  gt16: 0.4,    // > 16 jam/minggu
  gt24: 2,      // > 24 jam/minggu
};

type LoadProject = {
  value: number;
  account_type: string;
  type_output: string;
  phase: string;
  risk: string;
  frequency: string;
};

@Injectable()
export class ProjectsService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [
        { name: { contains: data.search } },
      ];
    }

    if (data.phase) {
      where.phase = data.phase;
    }

    if (data.frequency) {
      where.frequency = data.frequency;
    }

    if (data.risk) {
      where.risk = data.risk;
    }

    if (data.account_type) {
      where.account_type = data.account_type;
    }

    if (data.type_output) {
      where.type_output = data.type_output;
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
    });

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const formattedItems = items.map(({ ...rest }) => ({
      ...rest,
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

    const duplicateName = await prisma.project.findFirst({
      where: {
        name: data.name,
      },
      select: { id: true }
    });

    if (duplicateName) {
      throw new BadRequestException(`Project name '${data.name}' already exists`);
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const assetsInput = data.items ? JSON.parse(data.items) : null;
      delete data.items;

      const productsInput = data.products || null;
      delete data.products;

      const result = await tx.project.create({
        data: {
          ...data,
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

      // New products logic
      if (productsInput && Array.isArray(productsInput) && productsInput.length > 0) {
        const products = await tx.products.findMany({
          where: { id: { in: productsInput.map((id: number) => Number(id)) } },
          select: { id: true, name: true },
        });

        const foundProductIds = products.map((product) => product.id);
        const missingProducts = productsInput.filter(
          (id: number) => !foundProductIds.includes(id),
        );

        if (missingProducts.length > 0) {
          throw new BadRequestException(
            `Products not found: ${missingProducts.join(', ')}`,
          );
        }

        const productMappings = products.map((product) => ({
          projectId: result.id,
          productId: product.id,
        }));

        await tx.projectProduct.createMany({
          data: productMappings,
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

      if (!data.load) {
        const dataLoad: LoadProject = {
          value: result.value,
          account_type: result.account_type,
          type_output: result.type_output,
          phase: result.phase,
          risk: result.risk,
          frequency: result.frequency,
        }

        const load = await this.calculateLoadProject(dataLoad);

        await tx.project.update({
          where: { id: result.id },
          data: { load: load.totalPerProject }
        });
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
          ProjectProduct: {
            include: {
              product: true,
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

  async findOne2(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
    });

    const loadProject: LoadProject = {
      value: project.value,
      account_type: project.account_type,
      type_output: project.type_output,
      phase: project.phase,
      risk: project.risk,
      frequency: project.frequency,
    }

    const load = await this.calculateLoadProject(loadProject);

    return { ...project, load };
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

  async findOneDetail(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        ProjectUser: {
          select: {
            id: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            role: true,
          },
        },
        ProjectProduct: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }

  async update(id: number, data: any, logs?: any) {
    const exist = await this.prisma.project.findUnique({
      where: { id },
    });

    if (!exist) {
      throw new NotFoundException('Project not found');
    }

    if (data.name && data.name !== exist.name) {
      const duplicateName = await this.prisma.project.findFirst({
        where: {
          name: data.name,
          id: { not: id }
        },
        select: { id: true }
      });

      if (duplicateName) {
        throw new BadRequestException(`Project name '${data.name}' already exists`);
      }
    }

    const prisma = this.prisma;

    let assetsInput = null;
    if (data.items) {
      assetsInput = JSON.parse(data.items);
      delete data.items;
    }

    let productsInput = null;
    if (data.products) {
      productsInput = data.products;
      delete data.products;
    }

    const transaction = await prisma.$transaction(async (tx) => {
      if (data.load) {
        data.load = data.load;
      } else {
        const dataLoad: LoadProject = {
          value: data.value || exist.value,
          account_type: data.account_type || exist.account_type,
          type_output: data.type_output || exist.type_output,
          phase: data.phase || exist.phase,
          risk: data.risk || exist.risk,
          frequency: data.frequency || exist.frequency,
        }

        const load = await this.calculateLoadProject(dataLoad);
        data.load = load.totalPerProject;
      }

      const result = await tx.project.update({
        where: {
          id,
        },
        data: {
          ...data,
        },
      });

      if (data.items) {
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
      }

      // Handle products update
      if (productsInput !== null) {
        if (Array.isArray(productsInput) && productsInput.length > 0) {
          const products = await tx.products.findMany({
            where: { id: { in: productsInput.map((id: number) => Number(id)) } },
            select: { id: true, name: true },
          });

          const foundProductIds = products.map((product) => product.id);
          const missingProducts = productsInput.filter(
            (id: number) => !foundProductIds.includes(id),
          );

          if (missingProducts.length > 0) {
            throw new BadRequestException(
              `Products not found: ${missingProducts.join(', ')}`,
            );
          }

          // Delete existing product relationships
          await tx.projectProduct.deleteMany({
            where: {
              projectId: id,
            },
          });

          // Create new product relationships
          const productMappings = products.map((product) => ({
            projectId: result.id,
            productId: product.id,
          }));

          await tx.projectProduct.createMany({
            data: productMappings,
          });
        } else {
          // If productsInput is empty array, delete all existing relationships
          await tx.projectProduct.deleteMany({
            where: {
              projectId: id,
            },
          });
        }
      }

      await this.calculateWeightPersonPerProject(id);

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
          ProjectProduct: {
            include: {
              product: true,
            },
          },
        },
      });
      return project;
    });

    await this.updateProjectUsersAvailability(id);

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
        // status_id: statusActive.id,
      },
    });

    if (projects.length > 0) {
      await this.prisma.project.updateMany({
        where: {
          end_date: {
            lt: new Date(),
          },
          // status_id: statusActive.id,
        },
        data: {
          // status_id: statusInactive.id,
        },
      });
    }
  }

  async calculateLoadProject(data: LoadProject) {
    const { value, account_type, type_output, phase, risk, frequency } = data;

    const accountWeight = accountWeights[account_type] ?? 0;
    const typeOutputWeight = typeOutputWeights[type_output] ?? 0;
    const phaseWeight = phaseWeights[phase] ?? 0;
    const valueWeight = getValueWeight(value);
    const riskWeight = riskWeights[risk] ?? 0;
    const frequencyWeight = frequencyWeights[frequency] ?? 0;

    const total =
      accountWeight +
      typeOutputWeight +
      phaseWeight +
      valueWeight +
      riskWeight +
      frequencyWeight;

    const totalPerProject = total / 12;

    return {
      accountWeight: parseFloat(accountWeight.toFixed(2)),
      typeOutputWeight: parseFloat(typeOutputWeight.toFixed(2)),
      phaseWeight: parseFloat(phaseWeight.toFixed(2)),
      valueWeight: parseFloat(valueWeight.toFixed(2)),
      riskWeight: parseFloat(riskWeight.toFixed(2)),
      frequencyWeight: parseFloat(frequencyWeight.toFixed(2)),
      total: parseFloat(total.toFixed(2)),
      totalPerProject: parseFloat(totalPerProject.toFixed(2)),
    };
  }

  async calculateWeightPersonPerProject(projectId: number) {
    // Get project details
    const project = await this.prisma.project.findUnique({
      where: { id: Number(projectId) },
      select: {
        id: true,
        type_output: true,
        phase: true,
        load: true,
        ProjectUser: {
          select: {
            id: true,
            userId: true,
            role: true
          }
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    // Get project products to check for SmartCard
    const projectProduct = await this.prisma.projectProduct.findMany({
      where: { projectId: Number(projectId) },
      select: {
        productId: true,
        product: {
          select: {
            name: true,
          },
        },
      },
    });

    const projectLoad = project.load || 0;
    const hasSmartCard = projectProduct.some(p =>
      p.product?.name?.toLowerCase() === 'smartcard'
    );

    const roleWeights = {
      'Program Manager Owner': 3.00,
      'Program Manager Executor / Project Manager': 5.00,
      'Project Manager (khusus SmartCard)': 4.00,
      'Co-Project Manager (khusus Smartcard)': 2.00,
      'Project Manager (khusus COTS)': 2.00,
      'Co-Project Manager (khusus COTS)': 1.00,
      'Co-Project Manager / Junior Project Manager': 3.00,
      'Junior Technical Project Manager': 4.00,
      'Technical Writer': 2.00,
      'Supervisor': 2.00,
      'PMO': 3.00,
      'Engineer': 5.00,
    };

    const phaseBasedRoles = {
      'Business Analyst': {
        [PhaseProject.SOLUTIONDESIGNEA]: 5.00,
        [PhaseProject.SOLUTIONDESIGNGA]: 5.00,
        [PhaseProject.PoC]: 1.00,
        [PhaseProject.DELIVERY]: 4.00,
      },
      'Solution Analyst': {
        [PhaseProject.SOLUTIONDESIGNEA]: 5.00,
        [PhaseProject.SOLUTIONDESIGNGA]: 5.00,
        [PhaseProject.PoC]: 1.00,
        [PhaseProject.DELIVERY]: 4.00,
      }
    };

    // Calculate weight for each role
    const calculateRoleWeight = (role: string): number => {
      let weight = 0;

      if (role === 'Project Manager') {
        if (project.type_output === 'COTS') {
          weight = roleWeights['Project Manager (khusus COTS)'] || 2.00;
        } else if (hasSmartCard) {
          weight = roleWeights['Project Manager (khusus SmartCard)'] || 4.00;
        } else {
          weight = 5.00; // Default Project Manager weight
        }
      }
      else if (role === 'Co-Project Manager') {
        if (project.type_output === 'COTS') {
          weight = roleWeights['Co-Project Manager (khusus COTS)'] || 1.00;
        } else if (hasSmartCard) {
          weight = roleWeights['Co-Project Manager (khusus Smartcard)'] || 2.00;
        } else {
          weight = 3.00; // Default Co-Project Manager weight
        }
      }
      else if (phaseBasedRoles[role]) {
        const phaseWeights = phaseBasedRoles[role];
        weight = phaseWeights[project.phase] || 0;
      }
      else {
        weight = roleWeights[role] || 0;
      }

      return weight * projectLoad;
    };

    // Prepare bulk update data
    const bulkUpdates = project.ProjectUser.map(projectUser => {
      if (!projectUser.role) {
        throw new BadRequestException(`Role not found for user ${projectUser.userId} in project ${projectId}`);
      }

      const calculatedWeight = calculateRoleWeight(projectUser.role);

      return {
        where: { id: projectUser.id },
        data: { weight: calculatedWeight }
      };
    });

    // Perform bulk update using transaction
    const updateResults = await this.prisma.$transaction(
      bulkUpdates.map(update =>
        this.prisma.projectUser.update(update)
      )
    );

    return {
      message: 'Weight calculations updated successfully',
      projectId: projectId,
      updatedUsers: updateResults.length,
      details: updateResults.map(result => ({
        projectUserId: result.id,
        userId: result.userId,
        role: result.role,
        weight: result.weight
      }))
    };
  }

  private async updateProjectUsersAvailability(projectId: number) {
    try {
      logger.info(`Starting availability update for users in project ${projectId}`);

      // Get semua user yang ada di project ini dan isManualAvail: true
      const projectUsers = await this.prisma.projectUser.findMany({
        where: {
          projectId: projectId,
          user: {
            isManualAvail: true // Hanya user yang diizinkan automatic update
          }
        },
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              availability: true,
            },
          },
        },
        distinct: ['userId'],
      });

      const users = projectUsers.map(pu => pu.user);

      if (users.length === 0) {
        logger.info(`No users found for availability update in project ${projectId}`);
        return;
      }

      logger.info(`Found ${users.length} users to update availability in project ${projectId}`);

      let updatedCount = 0;
      let skippedCount = 0;

      // Update availability untuk setiap user
      for (const user of users) {
        try {
          // Calculate total load for user
          const totalLoad = await this.calculateTotalLoadUser(user.id);

          // Calculate new availability based on total load
          const newAvailability = this.calculateAvailabilityFromLoad(totalLoad);

          // Only update if availability changed
          if (newAvailability !== user.availability) {
            await this.prisma.user.update({
              where: { id: user.id },
              data: { availability: newAvailability },
            });

            logger.info(
              `Updated user availability: ${user.name} (ID: ${user.id}) - Load: ${totalLoad}, Availability: ${user.availability} -> ${newAvailability}`
            );
            updatedCount++;
          } else {
            skippedCount++;
          }

        } catch (error) {
          logger.error({
            message: `Error updating availability for user ${user.id} in project ${projectId}`,
            error: error.message,
          });
        }
      }

      logger.info(
        `Project ${projectId} user availability update completed. Updated: ${updatedCount}, Skipped: ${skippedCount}`
      );

    } catch (error) {
      logger.error({
        message: `Error during project ${projectId} user availability update`,
        error: error.message,
      });
    }
  }

  private calculateAvailabilityFromLoad(totalLoad: number): number {
    const availability = Math.max(0, 100 - Math.round(totalLoad / 20));
    return availability;
  }

  private async calculateTotalLoadUser(userId: number) {
    const projectUsers = await this.prisma.projectUser.findMany({
      where: { userId },
      select: {
        weight: true,
      },
    });

    return projectUsers.reduce((total, user) => total + user.weight, 0);
  }
}
