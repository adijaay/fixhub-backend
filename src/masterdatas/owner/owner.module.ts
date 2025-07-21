import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { OwnerController } from './owner.controller';
import { OwnerService } from './owner.service';

@Module({
  controllers: [OwnerController],
  providers: [OwnerService, PrismaService, LogService],
})
export class OwnerModule {}
