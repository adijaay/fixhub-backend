import { Module } from '@nestjs/common';
import { SummaryModule } from 'src/ai/summary.module';
import { LogService, UploadService } from 'src/utils';
import { DocsRelatedModule } from './docs-related/docs-related.module';
import { StandardPolicyController } from './standard_policy.controller';
import { StandardPolicyService } from './standard_policy.service';

@Module({
  controllers: [StandardPolicyController],
  providers: [StandardPolicyService, LogService, UploadService],
  imports: [DocsRelatedModule, SummaryModule],
})
export class StandardPolicyModule { }
