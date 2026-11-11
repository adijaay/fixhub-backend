import { Module } from '@nestjs/common';
import { AtsService } from 'src/assets/ats/ats.service';
import { ComputersService } from 'src/assets/computers/computers.service';
import { DomainService } from 'src/assets/domain/domain.service';
import { LicensesService } from 'src/assets/licenses';
import { DataLogsService } from 'src/datalogs/logs.service';
import { EmailModule } from 'src/email/email.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { ProjectsService } from 'src/projects/projects.service';
import { UsersProjectService } from 'src/projects/users/projectusers.service';
import { WeightService } from 'src/projects/weights/weights.service';
import { LogService, UploadService } from 'src/utils';
import { SchedulerController } from './scheduler.controller';
import { SchedulerService } from './scheduler.service';

@Module({
  controllers: [SchedulerController],
  providers: [
    LicensesService,
    DomainService,
    AtsService,
    ComputersService,
    UploadService,
    LogService,
    SchedulerService,
    ProjectsService,
    DataLogsService,
    UsersProjectService,
    WeightService
  ],
  imports: [EmailModule, NotificationsModule],
})
export class SchedulerModule { }
