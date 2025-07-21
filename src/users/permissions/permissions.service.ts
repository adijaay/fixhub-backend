import { BadRequestException, Injectable } from '@nestjs/common';
import { ModulesConstant } from 'src/constants/modules.constant';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { CreatePermissionsRoleDto } from './dto/create-permissions-role.dto';
import { UpdatePermissionsRoleDto } from './dto/update-permissions-role.dto';

@Injectable()
export class PermissionsService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
  ) {}

  async findAllPermissionsRole(data?: any) {
    const where: any = {};

    if (data.search) {
      where.OR = [{ module: { equals: data.search.toLowerCase() } }];
    }
    if (data.roleId) {
      where.roleId = Number(data.roleId);
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 15;

    const skip = (page - 1) * perPage;

    const totalItems = await this.prisma.permission.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.permission.findMany({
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

  async store(data: CreatePermissionsRoleDto, logs?: any) {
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

    const role = await this.prisma.role.findUnique({
      where: { id: Number(data.roleId) },
    });

    if (!role) {
      throw new BadRequestException('Role not found');
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const existingPermission = await tx.permission.findFirst({
        where: {
          roleId: Number(data.roleId),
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

        result = await tx.permission.update({
          where: { id: existingPermission.id },
          data: { actions: mergedActions },
        });
      } else {
        result = await tx.permission.create({
          data: {
            ...data,
            actions: actionsString,
          },
        });
      }

      await tx.jWTToken.deleteMany({
        where: {
          roleId: Number(data.roleId),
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

  async update(data: UpdatePermissionsRoleDto, logs?: any) {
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

    const role = await this.prisma.role.findUnique({
      where: { id: Number(data.roleId) },
    });

    if (!role) {
      throw new BadRequestException('Role not found');
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const existingPermission = await tx.permission.findFirst({
        where: {
          roleId: Number(data.roleId),
          module: data.module,
        },
      });

      if (!existingPermission) {
        throw new BadRequestException('Permission not found, cannot update');
      }

      const updatedPermission = await tx.permission.update({
        where: { id: existingPermission.id },
        data: { actions: actionsString },
      });

      await tx.jWTToken.deleteMany({
        where: {
          roleId: Number(data.roleId),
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
      const permission = await tx.permission.delete({
        where: {
          id: id,
        },
      });

      await tx.jWTToken.deleteMany({
        where: {
          roleId: permission.roleId,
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
    const permission = await this.prisma.permission.findUnique({
      where: { id: id },
    });

    return permission;
  }

  async bulkUpdate(data: any, logs?: any) {
    const roleId = Number(data.roleId);

    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
    });

    if (!role) {
      throw new BadRequestException('Role not found');
    }

    return await this.prisma.$transaction(async (tx) => {
      await tx.permission.deleteMany({ where: { roleId } });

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
            roleId: Number(data.roleId),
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

      await tx.permission.createMany({ data: newPermissions });

      await tx.jWTToken.deleteMany({
        where: {
          roleId: Number(data.roleId),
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
