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
import { CategoriesConstant } from 'src/constants/masterdata.constant';
import { handleError } from 'src/utils';
import { CategoriesService } from './categories.service';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('masterdatas/categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) { }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.categories, 'c')
  async create(@Body() data: any, @Request() req) {
    const currentUserId = req.user.user_id;
    if (!Object.values(CategoriesConstant).includes(data.item_category)) {
      throw new NotFoundException(
        `Invalid item_category. It must be one of the following: ${Object.values(
          CategoriesConstant,
        ).join(', ')}`,
      );
    }

    const log = {
      item_type: data.item_category,
      userId: currentUserId,
    };

    try {
      const result = await this.categoriesService.create(data, log);

      return {
        statusCode: 201,
        message: 'Category created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating item category');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.categories, 'r')
  async findAll(@Body() data?: any) {
    try {
      if (data && data.item_category) {
        if (!Object.values(CategoriesConstant).includes(data.item_category)) {
          throw new NotFoundException(
            `Invalid item_category. It must be one of the following: ${Object.values(
              CategoriesConstant,
            ).join(', ')}`,
          );
        }
      }

      const result = await this.categoriesService.findAll(data);

      return {
        statusCode: 200,
        message: 'Categories retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item category');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.categories, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.categoriesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item category #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: exist.item_category,
        userId: currentUserId,
      };

      const result = await this.categoriesService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Item category #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item category');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.categories, 'r')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    try {
      const exist = await this.categoriesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item category #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item category fetched successfully',
        data: exist,
      };
    } catch (error) {
      handleError(error, 'Error fetching item category');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.categories, 'u')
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

      const exist = await this.categoriesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item category #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: exist.item_category,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.categoriesService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Item category updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating item category');
    }
  }
}
