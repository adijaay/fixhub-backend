import { Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [SettingsController],
  providers: [SettingsService, LogService],
})
export class SettingsModule {}
