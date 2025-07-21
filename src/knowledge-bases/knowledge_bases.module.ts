import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { KnowledgeBasesController } from './knowledge_bases.controller';
import { KnowledgeBasesService } from './knowledge_bases.service';
import { DocsRelatedModule } from './docs-related/docs-related.module';

@Module({
  controllers: [KnowledgeBasesController],
  providers: [KnowledgeBasesService, PrismaService, LogService, UploadService],
  imports: [DocsRelatedModule],
})
export class KnowledgeBasesModule {}
