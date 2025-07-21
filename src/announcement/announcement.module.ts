import { Module } from '@nestjs/common';
import { DocumentsModule } from 'src/assets/documents/documents.module';
import { PrismaService } from 'src/prisma/prisma.service';
import { LogService, UploadService } from 'src/utils';
import { AnnouncementController } from './announcement.controller';
import { AnnouncementService } from './announcement.service';
import { DocsRelatedModule } from './docs-related/docs-related.module';

@Module({
  controllers: [AnnouncementController],
  providers: [AnnouncementService, PrismaService, LogService, UploadService],
  imports: [DocumentsModule, DocsRelatedModule],
})
export class AnnouncementModule {}
