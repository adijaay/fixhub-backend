import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { NoDocumentGeneratorService } from './no_document_generator.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { CreateNDGenDTO } from './dto/create.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { Table } from 'src/constants';
import { UpdateNDGenDTO } from './dto/update.dto';

@Controller('document-generator')
export class NoDocumentGeneratorController {
  constructor(private readonly noDocumentGeneratorService: NoDocumentGeneratorService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.ndoc_generator, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.noDocumentGeneratorService.findAll(data);

      return {
        statusCode: 200,
        message: 'No Document Generator retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting No Document Generator');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ndoc_generator, 'c')
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async create(
    @Body() data: CreateNDGenDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.ndoc_generator,
        userId: currentUserId,
      };

      const result = await this.noDocumentGeneratorService.create(
        data,
        documents,
        log,
      );

      return {
        statusCode: 201,
        message: 'No Document Generator created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating No Document Generator');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ndoc_generator, 'r')
  @Get(':id')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    try {
      const result = await this.noDocumentGeneratorService.findOne(id);

      if (!result) {
        throw new NotFoundException(
          `Document Generator with id: '${id}' not found`,
        );
      }

      return {
        statusCode: 200,
        message: 'Document Generator retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Document Generator');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ndoc_generator, 'd')
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const currentUserId = req.user.user_id;
    const exist = await this.noDocumentGeneratorService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Document Generator with ID ${id} not found`);
    }

    try {
      const log = {
        old_value: exist,
        item_type: Table.ndoc_generator,
        userId: currentUserId,
      };

      const result = await this.noDocumentGeneratorService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Document Generator deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting Document Generator');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.ndoc_generator, 'd')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async update(
    @Query('id') id: number,
    @Body() data: UpdateNDGenDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    const currentUserId = req.user.user_id;
    const exist = await this.noDocumentGeneratorService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Document Generator with ID ${id} not found`);
    }

    try {
      const log = {
        item_id: id,
        item_type: Table.ndoc_generator,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.noDocumentGeneratorService.update(
        id,
        data,
        documents,
        log,
      );

      return {
        statusCode: 200,
        message: 'Document Generator updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating Document Generator');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ndoc_generator, 'u')
  @Post('update-bulk-number')
  async updateBulkNumberDoc(
    @Request() req,
    @Body() data: any,
  ) {
    const exist = await this.noDocumentGeneratorService.findAll({});
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.ndoc_generator,
      old_value: exist.data,
      userId: currentUserId,
    };

    let year = new Date().getFullYear();

    if (data && data.year) year = Number(data.year);

    try {
      const result = await this.noDocumentGeneratorService.updateBulkNumber(year, log);

      return {
        statusCode: 200,
        message: 'Document Generator updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating Document Generator');
    }
  }
}
