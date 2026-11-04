import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { PrismaService } from 'src/prisma';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { CreateTaskDto } from './dto/create-task.dto';
import { MoveTaskDto } from './dto/move-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.tasks, 'r')
  async index(@Body() data?: any, @Request() req?) {
    try {
      const userId = req.user.user_id;
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });

      const hasSpecialPermission = await this.prisma.permission.findFirst({
        where: {
          roleId: user?.role,
          module: ModuleConstantKey.tasks,
          actions: { contains: 'x' },
        },
      });

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId,
            module: ModuleConstantKey.tasks,
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.tasksService.findAll(data, userId, canViewAll);

      return {
        statusCode: 200,
        message: 'Tasks retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting tasks');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('create')
  @Permission(ModuleConstantKey.tasks, 'c')
  async create(@Body() dto: CreateTaskDto, @Request() req) {
    try {
      const userId = req.user.user_id;
      const task = await this.tasksService.create(dto, userId);

      return {
        statusCode: 200,
        message: 'Task created successfully',
        data: task,
      };
    } catch (error) {
      handleError(error, 'Error creating task');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  @Permission(ModuleConstantKey.tasks, 'r')
  async show(@Param('id', ParseIntPipe) id: number) {
    try {
      const task = await this.tasksService.findOne(id);

      return {
        statusCode: 200,
        message: 'Task retrieved successfully',
        data: task,
      };
    } catch (error) {
      handleError(error, 'Error getting task');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  @Permission(ModuleConstantKey.tasks, 'u')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTaskDto,
    @Request() req,
  ) {
    try {
      const userId = req.user.user_id;
      const task = await this.tasksService.update(id, dto);

      return {
        statusCode: 200,
        message: 'Task updated successfully',
        data: task,
      };
    } catch (error) {
      handleError(error, 'Error updating task');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/move')
  @Permission(ModuleConstantKey.tasks, 'u')
  async move(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MoveTaskDto,
    @Request() req,
  ) {
    try {
      const userId = req.user.user_id;
      const task = await this.tasksService.move(id, dto.status, dto.order);

      return {
        statusCode: 200,
        message: 'Task moved successfully',
        data: task,
      };
    } catch (error) {
      handleError(error, 'Error moving task');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  @Permission(ModuleConstantKey.tasks, 'd')
  async remove(@Param('id', ParseIntPipe) id: number, @Request() req) {
    try {
      const userId = req.user.user_id;
      await this.tasksService.remove(id);

      return {
        statusCode: 200,
        message: 'Task deleted successfully',
      };
    } catch (error) {
      handleError(error, 'Error deleting task');
    }
  }
}
