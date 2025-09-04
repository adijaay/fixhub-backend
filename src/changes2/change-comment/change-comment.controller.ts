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
import { ChangeCommentService } from './change-comment.service';
import { CreateChangeComment } from './dto/create-comment.dto';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('changes/change-comment')
export class ChangeCommentController {
  constructor(private readonly changeCommentService: ChangeCommentService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Body() data?: any) {
    try {
      const result = await this.changeCommentService.findAll(data);

      return {
        statusCode: 200,
        message:
          'Change Comment for change #' +
          data.change_id +
          ' retrieved successfully',
        total_records: result.length,
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error getting change comment');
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
    @Body() data: CreateChangeComment,
    @UploadedFile() file: Express.Multer.File,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      data.userId = currentUserId;
      data.change_id = Number(data.change_id);
      const log = {
        item_type: Table.changeComment,
        userId: currentUserId,
      };

      const result = await this.changeCommentService.create(data, log, file);

      return {
        statusCode: 201,
        message: 'Change Comment created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating change comment');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.changeCommentService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Change Comment #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: document,
        item_type: Table.changeComment,
        userId: currentUserId,
      };

      const result = await this.changeCommentService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Change Comment deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting change comment');
    }
  }
}
