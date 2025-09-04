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
import { ProblemCommentsService } from './problem-comments.service';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('problems/problem-comments')
export class ProblemCommentsController {
  constructor(
    private readonly problemCommentsService: ProblemCommentsService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Body() data?: any) {
    try {
      const result = await this.problemCommentsService.findAll(data);

      return {
        statusCode: 200,
        message:
          'Problem Comment for problem #' +
          data.problem_id +
          ' retrieved successfully',
        total_records: result.length,
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error getting problem comment');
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
        item_type: Table.problemComment,
        userId: currentUserId,
      };

      const result = await this.problemCommentsService.create(data, log, file);

      return {
        statusCode: 201,
        message: 'Problem Comment created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating problem: ' + error.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.problemCommentsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Problem Comment #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: document,
        item_type: Table.problemComment,
        userId: currentUserId,
      };

      const result = await this.problemCommentsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Problem Comment deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting problem: ' + error.message);
    }
  }
}
