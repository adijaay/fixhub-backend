import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { ProductsService } from './products.service';
import { Table } from 'src/constants';
import { CreateProjectDProductsDto } from './dto/create.dto';
import { UpdateProjectDProductsDto } from './dto/udpate.dto';

@Controller('projects/products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.projects, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.productsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Project product not found');
      }

      return {
        statusCode: 200,
        message: 'Project product fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching Project product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.projects, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.productsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Project product #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.projectProduct,
        userId: currentUserId,
      };

      const result = await this.productsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Project product #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Project product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @Permission(ModuleConstantKey.projects, 'c')
  async create(@Body() data: CreateProjectDProductsDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.projectProduct,
      userId: currentUserId,
    };

    try {
      const result = await this.productsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Project product created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating Project product');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.projects, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateProjectDProductsDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.productsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Project product #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.projectDetails,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.productsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Project product updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Project product');
    }
  }

}
