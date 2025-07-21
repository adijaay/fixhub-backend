import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { DashboardsController } from './dashboards.controller';
import { DashboardsService } from './dashboards.service';

@Module({
  controllers: [DashboardsController],
  providers: [DashboardsService, PrismaService],
})
export class DashboardsModule {}
