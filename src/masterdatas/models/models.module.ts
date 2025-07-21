import { Module } from '@nestjs/common';
import { ModelsService } from './models.service';
import { ModelsController } from './models.controller';
import { LogService } from 'src/utils';
import { PrismaService } from 'src/prisma';

@Module({
  controllers: [ModelsController],
  providers: [ModelsService, LogService, PrismaService],
})
export class ModelsModule {}
