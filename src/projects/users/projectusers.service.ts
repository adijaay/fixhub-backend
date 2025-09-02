import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { ProjectUsersDTO } from './dto/projectusers.dto';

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

}
