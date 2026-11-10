import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from 'src/prisma/prisma.module';
import { LogService, UploadService } from 'src/utils';
import { Crmsv2Controller } from './crmsv2.controller';
import { Crmsv2Service } from './crmsv2.service';
import { Crmsv2WorkflowGuard } from './guards/crmsv2-workflow.guard';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, JwtModule, NotificationsModule],
  controllers: [Crmsv2Controller],
  providers: [
    Crmsv2Service,
    LogService,
    UploadService,
    Crmsv2WorkflowGuard,
  ],
  exports: [Crmsv2Service],
})
export class Crmsv2Module {}
