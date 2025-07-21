import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { LocationController } from './location.controller';
import { LocationService } from './location.service';

@Module({
  controllers: [LocationController],
  providers: [LocationService, LogService, PrismaService],
})
export class LocationModule {}
