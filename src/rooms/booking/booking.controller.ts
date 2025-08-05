import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { BookingService } from './booking.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';
import { CreateBookingDto } from './dto/create-booking.dto';
import { Table } from 'src/constants';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('rooms/booking')
export class BookingController {
  constructor(private readonly bookingService: BookingService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.roombooking, 'r')
  async findAll(@Body() filters?: any) {
    try {
      const result = await this.bookingService.findAll(filters);
      return {
        statusCode: 200,
        message: 'Room bookings retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching room bookings');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission(ModuleConstantKey.roombooking, 'c')
  async create(@Body() dto: CreateBookingDto, @Request() req) {
    try {
      const userId = req.user.user_id;

      const log = {
        item_type: Table.roombooking,
        userId,
      };

      const booking = await this.bookingService.create(dto, userId, log);

      return {
        statusCode: 201,
        message: 'Room booking created successfully',
        data: booking,
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error; // biar keluar status 409
      }
      handleError(error, 'Error creating room booking');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.roombooking, 'r')
  async show(@Param('id') id: number) {
    try {
      id = Number(id);
      if (!id) throw new BadRequestException('id is required');

      const booking = await this.bookingService.findOne(id);

      if (!booking) throw new NotFoundException(`Room booking #${id} not found`);

      return {
        statusCode: 200,
        message: 'Room booking fetched successfully',
        data: booking,
      };
    } catch (error) {
      handleError(error, 'Error fetching room booking');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.roombooking, 'u')
  async update(
    @Query('id') id: number,
    @Body() dto: UpdateBookingDto,
    @Request() req,
  ) {
    try {
      id = Number(id);
      if (!id) throw new BadRequestException('id is required');

      const exist = await this.bookingService.findOne(id);
      if (!exist) throw new NotFoundException(`Room booking #${id} not found`);

      const log = {
        item_id: id,
        item_type: Table.roombooking,
        old_value: exist,
        userId: req.user.user_id,
      };

      const result = await this.bookingService.update(id, dto, log);

      return {
        statusCode: 200,
        message: 'Room booking updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating room booking');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.roombooking, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.bookingService.findOne(id);

      if (!exist) {
        throw new NotFoundException(`Room booking #${id} not found`);
      }

      const log = {
        old_value: exist,
        item_type: Table.roombooking,
        userId: req.user.user_id,
      };

      const result = await this.bookingService.delete(id, log);

      return {
        statusCode: 200,
        message: `Room booking #${id} deleted successfully`,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting room booking');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete('my')
  async removeMy(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.bookingService.findOne(id);

      const user_id = Number(req.user.user_id);

      if (!exist) {
        throw new NotFoundException(`Room booking #${id} not found`);
      }

      if (exist.userId !== user_id) {
        throw new BadRequestException('You are not allowed to delete this booking');
      }

      const log = {
        old_value: exist,
        item_type: Table.roombooking,
        userId: req.user.user_id,
      };

      const result = await this.bookingService.delete(id, log, user_id);

      return {
        statusCode: 200,
        message: `Room booking #${id} deleted successfully`,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting room booking');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('my')
  async updateMy(
    @Query('id') id: number,
    @Body() dto: UpdateBookingDto,
    @Request() req: any,
  ) {
    try {
      id = Number(id);
      if (!id) throw new BadRequestException('id is required');

      const exist = await this.bookingService.findOne(id);
      const user_id = Number(req.user.user_id);

      if (!exist) {
        throw new NotFoundException(`Room booking #${id} not found`);
      }

      if (exist.userId !== user_id) {
        throw new BadRequestException('You are not allowed to update this booking');
      }

      const log = {
        item_id: id,
        item_type: Table.roombooking,
        old_value: exist,
        userId: user_id,
      };

      const result = await this.bookingService.update(id, dto, log);

      return {
        statusCode: 200,
        message: 'Your room booking updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating your room booking');
    }
  }

}
