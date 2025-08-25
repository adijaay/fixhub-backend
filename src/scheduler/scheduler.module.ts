import { Module } from '@nestjs/common';
import { AtsService } from 'src/assets/ats/ats.service';
import { ComputersService } from 'src/assets/computers/computers.service';
import { DomainService } from 'src/assets/domain/domain.service';
import { LicensesService } from 'src/assets/licenses';
import { EmailModule } from 'src/email/email.module';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { SchedulerService } from './scheduler.service';
import { ProjectsService } from 'src/projects/projects.service';
import { DataLogsService } from 'src/datalogs/logs.service';

@Module({
  providers: [
    PrismaService,
    LicensesService,
    DomainService,
    AtsService,
    ComputersService,
    UploadService,
    LogService,
    SchedulerService,
    ProjectsService,
    DataLogsService
  ],
  imports: [EmailModule],
})
export class SchedulerModule { }
