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
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { CreateOwnerDto } from './dto/create-owner.dto';
import { OwnerService } from './owner.service';

@Controller('masterdatas/owners')
export class OwnerController {
  constructor(private readonly ownerService: OwnerService) {}

  @HttpCode(200)
  @Post()
  async findAll(@Body() data?: any) {
    try {
      const result = await this.ownerService.findAll(data);

      return {
        statusCode: 200,
        message: 'Owner retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching owner');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.owner, 'c')
  @HttpCode(201)
  async create(@Body() data: CreateOwnerDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: 'owner',
      userId: currentUserId,
    };

    try {
      const result = await this.ownerService.create(data, log);

      return {
        statusCode: 201,
        message: 'Owner created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating owner');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.owner, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.ownerService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Owner #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: 'owner',
        userId: currentUserId,
      };

      const result = await this.ownerService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Owner #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Owner');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.owner, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateOwnerDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.ownerService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Owner #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: 'owner',
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.ownerService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Owner updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Owner');
    }
  }

  @Get('public/departments')
  async getPublicDepartments() {
    try {
      const result = await this.ownerService.findAllActive();
      return {
        statusCode: 200,
        message: 'Departments retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching departments');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.owner, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.ownerService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Owner not found');
      }

      return {
        statusCode: 200,
        message: 'Owner fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching owner');
    }
  }
}
