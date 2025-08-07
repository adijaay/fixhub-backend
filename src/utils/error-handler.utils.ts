import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { logger } from './logger.utils';
import { Prisma } from '@prisma/client';

export function handleError(
  error: any,
  customMessage = 'Error processing request',
) {
  logger.error(error);

  if (
    error instanceof BadRequestException ||
    error instanceof NotFoundException ||
    error instanceof ForbiddenException ||
    error instanceof InternalServerErrorException
  ) {
    throw error;
  }

  // Prisma known errors
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2000':
        throw new BadRequestException('Input too long for field');

      case 'P2002':
        throw new BadRequestException('Duplicate entry: violates unique constraint');

      case 'P2003':
        throw new BadRequestException('Invalid reference: related record not found');

      case 'P2004':
        throw new ForbiddenException('Database constraint failed on the query');

      case 'P2010':
        throw new BadRequestException('Raw query failed. Check your database syntax');

      case 'P2011':
        throw new BadRequestException('Null constraint violation on non-null field');

      case 'P2012':
        throw new BadRequestException('Missing required value for a non-null field');

      case 'P2013':
        throw new BadRequestException('Missing argument for field in query');

      case 'P2014':
        throw new BadRequestException('Invalid nested relation. Record not found or invalid relation');

      case 'P2015':
        throw new NotFoundException('Requested record not found');

      case 'P2016':
        throw new BadRequestException('Query interpretation error: invalid field or model');

      case 'P2017':
        throw new BadRequestException('Relation violation: trying to disconnect non-related records');

      case 'P2021':
        throw new InternalServerErrorException('Table not found in the database');

      case 'P2022':
        throw new InternalServerErrorException('Column not found in the database');

      case 'P2023':
        throw new BadRequestException('Inconsistent query arguments');

      case 'P2025':
        throw new NotFoundException('Record to update/delete not found');

      case 'P2030':
        throw new BadRequestException('Cannot start a transaction because one is already open');

      case 'P2033':
        throw new BadRequestException('Invalid data format');

      default:
        throw new InternalServerErrorException(`Database error [${error.code}]`);
    }
  }

  // Fallback
  throw new HttpException(
    {
      statusCode: 500,
      message: customMessage,
      error: error.message || 'Unknown error',
    },
    HttpStatus.INTERNAL_SERVER_ERROR,
  );
}

