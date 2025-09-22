import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { logger, LogService, UploadService } from 'src/utils';
import { PhaseProject } from './dto/project.dto';
import { Prisma } from '@prisma/client';
import { Table } from 'src/constants';
import * as fs from 'fs/promises';
import * as path from 'path';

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
    private uploadService: UploadService,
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

  async create(data: any, documents?: Express.Multer.File[], logs?: any) {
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
      const productsInput = data.products || null;
      const clientsInput = data.clientIds || null;
      const vendorsInput = data.vendorIds || null;

      delete data.vendorIds;
      delete data.clientIds;
      delete data.products;

      const result = await tx.project.create({
        data: {
          ...data,
        },
      });

      if (documents && documents.length > 0) {
        await this.handleDocuments(
          documents,
          result.id,
          logs?.userId,
          tx
        );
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

      // clients
      if (clientsInput && Array.isArray(clientsInput) && clientsInput.length > 0) {
        const clients = await tx.mD_Clients.findMany({
          where: { id: { in: clientsInput.map((id: number) => Number(id)) } },
          select: { id: true, name: true },
        });

        const foundClientIds = clients.map((client) => client.id);
        const missingClients = clientsInput.filter(
          (id: number) => !foundClientIds.includes(id),
        );

        if (missingClients.length > 0) {
          throw new BadRequestException(
            `Clients not found: ${missingClients.join(', ')}`,
          );
        }

        const clientMappings = clients.map((client) => ({
          projectId: result.id,
          clientId: client.id,
        }));

        await tx.projectClient.createMany({
          data: clientMappings,
        });
      }

      // vendor
      if (vendorsInput && Array.isArray(vendorsInput) && vendorsInput.length > 0) {
        const vendors = await tx.supplier.findMany({
          where: { id: { in: vendorsInput.map((id: number) => Number(id)) } },
          select: { id: true, supplier_name: true },
        });

        const foundVendorIds = vendors.map((vendor) => vendor.id);
        const missingVendors = vendorsInput.filter(
          (id: number) => !foundVendorIds.includes(id),
        );

        if (missingVendors.length > 0) {
          throw new BadRequestException(
            `Vendor not found: ${missingVendors.join(', ')}`,
          );
        }

        const vendorMappings = vendors.map((vendor) => ({
          projectId: result.id,
          vendorId: vendor.id,
        }));

        await tx.projectVendor.createMany({
          data: vendorMappings,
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
          ProjectProduct: {
            include: {
              product: true,
            },
          },
          ProjectDocs: {
            include: {
              document: true,
            },
          },
          ProjectHistory: true
        },
      });

      const cleanProject = {
        ...project,
      };

      return cleanProject;
    });

    return transaction;
  }

  private async handleDocuments(
    documents: Express.Multer.File[],
    project_id: number,
    userId: number | undefined,
    tx: Prisma.TransactionClient,
  ) {
    for (const document of documents) {
      try {
        const fileUrl = this.uploadService.getFileUrl(document);
        const fileName = document.originalname;

        const asset = await tx.asset.create({
          data: {
            name: fileName,
            item_type: 'project_docs',
          },
        });

        const uploadedDocument = await tx.documents.create({
          data: {
            name: fileName,
            isPublic: true,
            filename: fileName,
            filepath: fileUrl,
            assetId: asset.id,
          },
        });

        const log = {
          item_type: Table.project,
          userId: userId,
        };

        await this.logService.createLog(
          log.item_type,
          uploadedDocument,
          log.userId,
          tx,
        );

        await tx.projectDocs.create({
          data: {
            projectId: project_id,
            documentId: uploadedDocument.id,
          },
        });
      } catch (err) {
        throw err;
      }
    }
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
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    let totalValue = 0;

    const total_value_with_asset = project.value + totalValue;
    return {
      ...project,
      total_value_asset: totalValue,
      total_value_with_asset,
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
        ProjectDocs: {
          include: {
            document: true,
          },
        },
        ProjectHistory: true
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }

  async update(id: number, data: any, documents?: Express.Multer.File[], logs?: any) {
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

    let productsInput = null;
    if (data.products) {
      productsInput = data.products;
      delete data.products;
    }

    let vendorsInput = null;
    if (data.vendorIds) {
      vendorsInput = data.vendorIds;
      delete data.vendorIds;
    }

    let clientrsInput = null;
    if (data.clientIds) {
      clientrsInput = data.clientIds;
      delete data.clientIds;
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

      if (data.deletedDocIds?.length) {
        await tx.projectDocs.deleteMany({
          where: {
            id: { in: data.deletedDocIds },
            projectId: id,
          },
        });
      }

      if (data.deletedDocIds) {
        delete data.deletedDocIds
      }

      const result = await tx.project.update({
        where: {
          id,
        },
        data: {
          ...data,
        },
      });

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

      // Handle clients update
      if (clientrsInput !== null) {
        if (Array.isArray(clientrsInput) && clientrsInput.length > 0) {
          const clients = await tx.mD_Clients.findMany({
            where: { id: { in: clientrsInput.map((id: number) => Number(id)) } },
            select: { id: true, name: true },
          });

          const foundClientIds = clients.map((client) => client.id);
          const missingClients = clientrsInput.filter(
            (id: number) => !foundClientIds.includes(id),
          );

          if (missingClients.length > 0) {
            throw new BadRequestException(
              `Client not found: ${missingClients.join(', ')}`,
            );
          }

          // Delete existing clients relationships
          await tx.projectClient.deleteMany({
            where: {
              projectId: id,
            },
          });

          // Create new clients relationships
          const clientMappings = clients.map((client) => ({
            projectId: result.id,
            clientId: client.id,
          }));

          await tx.projectClient.createMany({
            data: clientMappings,
          });
        } else {
          // If clientrsInput is empty array, delete all existing relationships
          await tx.projectClient.deleteMany({
            where: {
              projectId: id,
            },
          });
        }
      }

      // Handle vendor update
      if (vendorsInput !== null) {
        if (Array.isArray(vendorsInput) && vendorsInput.length > 0) {
          const vendors = await tx.supplier.findMany({
            where: { id: { in: vendorsInput.map((id: number) => Number(id)) } },
            select: { id: true, supplier_name: true },
          });

          const foundVendorIds = vendors.map((client) => client.id);
          const missingVendors = vendorsInput.filter(
            (id: number) => !foundVendorIds.includes(id),
          );

          if (missingVendors.length > 0) {
            throw new BadRequestException(
              `Vendor not found: ${missingVendors.join(', ')}`,
            );
          }

          // Delete existing vendors relationships
          await tx.projectVendor.deleteMany({
            where: {
              projectId: id,
            },
          });

          // Create new vendors relationships
          const vendorMappings = vendors.map((vendor) => ({
            projectId: result.id,
            vendorId: vendor.id,
          }));

          await tx.projectVendor.createMany({
            data: vendorMappings,
          });
        } else {
          // If vendorsInput is empty array, delete all existing relationships
          await tx.projectVendor.deleteMany({
            where: {
              projectId: id,
            },
          });
        }
      }

      await this.calculateWeightPersonPerProject(id);

      // Tambah dokumen baru
      if (documents && documents.length > 0) {
        await this.handleDocuments(
          documents,
          result.id,
          logs?.userId,
          tx,
        );
      }

      //project history
      if (exist.phase !== result.phase) {
        await tx.projectHistory.create({
          data: {
            projectId: result.id,
            phase: exist.phase,
            status: exist.status,
            value: {
              name: exist.name,
              description: exist.account_type,
              frequency: exist.frequency,
              phase: exist.phase,
              project_number: exist.project_number,
              risk: exist.risk,
              type_output: exist.type_output,
              status: exist.status,
              solution_start: exist.solution_start,
              solution_end: exist.solution_end,
              remarks: exist.remarks,
              mou_date: exist.mou_date,
              mou_number: exist.mou_number,
              poc_start: exist.poc_start,
              poc_end: exist.poc_end,
              kickoff: exist.kickoff,
              final_uat: exist.final_uat,
              go_live: exist.go_live,
              baso_date: exist.baso_date,
              baso_number: exist.baso_number,
              bast_date: exist.bast_date,
              bast_number: exist.bast_number,
            } as Prisma.InputJsonValue
          },
        })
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
          ProjectProduct: {
            include: {
              product: true,
            },
          },
          ProjectDocs: {
            include: {
              document: true,
            },
          },
          ProjectHistory: true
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
      const docs_relateds = await tx.projectDocs.findMany({
        where: {
          projectId: id,
        },
        include: {
          document: true,
        }
      });

      for (const docs_related of docs_relateds) {
        const filePath = path.join(
          process.cwd(),
          'public',
          'assets',
          'documents',
          docs_related.document.filepath,
        );

        try {
          await fs.unlink(filePath);
        } catch (err) {
          logger.error(err);
        }

        const doc = await tx.documents.delete({
          where: {
            id: docs_related.documentId,
          },
        });

        if (doc.assetId) {
          await tx.asset.delete({
            where: {
              id: doc.assetId,
            },
          });
        }
      }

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
