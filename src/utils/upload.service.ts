import { BadRequestException, Injectable } from '@nestjs/common';
import { multerConfig } from 'multer.config';

@Injectable()
export class UploadService {
  getMulterOptions() {
    return multerConfig;
  }

  getFileUrl(file: Express.Multer.File) {
    if (!file || !file.filename) {
      throw new BadRequestException('File not found or filename is undefined');
    }
    return `${file.filename}`;
  }

  getImgUrl(image: Express.Multer.File) {
    if (!image || !image.filename) {
      throw new BadRequestException('File not found or filename is undefined');
    }
    return `${image.filename}`;
  }
}
