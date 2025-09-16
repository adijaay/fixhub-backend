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
import { ItemStatusConstant } from 'src/constants/masterdata.constant';
import { handleError } from 'src/utils';
import { StatusItemsService } from './status-items.service';
import { CreateStatusItemDto } from './dto/create-status-item.dto';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { Permission } from 'src/utils/permissions';

@Controller('masterdatas/status-items')
export class StatusItemsController {
  constructor(private readonly statusItemsService: StatusItemsService) { }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.status, 'c')
  async create(@Body() data: CreateStatusItemDto, @Request() req) {
    const currentUserId = req.user.user_id;
    if (!Object.values(ItemStatusConstant).includes(data.item_status)) {
      throw new NotFoundException(
        `Invalid item_status. It must be one of the following: ${Object.values(
          ItemStatusConstant,
        ).join(', ')}`,
      );
    }

    if (data.parent_id) {
      const parent = await this.statusItemsService.findOne(
        Number(data.parent_id),
      );
      if (!parent) {
        throw new NotFoundException('Parent #' + data.parent_id + ' not found');
      }
    }

    const log = {
      item_type: data.item_status,
      userId: currentUserId,
    };

    try {
      const result = await this.statusItemsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Item status created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item status');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.status, 'r')
  async findAll(@Body() data?: any) {
    try {
      if (data && data.item_status) {
        if (!Object.values(ItemStatusConstant).includes(data.item_status)) {
          throw new NotFoundException(
            `Invalid item_status. It must be one of the following: ${Object.values(
              ItemStatusConstant,
            ).join(', ')}`,
          );
        }
      }

      const result = await this.statusItemsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Item statuses retrieved successfully',
        result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item statuses');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.status, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.statusItemsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item status #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: exist.item_status,
        userId: currentUserId,
      };

      const result = await this.statusItemsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Item status #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item status');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.status, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.statusItemsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item status #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item status fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item status');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.status, 'u')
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

      const exist = await this.statusItemsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item status #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: exist.item_status,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.statusItemsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Item status updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item status');
    }
  }
}
