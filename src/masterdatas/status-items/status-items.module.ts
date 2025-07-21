import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { StatusItemsController } from './status-items.controller';
import { StatusItemsService } from './status-items.service';

@Module({
  controllers: [StatusItemsController],
  providers: [StatusItemsService, LogService, PrismaService],
})
export class StatusItemsModule {}
