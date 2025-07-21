import { Module } from '@nestjs/common';
import { AssociatedItemsService } from './associated-items.service';
import { AssociatedItemsController } from './associated-items.controller';
import { LogService, UploadService } from 'src/utils';
import { PrismaModule } from 'src/prisma/prisma.module';
import { DocumentsService } from '../../documents.service';

@Module({
  controllers: [AssociatedItemsController],
  imports: [PrismaModule],
  providers: [
    LogService,
    AssociatedItemsService,
    DocumentsService,
    UploadService,
  ],
})
export class AssociatedItemsModule {}
