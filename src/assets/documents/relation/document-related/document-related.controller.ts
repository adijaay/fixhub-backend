import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { TableAsset } from 'src/constants';
import { DocumentsService } from '../../documents.service';
import { DocumentRelatedService } from './document-related.service';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('assets/documents/related')
export class DocumentRelatedController {
  constructor(
    private readonly documentRelatedService: DocumentRelatedService,
    private readonly documentsService: DocumentsService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Query('documentID') documentID: number, @Body() data?: any) {
    if (!documentID) {
      throw new BadRequestException('documentID is required');
    }

    const documentId = Number(documentID);

    data.id = documentId;

    const dataDocument = await this.documentsService.findOne(documentId);
    if (!dataDocument) {
      throw new NotFoundException(`Document with ID ${documentId} not found`);
    }

    return await this.documentRelatedService.getData(data);
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  uploadFile(@UploadedFile() file) {
    if (!file) {
      throw new BadRequestException('file is required');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FileInterceptor('document', {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async create(
    @Body() data: any,
    @UploadedFile() document: Express.Multer.File,
    @Request() req,
  ) {
    if (!data.document_parent) {
      throw new BadRequestException('document_parent is required');
    }

    if (!document) {
      throw new BadRequestException('document is required');
    }

    const documentData = await this.documentsService.findOne(
      Number(data.document_parent),
    );

    if (!documentData) {
      throw new NotFoundException(
        `Document with ID ${data.document_parent} not found`,
      );
    }

    const dataDocument = {
      name: data.name,
      web_link: data.web_link || null,
      notes: data.notes || null,
    };

    try {
      // const result = await this.documentsService.create(dataDocument, document);

      // data.document_child = result.id;
      // data.document_parent = data.document_parent;
      const currentUserId = req.user.user_id;

      const log = {
        item_type: TableAsset.documentRelated,
        userId: currentUserId,
      };
      const document_parent = Number(data.document_parent);
      // const dataCreate = {
      //   document_parent: Number(data.document_parent),
      //   document_child: result.id,
      // };

      const resultDocumentRelated = await this.documentRelatedService.create(
        document_parent,
        dataDocument,
        document,
        log,
      );

      return {
        statusCode: 201,
        message: 'Document_item created successfully',
        data: resultDocumentRelated,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error creating document',
        error: error.message,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const document = await this.documentRelatedService.findOne(id);

    if (!document) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }
    const currentUserId = req.user.user_id;

    try {
      const log = {
        old_value: document,
        item_type: TableAsset.documentRelated,
        userId: currentUserId,
      };

      await this.documentRelatedService.remove(id, log);

      return {
        statusCode: 200,
        message: 'Document deleted successfully',
        data: document,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error deleting document',
        error: error.message,
      };
    }
  }
}
