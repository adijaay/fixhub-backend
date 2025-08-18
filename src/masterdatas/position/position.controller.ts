import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { PositionService } from './position.service';
import { handleError } from 'src/utils';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { CreatePositionDto } from './dto/create-position.dto';
import { Table } from 'src/constants';

@Controller('masterdatas/position')
export class PositionController {
  constructor(private readonly positionService: PositionService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.position, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.positionService.findAll(data);

      return {
        statusCode: 200,
        message: 'Position retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching position');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @Permission(ModuleConstantKey.position, 'c')
  async create(@Body() data: CreatePositionDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.position,
      userId: currentUserId,
    };

    try {
      const result = await this.positionService.create(data, log);

      return {
        statusCode: 201,
        message: 'Position created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating position');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.position, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.positionService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Position #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.position,
        userId: currentUserId,
      };

      const result = await this.positionService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Position #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Position');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.position, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.positionService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Position not found');
      }

      return {
        statusCode: 200,
        message: 'Position fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching position');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.position, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreatePositionDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.positionService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Position #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.position,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.positionService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Position updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Position');
    }
  }

}
