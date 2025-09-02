import { Module } from '@nestjs/common';
import { DataLogsController } from './logs.controller';
import { DataLogsService } from './logs.service';

@Module({
  controllers: [DataLogsController],
  providers: [DataLogsService],
})
export class DataLogsModule { }
