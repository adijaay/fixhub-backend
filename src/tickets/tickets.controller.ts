import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import * as fs from 'fs';
import { createReadStream } from 'fs';
import { extname, join, resolve } from 'path';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { TicketsService } from './tickets.service';

@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('/view/:filename')
  async getFile(@Param('filename') filename: string, @Res() res: Response) {
    if (!filename) {
      throw new BadRequestException('Filename is required');
    }

    // Path traversal protection
    const baseDir = resolve(process.cwd(), 'public', 'assets', 'tickets');
    const filePath = resolve(baseDir, filename);
    if (!filePath.startsWith(baseDir)) {
      throw new BadRequestException('Invalid filename');
    }

    const fileExists = fs.existsSync(filePath);
    if (!fileExists) {
      throw new NotFoundException('File not found');
    }
    const fileExt = extname(filename).toLowerCase();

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
      case '.jpg':
      case '.jpeg':
        contentType = 'image/jpeg';
        break;
      case '.png':
        contentType = 'image/png';
        break;
      case '.gif':
        contentType = 'image/gif';
        break;
      case '.bmp':
        contentType = 'image/bmp';
        break;
      case '.webp':
        contentType = 'image/webp';
        break;
      case '.svg':
        contentType = 'image/svg+xml';
        break;
      default:
        throw new NotFoundException('Unsupported file type');
    }
    res.setHeader('Content-Type', contentType);
    // Sanitize filename to prevent header injection
    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);

    const fileStream = createReadStream(filePath);
    return fileStream.pipe(res);
  }
}
