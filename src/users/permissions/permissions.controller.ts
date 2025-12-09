import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  NotFoundException,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';
import { CreatePermissionsRoleDto } from './dto/create-permissions-role.dto';
import { PermissionsService } from './permissions.service';
import { UpdatePermissionsRoleDto } from './dto/update-permissions-role.dto';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('users/permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Post()
  @HttpCode(200)
  async findAllPermissionsRole(@Body() data?: any) {
    try {
      const users = await this.permissionsService.findAllPermissionsRole(data);
      return {
        statusCode: 200,
        message: 'Permissions fetched successfully',
        data: users,
      };
    } catch (error) {
      handleError(error, 'Error getting permissions');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.permission, 'c')
  @HttpCode(200)
  async store(@Body() data: CreatePermissionsRoleDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;
      const log = {
        item_type: 'permissions',
        userId: currentUserId,
      };

      const result = await this.permissionsService.store(data, log);

      return {
        statusCode: 200,
        message: 'Permissions created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating permissions');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.permission, 'u')
  @HttpCode(200)
  async update(@Body() data: UpdatePermissionsRoleDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: 'permissions',
        userId: currentUserId,
      };

      const result = await this.permissionsService.update(data, log);
      return {
        statusCode: 200,
        message: 'Permissions updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating permissions');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.permission, 'd')
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.permissionsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Permission #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: 'permissions',
        userId: currentUserId,
      };

      const result = await this.permissionsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Permission #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching permission');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.permission, 'u')
  @Put('bulk')
  async bulkUpdate(@Body() data, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      if (typeof data.permissions === 'string') {
        data.permissions = data.permissions.trim().replace(/\u00A0/g, '');
        data.permissions = JSON.parse(data.permissions);
      }

      if (!Array.isArray(data.permissions)) {
        throw new BadRequestException('Permissions harus berbentuk array JSON.');
      }

      const log = {
        item_type: 'permissions',
        userId: currentUserId,
      };

      const result = await this.permissionsService.bulkUpdate(data, log);

      return {
        statusCode: 200,
        message: 'Permissions updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating permissions');
    }
  }
}
