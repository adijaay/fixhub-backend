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
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { UsersService } from 'src/users/users.service';
import { handleError } from 'src/utils';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { IncidentsService } from './incidents.service';
import { Permission } from 'src/utils/permissions';
import { PrismaService } from 'src/prisma';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('incidents')
export class IncidentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly incidentsService: IncidentsService,
    private readonly usersService: UsersService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.incident, 'r')
  async index(@Body() data?: any, @Request() req?) {
    try {
      data.currentUserId = req.user.user_id;
      const user = await this.usersService.findOne(data.currentUserId);

      const hasSpecialPermission = await this.prisma.permission.findFirst({
        where: {
          roleId: user.role,
          module: ModuleConstantKey.incident,
          actions: { contains: 'x' },
        },
      });

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(data.currentUserId),
            module: ModuleConstantKey.incident,
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.incidentsService.findAll(data, canViewAll);

      return {
        statusCode: 200,
        message: 'Incidents retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting incidents');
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
  @Permission(ModuleConstantKey.incident, 'c')
  async create(
    @Body() data: CreateIncidentDto,
    @UploadedFiles() attachments?: Express.Multer.File[],
    @Request() req?,
  ) {
    try {
      if (data.assigneeId) {
        const userAssignee = await this.usersService.findOne(data.assigneeId);
        if (!userAssignee) {
          throw new NotFoundException('Assignee not found');
        }
      }

      const currentUserId = req.user.user_id;
      data.created_by_id = currentUserId;

      const log = {
        item_type: Table.incidents,
        userId: currentUserId,
      };

      const result = await this.incidentsService.create(data, attachments, log);
      return {
        statusCode: 201,
        message: 'Incident created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating incident');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.incident, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.incidentsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Incident not found');
      }

      return {
        statusCode: 200,
        message: 'Incident fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching incident');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.incident, 'u')
  async update(@Query('id') id: number, @Body() data: any, @Request() req) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.incidents,
        userId: currentUserId,
      };

      const result = await this.incidentsService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'Incident updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating incident');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.incident, 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.incidentsService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Incident #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.license,
        userId: currentUserId,
      };

      const result = await this.incidentsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Incident deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting incident');
    }
  }
}
