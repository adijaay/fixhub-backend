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
import { Table } from 'src/constants';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { SuppliersService } from './suppliers.service';

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Post()
  @Permission(ModuleConstantKey.suppliers, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.suppliersService.findAll(data);
      return {
        statusCode: 200,
        message: 'Suppliers retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Suppliers');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.suppliers, 'c')
  @Post('store')
  async create(@Body() data: CreateSupplierDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.supplier,
        userId: currentUserId,
      };

      const result = await this.suppliersService.create(data, log);
      return {
        statusCode: 201,
        message: 'Supplier created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating item Supplier');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.suppliers, 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.suppliersService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Supplier #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.supplier,
        userId: currentUserId,
      };

      const result = await this.suppliersService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Supplier deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting Supplier');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.suppliers, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);
      const exist = await this.suppliersService.findOne(id);

      if (!exist) throw new NotFoundException('Supplier #' + id + ' not found');

      return {
        statusCode: 200,
        message: 'Supplier fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching Supplier');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.suppliers, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateSupplierDto,
    @Request() req,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.supplier,
        userId: currentUserId,
      };

      const result = await this.suppliersService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'supplier updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating supplier');
    }
  }
}
