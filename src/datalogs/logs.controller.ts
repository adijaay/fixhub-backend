import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';
import { DataLogsService } from './logs.service';
import { PrismaService } from 'src/prisma';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('logs')
export class DataLogsController {
  constructor(
    private readonly datalogsService: DataLogsService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Body() data?: any, @Request() req?) {
    try {
      data.currentUserId = req.user.user_id;
      const user = await this.prisma.user.findUnique({
        where: { id: data.currentUserId },
      });
      if (!user) throw new NotFoundException('User not found');

      const hasSpecialPermission = await this.prisma.permission.findFirst({
        where: {
          roleId: user.role,
          module: ModuleConstantKey.logs_super,
          actions: { contains: 'x' },
        },
      });

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: user.id,
            module: ModuleConstantKey.logs_super,
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.datalogsService.findAll(data, canViewAll);

      return {
        statusCode: 200,
        message: 'Logs retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting logs');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('find')
  async find(@Body() data?: any) {
    try {
      if (!(data.item_id && data.item_type)) {
        throw new BadRequestException('item_id and item_type are required');
      }

      const item_id = Number(data.item_id);

      const result = await this.datalogsService.findByAsset(
        item_id,
        data.item_type,
      );

      return {
        statusCode: 200,
        message: 'Logs for #' + item_id + ' retrieved successfully',
        total_records: result.length,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error getting logs');
    }
  }

  // @Get('test')
  // async test() {
  //   return await this.datalogsService.findOlderThanThreeMonths();
  // }
}
