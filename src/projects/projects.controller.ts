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
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { ProjectDTO } from './dto/project.dto';
import { ProjectsService } from './projects.service';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { UpdateProjectDTO } from './dto/update-project.dto';

interface GenerateNumberDto {
  phase: string;
  type_output: string;
  count?: number;
}

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
  ) { }

  // @Post('generate')
  // async generateNumber(@Body() dto: GenerateNumberDto) {
  //   const { phase, type_output, count = 1 } = dto;

  //   if (count === 1) {
  //     const projectNumber = await this.projectsService.generateProjectNumber(phase, type_output);
  //     return {
  //       success: true,
  //       phase,
  //       type_output,
  //       project_number: projectNumber,
  //     };
  //   }

  //   const numbers = await this.projectsService.generateBatch(phase, type_output, count);
  //   return {
  //     success: true,
  //     phase,
  //     type_output,
  //     count: numbers.length,
  //     project_numbers: numbers,
  //   };
  // }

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
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission('projects', 'c')
  async create(
    @Body() data: ProjectDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.projectsService.create(data, documents, log);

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

      const exist = await this.projectsService.findOneDetail(id);

      if (!exist) {
        throw new NotFoundException('Item project #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Project fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching project');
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
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission('projects', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateProjectDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.projectsService.update(id, data, documents, log);
      return {
        statusCode: 200,
        message: 'project updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating project');
    }
  }

  @Post('test-load')
  async testLoad(@Body() data) {
    const projectId = Number(data.projectId) || data.projectId;

    const weight = await this.projectsService.calculateWeightPersonPerProject(projectId);

    return {
      total: weight,
    }
  }

  @Post('test-load-project')
  async testLoadProject(@Body() data) {
    const projectId = Number(data.projectId) || data.projectId;
    const project = await this.projectsService.findOne(projectId);

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const loadProject = {
      value: project.value,
      account_type: project.account_type,
      type_output: project.type_output,
      phase: project.phase,
      risk: project.risk,
      frequency: project.frequency,
      start_date: project.start_date,
      end_date: project.end_date
    }
    return await this.projectsService.calculateLoadProject(loadProject);
  }
}
