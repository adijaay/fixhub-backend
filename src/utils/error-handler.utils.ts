import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { logger } from './logger.utils';

export function handleError(
  error: any,
  customMessage = 'Error processing request',
) {
  logger.error(error);
  if (error instanceof BadRequestException) {
    throw error;
  } else if (error instanceof NotFoundException) {
    throw error;
  } else if (error instanceof InternalServerErrorException) {
    throw error;
  } else if (error instanceof ForbiddenException) {
    throw error;
  } else {
    return {
      statusCode: 500,
      message: customMessage,
      error: error.message || 'Unknown error',
    };
  }
}
