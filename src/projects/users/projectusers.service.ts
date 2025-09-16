import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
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
      where.userId = Number(data.userId);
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

    const include: any = {};
    if (data.projectInclude === true || data.projectInclude === 'true') {
      include.project = true;
    }

    const items = await this.prisma.projectUser.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: order,
      },
      include: Object.keys(include).length > 0 ? include : undefined,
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

    // const roleProject = await prisma.roleProject.findUnique({
    //     where: {
    //         id: data.roleProjectId,
    //     },
    // })

    // if (!roleProject) {
    //     throw new NotFoundException('Role Project not found');
    // }

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.projectUser.create({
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
    const result = await prisma.projectUser.update({
      where: {
        id,
      },
      data,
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
        // validasi project
        const project = await tx.project.findUnique({ where: { id: entry.projectId } });
        if (!project) throw new NotFoundException('Project not found');

        // validasi user
        const user = await tx.user.findUnique({ where: { id: entry.userId } });
        if (!user) throw new NotFoundException('User not found');

        // validasi role sebaiknya sudah dilakukan dengan class-validator sebelum masuk service

        // buat record projectUser
        const result = await tx.projectUser.create({ data: entry });

        // log jika ada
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

  async calculateWeightPerson(data: DataPerson) {
    const { projectId, role } = data;

    let weight = 0;

    const project = await this.prisma.project.findUnique({
      where: { id: Number(projectId) },
      select: {
        id: true,
        type_output: true,
        phase: true,
      }
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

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

    // Handle phase-dependent roles using the actual enum values
    const phaseBasedRoles = {
      'Business Analyst': {
        [PhaseProject.SOLUTIONDESIGNEA]: 5.00,  // Solution Design (Presales) EA
        [PhaseProject.SOLUTIONDESIGNGA]: 5.00,  // Solution Design (Presales) GA 
        [PhaseProject.PoC]: 1.00,               // PoC
        [PhaseProject.DELIVERY]: 4.00,          
      },
      'Solution Analyst': {
        [PhaseProject.SOLUTIONDESIGNEA]: 5.00,
        [PhaseProject.SOLUTIONDESIGNGA]: 5.00,
        [PhaseProject.PoC]: 1.00,
        [PhaseProject.DELIVERY]: 4.00,
      }
    };

    // Check if it's a Project Manager role with specific project type
    if (role === 'Project Manager') {
      if (project.type_output === 'COTS') {
        weight = roleWeights['Project Manager (khusus COTS)'] || 2.00;
      } else if (project.type_output === 'SmartCard') {
        weight = roleWeights['Project Manager (khusus SmartCard)'] || 4.00;
      } else {
        weight = 5.00; // Default Project Manager weight
      }
    }
    else if (role === 'Co-Project Manager') {
      if (project.type_output === 'COTS') {
        weight = roleWeights['Co-Project Manager (khusus COTS)'] || 1.00;
      } else if (project.type_output === 'SmartCard') {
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
    // For other fixed roles
    else {
      weight = roleWeights[role] || 0;
    }

    return weight;
  }

}
