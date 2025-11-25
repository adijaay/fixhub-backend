import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { NoDocumentGeneratorController } from './no_document_generator.controller';
import { NoDocumentGeneratorService } from './no_document_generator.service';

@Module({
  controllers: [NoDocumentGeneratorController],
  providers: [NoDocumentGeneratorService, LogService, UploadService],
})
export class NoDocumentGeneratorModule {}
