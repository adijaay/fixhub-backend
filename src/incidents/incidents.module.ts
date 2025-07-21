import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { UsersService } from 'src/users/users.service';
import { EmailService, LogService, UploadService } from 'src/utils';
import { IncidentCommentModule } from './incident-comment/incident-comment.module';
import { IncidentHistoryModule } from './incident-history/incident-history.module';
import { IncidentHistoryService } from './incident-history/incident-history.service';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';

@Module({
  controllers: [IncidentsController],
  providers: [
    IncidentsService,
    LogService,
    UsersService,
    UploadService,
    IncidentHistoryService,
    EmailService,
  ],
  imports: [
    PrismaModule,
    IncidentCommentModule,
    IncidentHistoryModule,
    IncidentHistoryModule,
  ],
})
export class IncidentsModule {}
