import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { ChangeCommentController } from './change-comment.controller';
import { ChangeCommentService } from './change-comment.service';

@Module({
  controllers: [ChangeCommentController],
  providers: [ChangeCommentService, PrismaService, LogService, UploadService],
})
export class ChangeCommentModule {}
