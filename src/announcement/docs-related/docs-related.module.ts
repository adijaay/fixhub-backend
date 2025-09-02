import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { DocsRelatedController } from './docs-related.controller';
import { DocsRelatedService } from './docs-related.service';

@Module({
  controllers: [DocsRelatedController],
  providers: [DocsRelatedService, LogService],
})
export class DocsRelatedModule {}
