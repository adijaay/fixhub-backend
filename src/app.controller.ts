import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import * as fs from 'fs';
import { createReadStream } from 'fs';
import { extname, join, resolve } from 'path';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('/test1')
  getTest(): string {
    return 'test';
  }

  @Get('/image/:filename')
  async getImage(@Param('filename') filename: string, @Res() res: Response) {
    if (!filename) {
      throw new BadRequestException('Filename is required');
    }

    // Path traversal protection
    const baseDir = resolve(process.cwd(), 'public', 'assets', 'img');
    const filePath = resolve(baseDir, filename);
    if (!filePath.startsWith(baseDir)) {
      throw new BadRequestException('Invalid filename');
    }

    const fileExists = fs.existsSync(filePath);
    if (!fileExists) {
      throw new NotFoundException('Image file not found');
    }

    const fileExt = extname(filename).toLowerCase();

    let contentType: string;

    switch (fileExt) {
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
        throw new NotFoundException('Unsupported image file type');
    }

    res.setHeader('Content-Type', contentType);
    // Sanitize filename to prevent header injection
    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);

    const fileStream = createReadStream(filePath);
    return fileStream.pipe(res);
  }
}
