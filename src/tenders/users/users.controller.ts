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
import { UsersService } from './users.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { handleError } from 'src/utils';
import { TenderUsersDTO } from './dto/tenderusers.dto';
import { Table } from 'src/constants';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('tenders/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.tender, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.usersService.findAll(data);

      return {
        statusCode: 200,
        message: 'Tender users retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting tender users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.tender, 'c')
  async create(@Body() data: TenderUsersDTO, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.tender,
        userId: currentUserId,
      };

      const result = await this.usersService.create(data, null, log);

      return {
        statusCode: 201,
        message: 'Tender user created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating tender user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store-many')
  @Permission(ModuleConstantKey.tender, 'c')
  async createMany(@Body() data: TenderUsersDTO[], @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.tender,
        userId: currentUserId,
      };

      const results = await this.usersService.createMany(data, log);

      return {
        statusCode: 201,
        message: 'Tender users created successfully',
        data: results,
      };
    } catch (error) {
      return handleError(error, 'Error creating tender users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('update-many')
  @Permission(ModuleConstantKey.tender, 'u')
  async updateMany(
    @Query('id') id: number,
    @Body() data: TenderUsersDTO[],
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.tender,
        userId: currentUserId,
      };

      const results = await this.usersService.smartUpdateProjectUsers(id, data, log);

      return {
        statusCode: 200,
        message: 'Tender users updated successfully',
        data: results,
      };
    } catch (error) {
      return handleError(error, 'Error updating tender users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.tender, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.usersService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Tender User #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Tender user fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching tender user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.tender, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: TenderUsersDTO,
    @Request() req,
  ) {
    try {
      id = Number(id);

      const currentUserId = req.user.user_id;

      const exist = await this.usersService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Tender User #' + id + ' not found');
      }

      const log = {
        item_id: id,
        old_value: exist,
        item_type: Table.tender,
        userId: currentUserId,
      };

      const result = await this.usersService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Tender user updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating tender user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.tender, 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.usersService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Tender User #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.tender,
        userId: currentUserId,
      };

      const result = await this.usersService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Tender user deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting tender user');
    }
  }
}
