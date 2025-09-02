import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { StatusItemsController } from './status-items.controller';
import { StatusItemsService } from './status-items.service';

@Module({
  controllers: [StatusItemsController],
  providers: [StatusItemsService, LogService],
})
export class StatusItemsModule {}
