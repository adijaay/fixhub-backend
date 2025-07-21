import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { TimeZoneController } from './time-zone.controller';
import { TimeZoneService } from './time-zone.service';

@Module({
  controllers: [TimeZoneController],
  providers: [TimeZoneService, LogService, PrismaService],
})
export class TimeZoneModule {}
