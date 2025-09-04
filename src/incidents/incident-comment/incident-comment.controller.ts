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
import { CreateIncidentCommentDto } from './dto/create-incident-comment.dto';
import { IncidentCommentService } from './incident-comment.service';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('incidents/incident-comment')
export class IncidentCommentController {
  constructor(
    private readonly incidentCommentService: IncidentCommentService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Body() data?: any) {
    try {
      const result = await this.incidentCommentService.findAll(data);

      return {
        statusCode: 200,
        message:
          'Incident Comment for incident #' +
          data.incident_id +
          ' retrieved successfully',
        total_records: result.length,
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error getting incident comment');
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
    @Body() data: CreateIncidentCommentDto,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      data.userId = currentUserId;
      const log = {
        item_type: Table.incidentcomment,
        userId: currentUserId,
      };

      const result = await this.incidentCommentService.create(data, log, file);

      return {
        statusCode: 201,
        message: 'Incident Comment created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating incident comment');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.incidentCommentService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Incident Comment #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: document,
        item_type: Table.incidentcomment,
        userId: currentUserId,
      };

      const result = await this.incidentCommentService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Incident Comment deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting incident comment');
    }
  }
}
