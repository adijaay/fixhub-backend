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
import { PermissionsUsersService } from './permissions-users.service';
import { handleError } from 'src/utils';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { CreatePermissionsUserDto } from './dto/create-permissions-user.dto';
import { UpdatePermissionsUserDto } from './dto/update-permissions-user.dto';

@Controller('users/permissions-users')
export class PermissionsUsersController {
  constructor(
    private readonly permissionsUsersService: PermissionsUsersService,
  ) {}

  @Post()
  @HttpCode(200)
  async findAllPermissionsUsers(@Body() data?: any) {
    try {
      const users =
        await this.permissionsUsersService.findAllPermissionsUsers(data);
      return {
        statusCode: 200,
        message: 'Permissions Users fetched successfully',
        data: users,
      };
    } catch (error) {
      handleError(error, 'Error getting permissions');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.permission_user, 'c')
  @HttpCode(200)
  async store(@Body() data: CreatePermissionsUserDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: 'permissions_user',
        userId: currentUserId,
      };

      const result = await this.permissionsUsersService.store(data, log);

      return {
        statusCode: 200,
        message: 'Permissions user created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating permissions user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.permission_user, 'u')
  @HttpCode(200)
  async update(@Body() data: UpdatePermissionsUserDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: 'permissions_user',
        userId: currentUserId,
      };

      const result = await this.permissionsUsersService.update(data, log);
      return {
        statusCode: 200,
        message: 'Permissions user updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating permissions user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.permission, 'd')
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.permissionsUsersService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Permission user #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: 'permissions_user',
        userId: currentUserId,
      };

      const result = await this.permissionsUsersService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Permission  user#' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching permission user');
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
        item_type: 'permissions_user',
        userId: currentUserId,
      };

      const result = await this.permissionsUsersService.bulkUpdate(data, log);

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
