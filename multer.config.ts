import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname } from 'path';

// Daftar ekstensi berbahaya yang harus diblokir
const BLOCKED_EXTENSIONS = [
  '.php', '.php3', '.php4', '.php5', '.phtml', '.phps',
  '.bat', '.cmd', '.exe', '.scr', '.com', '.pif',
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh',
  '.asp', '.aspx', '.jsp', '.jar', '.class',
  '.sh', '.bash', '.csh', '.tcsh', '.zsh',
  '.ps1', '.psm1', '.psd1', '.ps1xml', '.psc1',
  '.msi', '.msp', '.scf', '.lnk', '.inf',
  '.reg', '.dll', '.so', '.dylib', '.bin'
];

// Validasi nama file untuk karakter berbahaya
const validateFileName = (fileName: string): boolean => {
  const dangerousChars = /[<>:"/\\|?*\x00-\x1F]/;
  const dangerousNames = ['CON', 'PRN', 'AUX', 'NUL', 'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9', 'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9'];

  // Cek karakter berbahaya
  if (dangerousChars.test(fileName)) {
    return false;
  }

  // Cek nama file reserved Windows
  const baseName = fileName.split('.')[0].toUpperCase();
  if (dangerousNames.includes(baseName)) {
    return false;
  }

  return true;
};

// Validasi ekstensi berbahaya
const validateFileExtension = (fileName: string): boolean => {
  const fileExtension = extname(fileName).toLowerCase();

  // Cek apakah file memiliki ekstensi
  if (!fileExtension) {
    return false;
  }

  // Cek apakah ekstensi ada di blacklist
  if (BLOCKED_EXTENSIONS.includes(fileExtension)) {
    return false;
  }

  return true;
};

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
    fileSize: 10 * 1024 * 1024, // Maksimal ukuran file 10MB
    files: 10, // Maksimal jumlah file yang diupload
  },

  // Enhanced image filter with security validation
  imageFilter: (req, file, cb) => {
    // Validasi nama file
    if (!validateFileName(file.originalname)) {
      return cb(
        new BadRequestException('Nama file mengandung karakter yang tidak diizinkan'),
        false,
      );
    }

    // Validasi ekstensi berbahaya
    if (!validateFileExtension(file.originalname)) {
      const fileExtension = extname(file.originalname).toLowerCase();
      return cb(
        new BadRequestException(`File dengan ekstensi ${fileExtension} tidak diizinkan karena alasan keamanan`),
        false,
      );
    }

    // Validasi ekstensi gambar yang diizinkan
    const allowedImageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const fileExtension = extname(file.originalname).toLowerCase();

    if (!allowedImageExtensions.includes(fileExtension)) {
      return cb(
        new BadRequestException(`Ekstensi ${fileExtension} tidak diizinkan. Hanya ${allowedImageExtensions.join(', ')} yang diperbolehkan`),
        false,
      );
    }

    // Validasi MIME type untuk gambar
    const allowedImageMimeTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp'
    ];

    if (!allowedImageMimeTypes.includes(file.mimetype)) {
      return cb(
        new BadRequestException('MIME type tidak valid untuk gambar'),
        false,
      );
    }

    cb(null, true);
  },

  // Enhanced document filter with security validation
  documentFilter: (req, file, cb) => {
    // Validasi nama file
    if (!validateFileName(file.originalname)) {
      return cb(
        new BadRequestException('Nama file mengandung karakter yang tidak diizinkan'),
        false,
      );
    }

    // Validasi ekstensi berbahaya
    if (!validateFileExtension(file.originalname)) {
      const fileExtension = extname(file.originalname).toLowerCase();
      return cb(
        new BadRequestException(`File dengan ekstensi ${fileExtension} tidak diizinkan karena alasan keamanan`),
        false,
      );
    }

    // Validasi ekstensi dokumen yang diizinkan
    const allowedDocumentExtensions = [
      '.pdf', '.doc', '.docx', '.xls', '.xlsx',
      '.ppt', '.pptx', '.txt', '.rtf', '.csv'
    ];
    const fileExtension = extname(file.originalname).toLowerCase();

    if (!allowedDocumentExtensions.includes(fileExtension)) {
      return cb(
        new BadRequestException(
          `Ekstensi ${fileExtension} tidak diizinkan. Hanya ${allowedDocumentExtensions.join(', ')} yang diperbolehkan`
        ),
        false,
      );
    }

    // Validasi MIME type untuk dokumen
    const allowedMimeTypes = [
      'application/pdf', // PDF
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
      'application/msword', // DOC
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // XLSX
      'application/vnd.ms-excel', // XLS
      'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PPTX
      'application/vnd.ms-powerpoint', // PPT
      'text/plain', // TXT
      'application/rtf', // RTF
      'text/csv', // CSV
      'application/csv' // CSV alternative
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(
        new BadRequestException(`MIME type ${file.mimetype} tidak diizinkan`),
        false,
      );
    }

    cb(null, true);
  },

  // Generic ticket filter (you can customize based on your needs)
  ticketFilter: (req, file, cb) => {
    // Validasi nama file
    if (!validateFileName(file.originalname)) {
      return cb(
        new BadRequestException('Nama file mengandung karakter yang tidak diizinkan'),
        false,
      );
    }

    // Validasi ekstensi berbahaya
    if (!validateFileExtension(file.originalname)) {
      const fileExtension = extname(file.originalname).toLowerCase();
      return cb(
        new BadRequestException(`File dengan ekstensi ${fileExtension} tidak diizinkan karena alasan keamanan`),
        false,
      );
    }

    // Kombinasi ekstensi yang diizinkan untuk ticket (gambar + dokumen)
    const allowedTicketExtensions = [
      '.pdf', '.doc', '.docx', '.txt',
      '.jpg', '.jpeg', '.png', '.gif'
    ];
    const fileExtension = extname(file.originalname).toLowerCase();

    if (!allowedTicketExtensions.includes(fileExtension)) {
      return cb(
        new BadRequestException(
          `Ekstensi ${fileExtension} tidak diizinkan. Hanya ${allowedTicketExtensions.join(', ')} yang diperbolehkan`
        ),
        false,
      );
    }

    // MIME type validation for tickets
    const allowedTicketMimeTypes = [
      // Document types
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
      'text/plain',
      // Image types
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif'
    ];

    if (!allowedTicketMimeTypes.includes(file.mimetype)) {
      return cb(
        new BadRequestException(`MIME type ${file.mimetype} tidak diizinkan untuk ticket`),
        false,
      );
    }

    cb(null, true);
  },

  // Backward compatibility - keeping the old fileFilter name
  fileFilter: (req, file, cb) => {
    return multerConfig.documentFilter(req, file, cb);
  },
};
