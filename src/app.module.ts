import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
// import { ServeStaticModule } from '@nestjs/serve-static';
// import { join } from 'path';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AnnouncementModule } from './announcement/announcement.module';
import { AssetsModule } from './assets';
import { DashboardsModule } from './dashboards/dashboards.module';
import { DataLogsModule } from './datalogs/logs.module';
import { EmailModule } from './email/email.module';
import { IncidentsModule } from './incidents/incidents.module';
import { KnowledgeBasesModule } from './knowledge-bases/knowledge_bases.module';
import { MasterdatasModule } from './masterdatas/masterdatas.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProblemHistoryModule } from './problems/problem-history/problem-history.module';
import { ProblemsModule } from './problems/problems.module';
import { ProjectsModule } from './projects/projects.module';
import { SchedulerModule } from './scheduler';
import { ServiceDesksModule } from './service-desks/service-desks.module';
import { TicketsModule } from './tickets/tickets.module';
import { SettingsModule } from './settings/settings.module';
import { StandardPolicyModule } from './standard_policy/standard_policy.module';
import { SummaryModule } from './ai/summary.module';
import { SopAssistantModule } from './sop-assistant/sop-assistant.module';
import { SuppliersModule } from './suppliers/suppliers.module';
import { ChangeModuleModule } from './changes2/change_module.module';
import { ChangeRequestModule } from './change_request/change_request.module';
import { RoomsModule } from './rooms/rooms.module';
import { WhatsappModule } from './whatsapp/whatsapp.module';
import { UserAvailabilityModule } from './user-availability/user-availability.module';
import { NoDocumentGeneratorModule } from './no_document_generator/no_document_generator.module';
import { Crmsv2Module } from './crmsv2/crmsv2.module';
import { TendersModule } from './tenders/tenders.module';
import { TasksModule } from './tasks/tasks.module';
import { WorkspacesModule } from './workspaces/workspaces.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    PrismaModule,
    ScheduleModule.forRoot(),
    SchedulerModule,
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,
    AnnouncementModule,
    AssetsModule,
    ChangeModuleModule,
    DashboardsModule,
    DataLogsModule,
    IncidentsModule,
    ProblemsModule,
    MasterdatasModule,
    KnowledgeBasesModule,
    ServiceDesksModule,
    ProblemHistoryModule,
    TicketsModule,
    EmailModule,
    DashboardsModule,
    ProjectsModule,
    SettingsModule,
    StandardPolicyModule,
    SummaryModule,
    SopAssistantModule,
    SuppliersModule,
    ChangeRequestModule,
    RoomsModule,
    WhatsappModule,
    UserAvailabilityModule,
    NoDocumentGeneratorModule,
    Crmsv2Module,
    TendersModule,
    TasksModule,
    WorkspacesModule,
    NotificationsModule,
    // ServeStaticModule.forRoot({
    //   rootPath: join(__dirname, '..', '..', 'public'),
    //   serveRoot: '/files/',
    // }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
