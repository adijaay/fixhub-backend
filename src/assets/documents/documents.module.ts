import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { LogService, UploadService } from 'src/utils';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { AssociatedItemsService } from './relation/associated-items/associated-items.service';
import { AssociatedItemsModule, DocumentRelatedModule } from './relation';

@Module({
  controllers: [DocumentsController],
  imports: [PrismaModule, AssociatedItemsModule, DocumentRelatedModule],
  providers: [
    UploadService,
    LogService,
    DocumentsService,
    AssociatedItemsService,
  ],
  exports: [DocumentsService],
})
export class DocumentsModule {}
