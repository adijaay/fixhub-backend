import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { EmailService, LogService, UploadService } from 'src/utils';
import { ChangeModuleController } from './change_module.controller';
import { ChangeModuleService } from './change_module.service';
import { ChangeCommentModule } from './change-comment/change-comment.module';
import { ChangeHistoryModule } from './change-history/change-history.module';

@Module({
  controllers: [ChangeModuleController],
  providers: [
    ChangeModuleService,
    LogService,
    UsersService,
    UploadService,
    PrismaService,
    EmailService,
  ],
  imports: [ChangeCommentModule, ChangeHistoryModule],
})
export class ChangeModuleModule {}
