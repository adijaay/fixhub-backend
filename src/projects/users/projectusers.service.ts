import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { logger, LogService } from 'src/utils';
import { ProjectUsersDTO } from './dto/projectusers.dto';
import { PhaseProject } from '../dto/project.dto';

type DataPerson = {
  projectId: number;
  userId: number;
  role: string;
}

@Injectable()
export class UsersProjectService {
  constructor(
    private logService: LogService,
    private prisma: PrismaService,
  ) { }

  async findAll(data?: any) {
    const where: any = {};

    if (data.projectId) {
      where.projectId = Number(data.projectId);
    }

    if (data.userId) {
      const parsedUserId = Number(data.userId);
      if (!isNaN(parsedUserId) && Number.isInteger(parsedUserId)) {
        where.userId = parsedUserId;
      }
    }

    if (data.role) {
      where.role = Number(data.role);
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const sortBy = data.sortBy || 'role';
    const order = data.order === 'asc' ? 'asc' : 'desc';

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.projectUser.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const hasProjectInclude = data.projectInclude === true || data.projectInclude === 'true';

    const select: any = {
      id: true,
      userId: true,
      role: true,
    };

    if (hasProjectInclude) {
      select.project = {
        select: {
          name: true,
          end_date: true,
        },
      };
    }

    const items = await this.prisma.projectUser.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      select,
    });

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: items,
    };
  }

  async create(data: ProjectUsersDTO, logs?: any) {
    const prisma = this.prisma;

    const project = await prisma.project.findUnique({
      where: {
        id: data.projectId,
      },
    })

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const user = await prisma.user.findUnique({
      where: {
        id: data.userId,
      },
    })

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const transaction = await prisma.$transaction(async (tx) => {
      const calcWeight = await this.calculateWeightPerson({
        projectId: data.projectId,
        userId: data.userId,
        role: data.role,
      });

      data.weight = calcWeight;

      const result = await tx.projectUser.create({
        data,
      });

      const availUser = await this.calculateTotalLoadUserPersentase(data.userId);

      await tx.user.update({
        where: { id: data.userId },
        data: { availability: availUser },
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
    const prisma = this.prisma;
    const result = await prisma.projectUser.findUnique({
      where: {
        id,
      },
    });

    if (!result) {
      throw new NotFoundException('Project User not found');
    }
    return result;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;
    const result = await prisma.projectUser.delete({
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
        prisma,
      );
    }
    return result;
  }

  async update(id: number, data: ProjectUsersDTO, logs?: any) {
    const prisma = this.prisma;
    const exist = await prisma.projectUser.findUnique({
      where: {
        id,
      },
    });
    if (!exist) {
      throw new NotFoundException('Project User not found');
    }

    const calcWeight = await this.calculateWeightPerson({
      projectId: data.projectId ? data.projectId : exist.projectId,
      userId: data.userId ? data.userId : exist.userId,
      role: data.role ? data.role : exist.role,
    });

    data.weight = calcWeight;

    const result = await prisma.projectUser.update({
      where: {
        id,
      },
      data,
    });

    const availUser = await this.calculateTotalLoadUserPersentase(result.userId);

    await prisma.user.update({
      where: { id: result.userId },
      data: { availability: availUser },
    });

    if (logs) {
      await this.logService.updateLog(
        id,
        logs.item_type,
        logs.old_value,
        result,
        logs.userId,
        prisma,
      );
    }
    return result;
  }

  async createMany(data: ProjectUsersDTO[], logs?: any) {
    const prisma = this.prisma;
    const results = [];

    await prisma.$transaction(async (tx) => {
      for (const entry of data) {
        // Validasi project
        const project = await tx.project.findUnique({
          where: { id: entry.projectId }
        });
        if (!project) {
          throw new NotFoundException(`Project with ID ${entry.projectId} not found`);
        }

        // Validasi user
        const user = await tx.user.findUnique({
          where: { id: entry.userId }
        });
        if (!user) {
          throw new NotFoundException(`User with ID ${entry.userId} not found`);
        }

        const calcWeight = await this.calculateWeightPerson({
          projectId: entry.projectId,
          userId: entry.userId,
          role: entry.role,
        });

        entry.weight = calcWeight;

        // Buat record projectUser
        const result = await tx.projectUser.create({ data: entry });

        // Update availability user
        const availUser = await this.calculateTotalLoadUserPersentase(entry.userId);
        await tx.user.update({
          where: { id: entry.userId },
          data: { availability: availUser },
        });

        // Log jika ada (untuk setiap entry)
        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        results.push(result);
      }
    });

    return results;
  }

  async smartUpdateProjectUsers(projectId: number, newUserAssignments: ProjectUsersDTO[], logs?: any) {
    const prisma = this.prisma;
    const results = [];

    await prisma.$transaction(async (tx) => {
      // 1. Get existing assignments
      const existingAssignments = await tx.projectUser.findMany({
        where: { projectId }
      });

      const newUserIds = newUserAssignments.map(a => a.userId);
      const existingUserIds = existingAssignments.map(a => a.userId);

      // 2. DELETE assignments yang tidak ada di input baru
      const usersToRemove = existingUserIds.filter(id => !newUserIds.includes(id));
      if (usersToRemove.length > 0) {
        await tx.projectUser.deleteMany({
          where: {
            projectId,
            userId: { in: usersToRemove }
          }
        });

        // Update availability untuk users yang di-remove (dengan tx context)
        for (const userId of usersToRemove) {
          const availUser = await this.calculateTotalLoadUserPersentase(userId, tx);
          await tx.user.update({
            where: { id: userId },
            data: { availability: availUser }
          });
        }
      }

      // 3. UPSERT untuk semua assignments di input
      for (const entry of newUserAssignments) {
        const user = await tx.user.findUnique({
          where: { id: entry.userId }
        });

        if (!user) {
          throw new NotFoundException(`User with ID ${entry.userId} not found`);
        }

        // Calculate weight
        const calcWeight = await this.calculateWeightPerson({
          projectId: entry.projectId,
          userId: entry.userId,
          role: entry.role,
        });

        // console.log('calcWeight: ', calcWeight);
        entry.weight = calcWeight;

        // UPSERT: Create new atau update existing
        const result = await tx.projectUser.upsert({
          where: {
            projectId_userId: {
              projectId: entry.projectId,
              userId: entry.userId
            }
          },
          create: entry,
          update: {
            role: entry.role,
            weight: entry.weight,
            updatedAt: new Date()
          }
        });

        const availUser = await this.calculateTotalLoadUserPersentase(entry.userId, tx);
        await tx.user.update({
          where: { id: entry.userId },
          data: { availability: availUser },
        });

        if (logs) {
          await this.logService.createLog(logs.item_type, result, logs.userId, tx);
        }

        results.push(result);
      }
    });

    return results;
  }

  async calculateTotalLoadUser(userId: number, tx?: any) {
    const prismaClient = tx || this.prisma;

    const projectUsers = await prismaClient.projectUser.findMany({
      where: {
        userId,
        project: {
          project_status: 'on_going'
        }
      },
      select: {
        weight: true,
      },
    });

    return projectUsers.reduce((total, user) => total + user.weight, 0);
  }

  async calculateTotalLoadUserPersentase(userId: number, tx?: any) {
    const totalLoad = await this.calculateTotalLoadUser(userId, tx);
    return (totalLoad / 20) * 100;
  }


  async calculateWeightPerson(data: DataPerson) {
    const { projectId, role } = data;

    let weight = 0;

    const project = await this.prisma.project.findUnique({
      where: { id: Number(projectId) },
      select: {
        id: true,
        type_output: true,
        phase: true,
        load: true,
      },
    });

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

    if (!project) {
      throw new NotFoundException('Project not found');
    }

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
        [PhaseProject.SOLUTIONDESIGNEA]: 5.00,  // Solution Design (Presales) EA
        [PhaseProject.SOLUTIONDESIGNGA]: 5.00,  // Solution Design (Presales) GA 
        [PhaseProject.PoC]: 1.00,               
        [PhaseProject.DELIVERY]: 4.00,
        [PhaseProject.SSD]: 4.00,               // Solution Service Delivery
        [PhaseProject.OAM]: 2.00,               // Operational Maintenance
        [PhaseProject.STG]: 5.00,               // Development from Scratch
      },
      'Solution Analyst': {
        [PhaseProject.SOLUTIONDESIGNEA]: 5.00,
        [PhaseProject.SOLUTIONDESIGNGA]: 5.00,
        [PhaseProject.PoC]: 1.00,
        [PhaseProject.DELIVERY]: 4.00,
        [PhaseProject.SSD]: 4.00,               // Solution Service Delivery
        [PhaseProject.OAM]: 2.00,               // Operational Maintenance
        [PhaseProject.STG]: 5.00,               // Development from Scratch
      }
    };

    // Check if it's a Project Manager role with specific project type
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
    // Check if it's a phase-dependent role
    else if (phaseBasedRoles[role]) {
      const phaseWeights = phaseBasedRoles[role];
      weight = phaseWeights[project.phase] || 0;
    }
    else {
      weight = roleWeights[role] || 0;
    }

    return weight * projectLoad;
  }

  async updateUserAvailability() {
    logger.info('Starting bulk user availability update...');

    try {
      const startTime = Date.now();

      // Get all users yang perlu di-update
      const users = await this.prisma.user.findMany({
        where: {
          isManualAvail: false,
        },
        select: {
          id: true,
          name: true,
          availability: true,
        },
      });

      logger.info(`Found ${users.length} users to process for availability update`);

      let updatedCount = 0;
      let skippedCount = 0;

      const batchSize = 50;
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        const results = await this.processAvailabilityBatch(batch);
        updatedCount += results.updated;
        skippedCount += results.skipped;

        logger.info(`Processed batch ${Math.ceil((i + 1) / batchSize)} of ${Math.ceil(users.length / batchSize)}`);
      }

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;

      logger.info(
        `User availability update completed. Updated: ${updatedCount}, Skipped: ${skippedCount}, Duration: ${duration}s`
      );

    } catch (error) {
      logger.error({
        message: 'Error during bulk user availability update',
        error: error.message,
      });
    }
  }

  private async processAvailabilityBatch(users: Array<{ id: number; name: string; availability: number }>) {
    let updated = 0;
    let skipped = 0;

    const updatePromises = users.map(async (user) => {
      try {
        // Recalculate weight for all project assignments of this user
        const projectUsers = await this.prisma.projectUser.findMany({
          where: { userId: user.id },
          select: {
            id: true,
            projectId: true,
            userId: true,
            role: true,
          },
        });

        // Update weight for each project assignment
        for (const projectUser of projectUsers) {
          const calcWeight = await this.calculateWeightPerson({
            projectId: projectUser.projectId,
            userId: projectUser.userId,
            role: projectUser.role,
          });

          await this.prisma.projectUser.update({
            where: { id: projectUser.id },
            data: { weight: calcWeight },
          });
        }

        const newAvailability = await this.calculateTotalLoadUserPersentase(user.id);
        const currentAvailability = user.availability ?? 0;
        // console.log(`User ID ${user.id}: current availability=${currentAvailability}, new availability=${newAvailability}`);

        if (newAvailability !== currentAvailability) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: { availability: newAvailability },
          });

          logger.info(
            `Updated user availability: ${user.name} (ID: ${user.id}) - Availability: ${currentAvailability} -> ${newAvailability}`
          );
          updated++;
        } else {
          skipped++;
        }
      } catch (error) {
        logger.error({
          message: `Error updating availability for user ${user.id}`,
          error: error.message,
        });
      }
    });

    await Promise.all(updatePromises);
    return { updated, skipped };
  }
}
