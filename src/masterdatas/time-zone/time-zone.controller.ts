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
import { handleError } from 'src/utils';
import { CreateTimeDto } from './dto/create-time.dto';
import { TimeZoneService } from './time-zone.service';

@Controller('masterdatas/time-zone')
export class TimeZoneController {
  constructor(private readonly timeZoneService: TimeZoneService) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async findAll(@Body() data?: any) {
    try {
      const result = await this.timeZoneService.findAll(data);

      return {
        statusCode: 200,
        message: 'Time zone retrieved successfully',
        result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching Time zone');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  async create(@Body() data: CreateTimeDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: 'TimeZone',
      userId: currentUserId,
    };

    try {
      const result = await this.timeZoneService.create(data, log);

      return {
        statusCode: 201,
        message: 'Time zone created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching Time zone');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.timeZoneService.findOne(id);

      if (!exist) {
        throw new NotFoundException('time zone #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: 'TimeZone',
        userId: currentUserId,
      };

      const result = await this.timeZoneService.delete(id, log);

      return {
        statusCode: 200,
        message: 'time zone #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching time zone');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.timeZoneService.findOne(id);

      if (!exist) {
        throw new NotFoundException('time zone #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'time zone fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching time zone');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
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

      const exist = await this.timeZoneService.findOne(id);

      if (!exist) {
        throw new NotFoundException('time zone #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: 'TimeZone',
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.timeZoneService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'time zone updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error fetching time zone');
    }
  }
}
