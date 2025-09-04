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
import { CreateProblemDto } from './dto/create.dto';
import { ProblemsService } from './problems.service';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { Permission } from 'src/utils/permissions';
import { PrismaService } from 'src/prisma';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('problems')
export class ProblemsController {
  constructor(
    private readonly problemsService: ProblemsService,
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('problem', 'r')
  async index(@Body() data?: any, @Request() req?) {
    try {
      data.currentUserId = req.user.user_id;
      const user = await this.usersService.findOne(data.currentUserId);

      const hasSpecialPermission = await this.prisma.permission.findFirst({
        where: {
          roleId: user.role,
          module: ModuleConstantKey.problem,
          actions: { contains: 'x' },
        },
      });

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(data.currentUserId),
            module: ModuleConstantKey.problem,
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.problemsService.findAll(data, canViewAll);

      return {
        statusCode: 200,
        message: 'Problems retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting problems');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('attachments', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission('problem', 'c')
  async create(
    @Body() data: CreateProblemDto,
    @UploadedFiles() attachments?: Express.Multer.File[],
    @Request() req?,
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
        item_type: Table.problems,
        userId: currentUserId,
      };

      const result = await this.problemsService.create(data, attachments, log);

      return {
        statusCode: 201,
        message: 'Problem created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating problem');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('problem', 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.problemsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException(`Problem with ID ${id} not found`);
      }

      return {
        statusCode: 200,
        message: 'Problem fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error getting problem');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('problem', 'u')
  async update(@Query('id') id: number, @Body() data: any, @Request() req) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.incidents,
        userId: currentUserId,
      };

      const result = await this.problemsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Problem updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating problem');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('problem', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.problemsService.findOne(id);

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

      const result = await this.problemsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Problem deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting problem');
    }
  }
}
