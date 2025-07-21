import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { DocsRelatedController } from './docs-related.controller';
import { DocsRelatedService } from './docs-related.service';

@Module({
  controllers: [DocsRelatedController],
  providers: [DocsRelatedService, PrismaService, LogService],
})
export class DocsRelatedModule {}
