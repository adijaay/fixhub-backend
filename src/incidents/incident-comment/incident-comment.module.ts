import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { IncidentCommentController } from './incident-comment.controller';
import { IncidentCommentService } from './incident-comment.service';

@Module({
  controllers: [IncidentCommentController],
  providers: [IncidentCommentService, LogService, UploadService],
})
export class IncidentCommentModule {}
