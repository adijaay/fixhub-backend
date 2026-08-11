import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Request,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import * as fs from 'fs';
import { createReadStream } from 'fs';
import { multerConfig } from 'multer.config';
import { extname, join, resolve } from 'path';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { AssociatedItemsService } from './relation/associated-items/associated-items.service';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('assets/documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly associatedItemsService: AssociatedItemsService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('documents', 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.documentsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Documents retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting documents');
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
  @Permission('documents', 'c')
  async create(
    @Body() data: CreateDocumentDto,
    @UploadedFile() document: Express.Multer.File,
    @Request() req,
  ) {
    try {
      if (!document) {
        throw new BadRequestException('document is required');
      }
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.documents,
        userId: currentUserId,
      };

      const result = await this.documentsService.create(data, document, log);

      return {
        statusCode: 201,
        message: 'Document created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating document');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('documents', 'r')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const document = await this.documentsService.findOne(id);
    // const associatedItem = await this.documentsService.findAssociatedItems(id);
    // const relatedDocument = await this.documentsService.findRelatedDocument(id);

    if (!document) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }
    const docRelated = await this.documentsService.findDocumentRelated(id);
    const result = {
      document,
      // associatedItem,
      // relatedDocument,
      linkedItems: docRelated,
    };


    return {
      statusCode: 200,
      message: 'Document fetched successfully',
      data: result,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @UseInterceptors(
    FileInterceptor('document', {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission('documents', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateDocumentDto,
    @UploadedFile() document: Express.Multer.File,
    @Request() req,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      const documentId = Number(id);
      const documentData = await this.documentsService.findOne(documentId);

      if (!documentData) {
        throw new NotFoundException(`Document with ID ${id} not found`);
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: documentId,
        item_type: Table.documents,
        old_value: documentData,
        userId: currentUserId,
      };

      const result = await this.documentsService.update(
        documentId,
        data,
        document,
        log,
      );

      return {
        statusCode: 200,
        message: 'Document updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating document');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('documents', 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const document = await this.documentsService.findOne(id);

    if (!document) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }
    const currentUserId = req.user.user_id;

    try {
      const log = {
        old_value: document,
        item_type: Table.documents,
        userId: currentUserId,
      };

      await this.documentsService.remove(id, log);

      return {
        statusCode: 200,
        message: 'Document deleted successfully',
        data: document,
      };
    } catch (error) {
      handleError(error, 'Error deleting document');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('/view/:filepath')
  async getDocument(@Param('filepath') filepath: string, @Res() res: Response) {
    if (!filepath) {
      throw new BadRequestException('Filepath is required');
    }

    const document = await this.documentsService.findByFilepath(filepath);

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    if (!document.isPublic) {
      throw new ForbiddenException(
        'You do not have permission to access this document',
      );
    }

    // Path traversal protection
    const baseDir = resolve(process.cwd(), 'public', 'assets', 'documents');
    const filePath = resolve(baseDir, filepath);
    if (!filePath.startsWith(baseDir)) {
      throw new BadRequestException('Invalid filepath');
    }

    const fileExists = fs.existsSync(filePath);
    if (!fileExists) {
      throw new NotFoundException('File not found');
    }

    const fileExt = extname(filepath).toLowerCase();

    let contentType: string;

    switch (fileExt) {
      case '.pdf':
        contentType = 'application/pdf';
        break;
      case '.doc':
      case '.docx':
        contentType =
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        break;
      case '.ppt':
      case '.pptx':
        contentType =
          'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        break;
      case '.xls':
      case '.xlsx':
        contentType =
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        break;
      case '.txt':
        contentType = 'text/plain';
        break;
      default:
        throw new NotFoundException('Unsupported file type');
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${document.filename}"`,
    );

    const fileStream = createReadStream(filePath);
    return fileStream.pipe(res);
  }

  @UseGuards(JwtAuthGuard)
  @Get('/download/:filepath')
  async getDocumentDownload(
    @Param('filepath') filepath: string,
    @Res() res: Response,
  ) {
    if (!filepath) {
      throw new BadRequestException('Filepath is required');
    }

    const document = await this.documentsService.findByFilepath(filepath);

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    // if (!document.isPublic) {
    //   throw new ForbiddenException(
    //     'You do not have permission to access this document',
    //   );
    // }

    // Path traversal protection
    const baseDir = resolve(process.cwd(), 'public', 'assets', 'documents');
    const filePath = resolve(baseDir, filepath);
    if (!filePath.startsWith(baseDir)) {
      throw new BadRequestException('Invalid filepath');
    }

    try {
      const fileStream = createReadStream(filePath);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${document.filename}"`,
      );
      return fileStream.pipe(res);
    } catch (error) {
      console.error('Error reading file:', error);
      throw new NotFoundException('File not found');
    }
  }

  // @Get('test')
  // @Header('Content-Type', 'application/json')
  // @Header('Content-Disposition', 'attachment; filename="package.json"')
  // getFileUsingStaticValues(): StreamableFile {
  //   const file = createReadStream(join(process.cwd(), 'package.json'));
  //   return new StreamableFile(file);
  // }
}
