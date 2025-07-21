import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { ProblemCommentsController } from './problem-comments.controller';
import { ProblemCommentsService } from './problem-comments.service';

@Module({
  controllers: [ProblemCommentsController],
  providers: [ProblemCommentsService, PrismaService, LogService, UploadService],
})
export class ProblemCommentsModule {}
