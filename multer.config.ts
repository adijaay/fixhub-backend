import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname } from 'path';

export const multerConfig = {
  img: diskStorage({
    destination: './public/assets/img',
    filename: (req, file, cb) => {
      const timestamp = Date.now();
      const randomName = Array(32)
        .fill(null)
        .map(() => Math.round(Math.random() * 16).toString(16))
        .join('');
      const fileName = `${randomName}-${timestamp}${extname(file.originalname)}`;
      cb(null, fileName);
    },
  }),
  documentFile: diskStorage({
    destination: './public/assets/documents',
    filename: (req, file, cb) => {
      const timestamp = Date.now();
      const randomName = Array(32)
        .fill(null)
        .map(() => Math.round(Math.random() * 16).toString(16))
        .join('');
      const fileName = `${randomName}-${timestamp}${extname(file.originalname)}`;
      cb(null, fileName);
    },
  }),
  ticketFile: diskStorage({
    destination: './public/assets/tickets',
    filename: (req, file, cb) => {
      const timestamp = Date.now();
      const randomName = Array(32)
        .fill(null)
        .map(() => Math.round(Math.random() * 16).toString(16))
        .join('');
      const fileName = `${randomName}-${timestamp}${extname(file.originalname)}`;
      cb(null, fileName);
    },
  }),
  limits: {
    fileSize: 1 * 1024 * 1024, // Maksimal ukuran file 10MB
    files: 10, // Maksimal jumlah file yang diupload
  },
  imageFilter: (req, file, cb) => {
    // Validasi tipe file untuk gambar
    if (!file.mimetype.match(/\/(jpg|jpeg|png|gif)$/)) {
      return cb(
        new BadRequestException('Only image files are allowed!'),
        false,
      );
    }
    cb(null, true);
  },
  fileFilter: (req, file, cb) => {
    // Validasi tipe file untuk dokumen
    const allowedMimeTypes = [
      'application/pdf', // PDF
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
      'application/msword', // DOC
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // XLSX
      'application/vnd.ms-excel', // XLS
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PPTX
      'application/vnd.ms-powerpoint', // PPT
      'text/plain', // TXT
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(
        new BadRequestException('Only document files are allowed!'),
        false,
      );
    }
    cb(null, true);
  },
};
