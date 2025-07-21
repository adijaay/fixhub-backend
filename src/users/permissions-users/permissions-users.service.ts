import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { CreatePermissionsUserDto } from './dto/create-permissions-user.dto';
import { ModulesConstant } from 'src/constants/modules.constant';
import { UpdatePermissionsUserDto } from './dto/update-permissions-user.dto';

@Injectable()
export class PermissionsUsersService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
  ) {}

  async findAllPermissionsUsers(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [{ module: { equals: data.search.toLowerCase() } }];
    }

    if (data.userId) {
      where.userId = Number(data.userId);
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 15;

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.permissionsPerUser.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.permissionsPerUser.findMany({
      where,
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

  async store(data: CreatePermissionsUserDto, logs?: any) {
    const validActions = ['c', 'r', 'u', 'd', 'x'];

    const actionsArray = data.actions.split(',').map((action) => action.trim());

    if (!actionsArray.every((action) => validActions.includes(action))) {
      throw new BadRequestException(
        `Invalid actions. Allowed actions are: ${validActions.join(', ')}`,
      );
    }

    const actionsString = actionsArray.join(',');

    if (!Object.values(ModulesConstant).includes(data.module)) {
      throw new BadRequestException(
        `Invalid module. It must be one of the following: ${Object.values(
          ModulesConstant,
        ).join(', ')}`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: Number(data.userId) },
    });

    if (!user) throw new BadRequestException('User not found');

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const existingPermission = await tx.permissionsPerUser.findFirst({
        where: {
          userId: Number(data.userId),
          module: data.module,
        },
      });

      let result;
      if (existingPermission) {
        const mergedActions = [
          ...new Set([
            ...existingPermission.actions.split(','),
            ...actionsArray,
          ]),
        ].join(',');

        result = await tx.permissionsPerUser.update({
          where: { id: existingPermission.id },
          data: { actions: mergedActions },
        });
      } else {
        result = await tx.permissionsPerUser.create({
          data: {
            ...data,
            actions: actionsString,
          },
        });
      }

      await tx.jWTToken.deleteMany({
        where: {
          userId: Number(data.userId),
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

  async update(data: UpdatePermissionsUserDto, logs?: any) {
    const validActions = ['c', 'r', 'u', 'd', 'x'];

    const actionsArray = data.actions.split(',').map((action) => action.trim());

    if (!actionsArray.every((action) => validActions.includes(action))) {
      throw new BadRequestException(
        `Invalid actions. Allowed actions are: ${validActions.join(', ')}`,
      );
    }

    const actionsString = actionsArray.join(',');

    if (!Object.values(ModulesConstant).includes(data.module)) {
      throw new BadRequestException(
        `Invalid module. It must be one of the following: ${Object.values(
          ModulesConstant,
        ).join(', ')}`,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: Number(data.userId) },
    });

    if (!user) {
      throw new BadRequestException('user not found');
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const existingPermission = await tx.permissionsPerUser.findFirst({
        where: {
          userId: Number(data.userId),
          module: data.module,
        },
      });

      if (!existingPermission) {
        throw new BadRequestException('Permission not found, cannot update');
      }

      const updatedPermission = await tx.permissionsPerUser.update({
        where: { id: existingPermission.id },
        data: { actions: actionsString },
      });

      await tx.jWTToken.deleteMany({
        where: {
          userId: Number(data.userId),
        },
      });

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          updatedPermission,
          logs.userId,
          tx,
        );
      }

      return updatedPermission;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const permission = await tx.permissionsPerUser.delete({
        where: {
          id: id,
        },
      });

      await tx.jWTToken.deleteMany({
        where: {
          userId: permission.userId,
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

      return permission;
    });

    return transaction;
  }

  async findOne(id: number) {
    const permission = await this.prisma.permissionsPerUser.findUnique({
      where: { id: id },
    });

    return permission;
  }

  async bulkUpdate(data: any, logs?: any) {
    const userId = Number(data.userId);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('user not found');
    }

    return await this.prisma.$transaction(async (tx) => {
      await tx.permissionsPerUser.deleteMany({
        where: { userId },
      });

      const isAllPermissionsEmpty = data.permissions.every((permission) =>
        Object.values(permission).every(
          (value) =>
            typeof value === 'string' && (!value || value.trim() === ''),
        ),
      );

      if (
        !data.permissions ||
        !Array.isArray(data.permissions) ||
        data.permissions.length === 0 ||
        isAllPermissionsEmpty
      ) {
        await tx.jWTToken.deleteMany({
          where: {
            userId,
          },
        });

        if (logs) {
          await this.logService.createLog(logs.item_type, [], logs.userId, tx);
        }

        return [];
      }

      const newPermissions = [];

      if (!Array.isArray(data.permissions)) {
        throw new BadRequestException(
          'Permissions harus berbentuk array JSON.',
        );
      }

      for (const permission of data.permissions) {
        for (const [module, actions] of Object.entries(permission)) {
          if (
            !actions ||
            typeof actions !== 'string' ||
            actions.trim() === ''
          ) {
            // console.log(
            //   `⚠️ Module "${module}" tidak memiliki actions, dilewati.`,
            // );
            continue;
          }

          // console.log('✅ Processing module:', module);
          // console.log('✅ Actions before split:', actions);

          const actionsArray = actions
            .split(',')
            .map((action) => action.trim());

          // console.log('✅ Actions after split:', actionsArray);

          newPermissions.push({
            userId: Number(data.userId),
            module: module,
            actions: actionsArray.join(','),
          });
        }
      }

      if (newPermissions.length === 0) {
        throw new BadRequestException(
          'Tidak ada permissions valid untuk disimpan.',
        );
      }

      await tx.permissionsPerUser.createMany({ data: newPermissions });

      await tx.jWTToken.deleteMany({
        where: {
          userId: Number(data.userId),
        },
      });

      if (logs) {
        await this.logService.createLog(
          logs.item_type,
          newPermissions,
          logs.userId,
          tx,
        );
      }

      return newPermissions;
    });
  }
}
