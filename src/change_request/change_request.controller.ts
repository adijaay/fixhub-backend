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
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { ChangeRequestService } from './change_request.service';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { CreateChangeRequestDto } from './dto/create.dto';
import { UpdateChangeRequestDto } from './dto/update.dto';

@Controller('change-request')
export class ChangeRequestController {
  constructor(
    private readonly changeRequestService: ChangeRequestService,
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('changes', 'r')
  async index(@Body() data?: any, @Request() req?) {
    try {
      data.currentUserId = req.user.user_id;
      const user = await this.usersService.findOne(data.currentUserId);

      const hasSpecialPermission = await this.prisma.permission.findFirst({
        where: {
          roleId: user.role,
          module: ModuleConstantKey.changes,
          actions: { contains: 'x' },
        },
      });

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(data.currentUserId),
            module: ModuleConstantKey.changes,
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.changeRequestService.findAll(data, canViewAll);

      return {
        statusCode: 200,
        message: 'Changes retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting changes');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.crmsFileSizeDocument },
    }),
  )
  @Permission('changes', 'c')
  async create(
    @Body() data: CreateChangeRequestDto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req?) {
    try {
      const currentUserId = req.user.user_id;
      data.created_by_id = currentUserId;

      const log = {
        item_type: Table.change,
        userId: currentUserId,
      };
      const result = await this.changeRequestService.create(data, documents, log);

      return {
        statusCode: 201,
        message: 'Changes created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating change');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.crmsFileSizeDocument },
    }),
  )
  @Permission('changes', 'u')
  async update(
    @Query('id') id: string,
    @Body() data: UpdateChangeRequestDto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req) {
    try {
      // id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.change,
        userId: currentUserId,
      };

      const result = await this.changeRequestService.update(id, data, documents, log);
      return {
        statusCode: 200,
        message: 'Changes updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating change');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('changes', 'd')
  async delete(@Query('id') id: string, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    // id = Number(id);

    const exist = await this.changeRequestService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Change #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.license,
        userId: currentUserId,
      };

      const result = await this.changeRequestService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Change deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting change');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('changes', 'r')
  async findOne(@Param('id') id: string) {
    try {
      const data = await this.changeRequestService.findOne(id);

      if (!data) {
        throw new NotFoundException('Change not found');
      }

      return {
        statusCode: 200,
        message: 'Change fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching change');
    }
  }
}
