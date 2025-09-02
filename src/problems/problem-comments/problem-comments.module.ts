import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { ProblemCommentsController } from './problem-comments.controller';
import { ProblemCommentsService } from './problem-comments.service';

@Module({
  controllers: [ProblemCommentsController],
  providers: [ProblemCommentsService, LogService, UploadService],
})
export class ProblemCommentsModule {}
