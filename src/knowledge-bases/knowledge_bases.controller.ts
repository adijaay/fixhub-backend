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
import { handleError } from 'src/utils';
import { KnowledgeBasesService } from './knowledge_bases.service';
import { Permission } from 'src/utils/permissions';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('knowledge-bases')
export class KnowledgeBasesController {
  constructor(private readonly knowledgeBasesService: KnowledgeBasesService) {}

  @HttpCode(200)
  // @UseGuards(JwtAuthGuard)
  @Post()
  // @Permission('knowledge', 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.knowledgeBasesService.findAll(data);
      return {
        statusCode: 200,
        message: 'Knowledge Bases retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Knowledge Bases');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('knowledge', 'c')
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async create(
    @Body() data,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.knowledgeBase,
        userId: currentUserId,
      };

      data.author_id = currentUserId;

      data.status = 1;

      if (data.status != 1 && data.status != 0) {
        throw new BadRequestException('Status must be 1 or 0');
      }

      const result = await this.knowledgeBasesService.create(
        data,
        documents,
        log,
      );

      return {
        statusCode: 201,
        message: 'Knowledge Base created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating Knowledge Base');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('knowledge', 'd')
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const currentUserId = req.user.user_id;
    const exist = await this.knowledgeBasesService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Knowledge Base with ID ${id} not found`);
    }

    try {
      const log = {
        old_value: exist,
        item_type: Table.knowledgeBase,
        userId: currentUserId,
      };

      const result = await this.knowledgeBasesService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Knowledge Base deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting Knowledge Base');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('knowledge', 'u')
  @Put()
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async update(
    @Query('id') id: number,
    @Body() data: any,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    if (!data) {
      throw new BadRequestException('data is required');
    }

    id = Number(id);
    if (data.status) {
      if (data.status != 1 && data.status != 0) {
        throw new BadRequestException('Status must be 1 or 0');
      }

      data.status = Number(data.status) == 1 ? true : false;
    }

    const currentUserId = req.user.user_id;
    const exist = await this.knowledgeBasesService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Knowledge Base with ID ${id} not found`);
    }

    try {
      const log = {
        item_id: id,
        item_type: Table.knowledgeBase,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.knowledgeBasesService.update(
        id,
        data,
        documents,
        log,
      );

      return {
        statusCode: 200,
        message: 'Knowledge Base updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Knowledge Base');
    }
  }

  // @UseGuards(JwtAuthGuard)
  // @Permission('knowledge', 'r')
  @Get(':link')
  async show(@Param('link') link: string) {
    if (!link) {
      throw new BadRequestException('link is required');
    }

    try {
      const knowledge = await this.knowledgeBasesService.findOneByLink(link);

      if (!knowledge) {
        throw new NotFoundException(
          `Knowledge Base with link: '${link}' not found`,
        );
      }

      return {
        statusCode: 200,
        message: 'Knowledge Base retrieved successfully',
        data: knowledge,
      };
    } catch (error) {
      handleError(error, 'Error fetching Knowledge Base');
    }
  }
}
