import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { ClientsController } from './clients.controller';
import { ClientsService } from './clients.service';

@Module({
  controllers: [ClientsController],
  providers: [ClientsService, LogService],
})
export class ClientsModule {}
