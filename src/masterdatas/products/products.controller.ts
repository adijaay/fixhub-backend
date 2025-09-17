import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { ProductsService } from './products.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { CreateProductDto } from './dto/create-product.dto';
import { Table } from 'src/constants';

@Controller('masterdatas/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.products, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.productsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Product retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @Permission(ModuleConstantKey.products, 'c')
  async create(@Body() data: CreateProductDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.products,
      userId: currentUserId,
    };

    try {
      const result = await this.productsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Product created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating Product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.products, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.productsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Product not found');
      }

      return {
        statusCode: 200,
        message: 'Product fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching Product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.products, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.productsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Product #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.products,
        userId: currentUserId,
      };

      const result = await this.productsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Product #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.products, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateProductDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.productsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Products #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.products,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.productsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Products updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Products');
    }
  }
}
