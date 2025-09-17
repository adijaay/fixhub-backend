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
import { ItemTypeConstant } from 'src/constants/masterdata.constant';
import { handleError } from 'src/utils';
import { CreateItemTypeDto } from './dto/create.dto';
import { ItemTypesService } from './item-types.service';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('masterdatas/item-types')
export class ItemTypesController {
  constructor(private readonly itemTypesService: ItemTypesService) { }

  @Get()
  index() {
    return this.itemTypesService.index();
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.types, 'c')
  async create(@Body() data: CreateItemTypeDto, @Request() req) {
    const currentUserId = req.user.user_id;

    if (!Object.values(ItemTypeConstant).includes(data.item_type)) {
      throw new NotFoundException(
        `Invalid item_type. It must be one of the following: ${Object.values(
          ItemTypeConstant,
        ).join(', ')}`,
      );
    }

    if (data.parent_id) {
      const parent = await this.itemTypesService.findOne(
        Number(data.parent_id),
      );
      if (!parent) {
        throw new NotFoundException('Parent #' + data.parent_id + ' not found');
      }
    }

    const log = {
      item_type: data.item_type,
      userId: currentUserId,
    };

    try {
      const result = await this.itemTypesService.create(data, log);

      return {
        statusCode: 201,
        message: 'Item type created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item type');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.types, 'r')
  async findAll(@Body() data?: any) {
    try {
      if (data && data.item_type) {
        if (!Object.values(ItemTypeConstant).includes(data.item_type)) {
          throw new NotFoundException(
            `Invalid item_type. It must be one of the following: ${Object.values(
              ItemTypeConstant,
            ).join(', ')}`,
          );
        }
      }

      const result = await this.itemTypesService.findAll(data);

      return {
        statusCode: 200,
        message: 'Item types retrieved successfully',
        result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item type');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.types, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.itemTypesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item type #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: exist.item_type,
        userId: currentUserId,
      };

      const result = await this.itemTypesService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Item type #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item type');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.types, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.itemTypesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item type #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item type fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item type');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.types, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateItemTypeDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.itemTypesService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item type #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: exist.item_type,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.itemTypesService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Item type updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item type');
    }
  }
}
