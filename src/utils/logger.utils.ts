import * as winston from 'winston';
// import { format } from 'date-fns';
import { format as dateFormat } from 'date-fns';

export const logger = winston.createLogger({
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
