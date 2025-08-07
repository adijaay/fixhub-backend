import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';
import { CreateRoomDto } from './dto/create-room.dto';
import { Table } from 'src/constants';
import { UpdateRoomDto } from './dto/update-room.dto';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.room, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.roomsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Rooms retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching item rooms');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.room, 'c')
  async create(@Body() data: CreateRoomDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.room,
      userId: currentUserId,
    };

    try {
      const result = await this.roomsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Room created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating room');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.room, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.roomsService.findOne(id);

      if (!exist)
        throw new NotFoundException('room #' + id + ' not found');

      return {
        statusCode: 200,
        message: 'Room fetched successfully',
        data: exist,
      };
    } catch (error) {
      handleError(error, 'Error fetching room');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.room, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.roomsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Room #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.room,
        userId: currentUserId,
      };

      const result = await this.roomsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Room #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting item model');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.room, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateRoomDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.roomsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Room #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.room,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.roomsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Room updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating room');
    }
  }
}
