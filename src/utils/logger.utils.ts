import { format as dateFormat } from 'date-fns';
import * as fs from 'fs';
import * as path from 'path';
import * as winston from 'winston';
import 'winston-daily-rotate-file';

export const loggerDefault = winston.createLogger({
  // level: 'info',
  format: winston.format.combine(
    winston.format.timestamp({
      format: () => dateFormat(new Date(), 'yyyy-MM-dd HH:mm:ss'),
    }),
    winston.format.printf(({ timestamp, level, message }) => {
      return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    }),
  ),
  transports: [
    // new winston.transports.Console({
    //   format: winston.format.combine(
    //     winston.format.colorize(),
    //     winston.format.simple(),
    //   ),
    // }),
    new winston.transports.File({
      filename: 'application.log',
      // format: winston.format.json(),
    }),
  ],
});

const logDir = path.join(process.cwd(), 'logs', 'app');
fs.mkdirSync(logDir, { recursive: true }); // pastikan folder ada

const rotate = new winston.transports.DailyRotateFile({
  dirname: logDir,                // logs/app
  filename: 'application-%DATE%.log',
  datePattern: 'YYYY-MM-DD',      // rotasi harian
  zippedArchive: true,            // kompres file lama
  maxSize: '20m',                 // pecah file jika >20MB per hari
  maxFiles: '30d',                // simpan 30 hari
});

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: () => dateFormat(new Date(), 'yyyy-MM-dd HH:mm:ss') }),
    winston.format.printf(({ timestamp, level, message }) => `${timestamp} [${level.toUpperCase()}]: ${message}`)
    // Produksi bisa pakai: winston.format.combine(winston.format.timestamp(), winston.format.json())
  ),
  transports: [rotate],
});

// Opsional: dengarkan error/rotate untuk observability
rotate.on('error', (err) => {
  // tangani error I/O agar proses tidak crash
});