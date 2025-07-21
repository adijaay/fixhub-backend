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
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { CreateProjectDto } from './dto/create-project.dto';
import { ProjectsService } from './projects.service';
import { UpdateProjectDTO } from './dto/update-project.dto';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly usersService: UsersService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('projects', 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.projectsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Projects retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting projects');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission('projects', 'c')
  async create(@Body() data: CreateProjectDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;
      if (data.status_id) {
        const md_status = await this.prisma.mD_Status.findUnique({
          where: {
            id: Number(data.status_id),
            item_status: 'project_status',
          },
        });

        if (!md_status) {
          throw new NotFoundException(
            'Status #' + data.status_id + ' not found',
          );
        }
      }

      const log = {
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.projectsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Project created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating item project');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('projects', 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.projectsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item project #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item project fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item project');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('projects', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.projectsService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Project #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.projectsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'project deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting item project');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('projects', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateProjectDTO,
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      if (data.status_id) {
        const md_status = await this.prisma.mD_Status.findUnique({
          where: {
            id: Number(data.status_id),
            item_status: 'project_status',
          },
        });

        if (!md_status) {
          throw new NotFoundException(
            'Status #' + data.status_id + ' not found',
          );
        }
      }

      const log = {
        item_id: id,
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.projectsService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'project updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating item project');
    }
  }
}
