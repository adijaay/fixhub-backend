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
import { ItemManufacturerConstant } from 'src/constants/masterdata.constant';
import { handleError } from 'src/utils';
import { CreateMDManufacturerDto } from './dto/create.dto';
import { ManufacturerService } from './manufacturer.service';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('masterdatas/manufacturers')
export class ManufacturerController {
  constructor(private readonly manufacturerService: ManufacturerService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.manufacturer, 'r')
  async findAll(@Body() data?: any) {
    try {
      if (data && data.item_manufacturer) {
        if (
          !Object.values(ItemManufacturerConstant).includes(
            data.item_manufacturer,
          )
        ) {
          throw new NotFoundException(
            `Invalid item_manufacturer. It must be one of the following: ${Object.values(
              ItemManufacturerConstant,
            ).join(', ')}`,
          );
        }
      }

      const result = await this.manufacturerService.findAll(data);

      return {
        statusCode: 200,
        message: 'Item manufacturers retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item manufacturers');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.manufacturer, 'c')
  async create(@Body() data: CreateMDManufacturerDto, @Request() req) {
    const currentUserId = req.user.user_id;
    if (
      !Object.values(ItemManufacturerConstant).includes(data.item_manufacturer)
    ) {
      throw new NotFoundException(
        `Invalid item_manufacturer. It must be one of the following: ${Object.values(
          ItemManufacturerConstant,
        ).join(', ')}`,
      );
    }

    const log = {
      item_type: data.item_manufacturer,
      userId: currentUserId,
    };

    try {
      const result = await this.manufacturerService.create(data, log);

      return {
        statusCode: 201,
        message: 'Manufacturer created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating item manufacturer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.manufacturer, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.manufacturerService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item manufacturer #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: exist.item_manufacturer,
        userId: currentUserId,
      };

      const result = await this.manufacturerService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Item manufacturer #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting item manufacturer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.manufacturer, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.manufacturerService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item manufacturer #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item manufacturer fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item manufacturer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.manufacturer, 'u')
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

      const exist = await this.manufacturerService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item category #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: exist.item_manufacturer,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.manufacturerService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Item category updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating item manufacturer');
    }
  }
}
