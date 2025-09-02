import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { DocsRelatedModule } from './docs-related/docs-related.module';
import { StandardPolicyController } from './standard_policy.controller';
import { StandardPolicyService } from './standard_policy.service';

@Module({
  controllers: [StandardPolicyController],
  providers: [StandardPolicyService, LogService, UploadService],
  imports: [DocsRelatedModule],
})
export class StandardPolicyModule { }
