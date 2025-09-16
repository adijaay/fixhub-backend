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
import { LocationService } from './location.service';
import { handleError } from 'src/utils';
import { Table } from 'src/constants';
import { CreateLocationDto } from './dto/create-location.dto';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('masterdatas/locations')
export class LocationController {
  constructor(private readonly locationService: LocationService) { }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.locations, 'c')
  async create(@Body() data: CreateLocationDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.location,
      userId: currentUserId,
    };

    try {
      const result = await this.locationService.create(data, log);

      return {
        statusCode: 201,
        message: 'Location created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating item location');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.locations, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.locationService.findAll(data);

      return {
        statusCode: 200,
        message: 'Locations retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item location');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.locations, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.locationService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item location #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.location,
        userId: currentUserId,
      };

      const result = await this.locationService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Item location #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item location');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.locations, 'r')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    try {
      const exist = await this.locationService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item location #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item location fetched successfully',
        data: exist,
      };
    } catch (error) {
      handleError(error, 'Error fetching item location');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.locations, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateLocationDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.locationService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item location #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.location,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.locationService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Item location updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating item location');
    }
  }
}
