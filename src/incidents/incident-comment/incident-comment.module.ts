import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { LogService, UploadService } from 'src/utils';
import { IncidentCommentController } from './incident-comment.controller';
import { IncidentCommentService } from './incident-comment.service';

@Module({
  controllers: [IncidentCommentController],
  providers: [IncidentCommentService, PrismaService, LogService, UploadService],
})
export class IncidentCommentModule {}
