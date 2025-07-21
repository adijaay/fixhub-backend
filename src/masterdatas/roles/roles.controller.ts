import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';
import { CreateRolesDto } from './dto/create-roles.dto';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('masterdatas/roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.roles, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.rolesService.findAll(data);

      return {
        statusCode: 200,
        message: 'Roles retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching roles');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.roles, 'c')
  @HttpCode(201)
  async create(@Body() data: CreateRolesDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: 'role',
      userId: currentUserId,
    };

    try {
      const result = await this.rolesService.create(data, log);

      return {
        statusCode: 201,
        message: 'Role created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating role');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.roles, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.rolesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Role #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: 'role',
        userId: currentUserId,
      };

      const result = await this.rolesService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Role #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Role');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.roles, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: any,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.rolesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Role #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: 'role',
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.rolesService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Role updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Role');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.roles, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.rolesService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Role not found');
      }

      return {
        statusCode: 200,
        message: 'Role fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching incident');
    }
  }
}
