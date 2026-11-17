import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { TendersService } from './tenders.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { CreateTender } from './dto/create-tender.dto';
import { Table } from 'src/constants';
import { UpdateTender } from './dto/update-tender.dto';
import { SuggestResourcesDto } from './dto/suggest-resources.dto';

@Controller('tenders')
export class TendersController {
  constructor(private readonly tendersService: TendersService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.tender, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.tendersService.findAll(data);

      return {
        statusCode: 200,
        message: 'Tenders retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting tenders');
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
  @Permission(ModuleConstantKey.tender, 'c')
  async create(
    @Body() data: CreateTender,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.tender,
        userId: currentUserId,
      };

      const result = await this.tendersService.create(data, documents, log);

      return {
        statusCode: 201,
        message: 'Tender created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating item tender');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.tender, 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.tendersService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item tender #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Tender fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching tender');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('projects', 'd')
  @Permission(ModuleConstantKey.tender, 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.tendersService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Tender #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.tender,
        userId: currentUserId,
      };

      const result = await this.tendersService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Tender deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting item Tender');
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
  @Permission(ModuleConstantKey.tender, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateTender,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.tender,
        userId: currentUserId,
      };

      const result = await this.tendersService.update(id, data, documents, log);
      return {
        statusCode: 200,
        message: 'tender updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating tender');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('suggest-resources')
  @Permission(ModuleConstantKey.tender, 'r')
  async suggestResources(@Body() data: SuggestResourcesDto) {
    try {
      const result = await this.tendersService.suggestResources(data);
      return {
        statusCode: 200,
        message: 'Resource suggestions retrieved successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error getting resource suggestions');
    }
  }
}
