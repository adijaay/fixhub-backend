import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { EmailService, LogService, UploadService } from 'src/utils';
import { ProblemCommentsModule } from './problem-comments/problem-comments.module';
import { ProblemsController } from './problems.controller';
import { ProblemsService } from './problems.service';

@Module({
  controllers: [ProblemsController],
  providers: [
    ProblemsService,
    PrismaService,
    LogService,
    UsersService,
    UploadService,
    EmailService,
  ],
  imports: [ProblemCommentsModule],
})
export class ProblemsModule {}
