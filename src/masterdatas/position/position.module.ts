import { Module } from '@nestjs/common';
import { PositionService } from './position.service';
import { PositionController } from './position.controller';
import { LogService } from 'src/utils';
import { PrismaService } from 'src/prisma';

@Module({
  controllers: [PositionController],
  providers: [PositionService, PrismaService, LogService],
})

export class PositionModule { }
