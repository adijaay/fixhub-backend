import { Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { LogService } from 'src/utils';
import { PrismaService } from 'src/prisma';

@Module({
  controllers: [SettingsController],
  providers: [SettingsService, LogService, PrismaService],
})
export class SettingsModule {}
