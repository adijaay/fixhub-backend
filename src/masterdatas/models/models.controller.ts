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
import { ModelConstant } from 'src/constants/masterdata.constant';
import { handleError } from 'src/utils';
import { ModelsService } from './models.service';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('masterdatas/models')
export class ModelsController {
  constructor(private readonly modelsService: ModelsService) { }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.models, 'c')
  async create(@Body() data: any, @Request() req) {
    const currentUserId = req.user.user_id;

    if (!Object.values(ModelConstant).includes(data.item_model)) {
      throw new NotFoundException(
        `Invalid item_model. It must be one of the following: ${Object.values(
          ModelConstant,
        ).join(', ')}`,
      );
    }

    const log = {
      item_type: data.item_model,
      userId: currentUserId,
    };

    try {
      const result = await this.modelsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Item model created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating item model');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.models, 'r')
  async findAll(@Body() data?: any) {
    try {
      if (data && data.item_model) {
        if (!Object.values(ModelConstant).includes(data.item_model)) {
          throw new NotFoundException(
            `Invalid item_model. It must be one of the following: ${Object.values(
              ModelConstant,
            ).join(', ')}`,
          );
        }
      }

      const result = await this.modelsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Item models retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item models');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.models, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.modelsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item model #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item model fetched successfully',
        data: exist,
      };
    } catch (error) {
      handleError(error, 'Error fetching item model');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.models, 'u')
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

      const exist = await this.modelsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item model #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: exist.item_model,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.modelsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Item model updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating item model');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.models, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.modelsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item model #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: exist.item_model,
        userId: currentUserId,
      };

      const result = await this.modelsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Item model #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting item model');
    }
  }
}
