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
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { UsersService } from 'src/users/users.service';
import { handleError } from 'src/utils';
import { ServiceDesksService } from './service-desks.service';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { Permission } from 'src/utils/permissions';
import { PrismaService } from 'src/prisma';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { UploadConstantKey } from 'src/constants/upload.constant';
@Controller('service-desks')
export class ServiceDesksController {
  constructor(
    private readonly serviceDesksService: ServiceDesksService,
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('service_desk', 'r')
  async index(@Body() data?: any, @Request() req?) {
    try {
      data.currentUserId = req.user.user_id;
      const user = await this.usersService.findOne(data.currentUserId);

      const hasSpecialPermission = await this.prisma.permission.findFirst({
        where: {
          roleId: user.role,
          module: ModuleConstantKey.service_desk,
          actions: { contains: 'x' },
        },
      });

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(data.currentUserId),
            module: ModuleConstantKey.service_desk,
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.serviceDesksService.findAll(data, canViewAll);

      return {
        statusCode: 200,
        message: 'Requests retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting requests');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('attachments', 10, {
      storage: multerConfig.ticketFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission('service_desk', 'c')
  async create(
    @Body() data: any,
    @UploadedFiles() attachments: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      if (data.assigneeId) {
        data.assigneeId = Number(data.assigneeId);
        const userAssignee = await this.usersService.findOne(data.assigneeId);
        if (!userAssignee) {
          throw new NotFoundException('Assignee not found');
        }
      }

      const currentUserId = req.user.user_id;
      data.created_by_id = currentUserId;

      const log = {
        item_type: Table.request,
        userId: currentUserId,
      };

      const result = await this.serviceDesksService.create(
        data,
        attachments,
        log,
      );

      return {
        statusCode: 201,
        message: 'Request created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating request');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('service_desk', 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.serviceDesksService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      return {
        statusCode: 200,
        message: 'Request fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error getting request');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('service_desk', 'u')
  async update(@Query('id') id: number, @Body() data: any, @Request() req) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.request,
        userId: currentUserId,
      };

      const result = await this.serviceDesksService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Request updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating request');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('service_desk', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.serviceDesksService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Service #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.license,
        userId: currentUserId,
      };

      const result = await this.serviceDesksService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Request deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting request');
    }
  }
}
