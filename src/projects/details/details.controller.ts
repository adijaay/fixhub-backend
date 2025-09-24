import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Put, Query, Request, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { PrismaService } from 'src/prisma';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { DetailsService } from './details.service';
import { CreateProjectDetailsDto } from './dto/create-projectdetails.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { BulkCreateProjectDetailsDto } from './dto/create-bulk.dto';
import { BulkUpdateProjectDetailsDto, BulkUpsertProjectDetailsDto } from './dto/update-bulk.dto';

@Controller('projects/details')
export class DetailsController {
  constructor(
    private readonly detailsService: DetailsService,
    private prisma: PrismaService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.projects, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.detailsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Project Detail retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Project Detail');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission(ModuleConstantKey.projects, 'c')
  async create(@Body() data: CreateProjectDetailsDto, @Request() req, @UploadedFiles() documents: Express.Multer.File[]) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.projectDetails,
      userId: currentUserId,
    };

    try {
      const result = await this.detailsService.create(data, documents, log);

      return {
        statusCode: 201,
        message: 'Project details created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating Project details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.projects, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.detailsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Project detail not found');
      }

      return {
        statusCode: 200,
        message: 'Project detail fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching Project detail');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.projects, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.detailsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Project details #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.projectDetails,
        userId: currentUserId,
      };

      const result = await this.detailsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Project details #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Project details');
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
  @Permission(ModuleConstantKey.projects, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateProjectDetailsDto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.detailsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Project Details #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.projectDetails,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.detailsService.update(id, data, documents, log);

      return {
        statusCode: 200,
        message: 'Project Details updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Project Details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('bulk-store')
  @HttpCode(201)
  @UseInterceptors(
    FilesInterceptor('documents', 50, { // Increased limit for bulk
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission(ModuleConstantKey.projects, 'c')
  async bulkCreate(
    @Body() requestBody: BulkCreateProjectDetailsDto,
    @Request() req,
    @UploadedFiles() documents: Express.Multer.File[]
  ) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.projectDetails,
      userId: currentUserId,
    };

    try {
      const result = await this.detailsService.bulkCreate(
        requestBody.data,
        documents,
        log
      );

      return {
        statusCode: 201,
        message: `Successfully created ${result.length} project details`,
        data: result,
        summary: {
          created: result.length,
          documentsUploaded: documents?.length || 0
        }
      };
    } catch (error) {
      handleError(error, 'Error bulk creating Project details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Patch('bulk-update')
  @HttpCode(200)
  @UseInterceptors(
    FilesInterceptor('documents', 50, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission(ModuleConstantKey.projects, 'u') // 'u' for update permission
  async bulkUpdate(
    @Body() requestBody: BulkUpdateProjectDetailsDto,
    @Request() req,
    @UploadedFiles() documents: Express.Multer.File[]
  ) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.projectDetails,
      userId: currentUserId,
    };

    try {
      const result = await this.detailsService.bulkUpdate(
        requestBody.updates,
        documents,
        log
      );

      return {
        statusCode: 200,
        message: `Successfully updated ${result.length} project details`,
        data: result,
        summary: {
          updated: result.length,
          documentsProcessed: documents?.length || 0
        }
      };
    } catch (error) {
      handleError(error, 'Error bulk updating Project details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('bulk-upsert')
  @HttpCode(200)
  @UseInterceptors(
    FilesInterceptor('documents', 50, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission(ModuleConstantKey.projects, 'c')
  @Permission(ModuleConstantKey.projects, 'u')
  async bulkUpsert(
    @Body() requestBody: BulkUpsertProjectDetailsDto,
    @Request() req,
    @UploadedFiles() documents: Express.Multer.File[]
  ) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.projectDetails,
      userId: currentUserId,
    };

    try {
      const result = await this.detailsService.bulkUpdateOrCreate(
        requestBody.updates,
        documents,
        log
      );

      // Count operations
      const updatedCount = result.filter(r => requestBody.updates.some(u => u.id === r.id)).length;
      const createdCount = result.length - updatedCount;

      return {
        statusCode: 200,
        message: `Successfully processed ${result.length} project details`,
        data: result,
        summary: {
          total: result.length,
          updated: updatedCount,
          created: createdCount,
          documentsProcessed: documents?.length || 0
        }
      };
    } catch (error) {
      handleError(error, 'Error bulk upserting Project details');
    }
  }
}
