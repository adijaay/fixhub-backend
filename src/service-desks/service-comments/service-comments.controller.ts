import {
  Body,
  Controller,
  Delete,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { handleError } from 'src/utils';
import { ServiceCommentsService } from './service-comments.service';
import { UploadConstantKey } from 'src/constants/upload.constant';
@Controller('service-desks/service-comments')
export class ServiceCommentsController {
  constructor(
    private readonly serviceCommentsService: ServiceCommentsService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Body() data?: any) {
    try {
      const result = await this.serviceCommentsService.findAll(data);

      return {
        statusCode: 200,
        message:
          'Service Desk Comment for service desk #' +
          data.service_id +
          ' retrieved successfully',
        total_records: result.length,
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error getting service desk comment');
    }
  }

  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multerConfig.ticketFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Post('store')
  async store(
    @Body() data: any,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      data.userId = currentUserId;

      const log = {
        item_type: Table.requestComment,
        userId: currentUserId,
      };

      const result = await this.serviceCommentsService.create(data, log, file);

      return {
        statusCode: 201,
        message: 'Service Desk Comment created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating service desk comment');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.serviceCommentsService.findOne(id);

      if (!exist) {
        throw new NotFoundException(
          'Service Desk Comment #' + id + ' not found',
        );
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: document,
        item_type: Table.requestComment,
        userId: currentUserId,
      };

      const result = await this.serviceCommentsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Service Desk Comment deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(
        error,
        'Error deleting service desk: ' + error.message,
      );
    }
  }
}
