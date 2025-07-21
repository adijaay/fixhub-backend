import { Module } from '@nestjs/common';
import { StandardPolicyService } from './standard_policy.service';
import { StandardPolicyController } from './standard_policy.controller';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { DocsRelatedModule } from './docs-related/docs-related.module';

@Module({
  controllers: [StandardPolicyController],
  providers: [StandardPolicyService, PrismaService, LogService, UploadService],
  imports: [DocsRelatedModule],
})
export class StandardPolicyModule {}
