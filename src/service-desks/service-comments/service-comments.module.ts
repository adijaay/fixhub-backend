import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { ServiceCommentsController } from './service-comments.controller';
import { ServiceCommentsService } from './service-comments.service';

@Module({
  controllers: [ServiceCommentsController],
  providers: [ServiceCommentsService, LogService, UploadService],
})
export class ServiceCommentsModule {}
