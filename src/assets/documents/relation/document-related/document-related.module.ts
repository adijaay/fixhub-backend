import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { LogService, UploadService } from 'src/utils';
import { DocumentRelatedController } from './document-related.controller';
import { DocumentRelatedService } from './document-related.service';
import { DocumentsService } from '../../documents.service';

@Module({
  controllers: [DocumentRelatedController],
  imports: [PrismaModule],
  providers: [
    UploadService,
    LogService,
    DocumentsService,
    DocumentRelatedService,
  ],
})
export class DocumentRelatedModule {}
