import { Module } from '@nestjs/common';
import { DataLogsController } from './logs.controller';
import { DataLogsService } from './logs.service';
import { PrismaService } from 'src/prisma';

@Module({
  controllers: [DataLogsController],
  providers: [DataLogsService, PrismaService],
})
export class DataLogsModule {}
