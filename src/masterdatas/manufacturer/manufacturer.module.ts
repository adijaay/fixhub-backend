import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { ManufacturerController } from './manufacturer.controller';
import { ManufacturerService } from './manufacturer.service';

@Module({
  controllers: [ManufacturerController],
  providers: [ManufacturerService, PrismaService, LogService],
})
export class ManufacturerModule {}
