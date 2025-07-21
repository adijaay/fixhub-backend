import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { ItemTypesController } from './item-types.controller';
import { ItemTypesService } from './item-types.service';

@Module({
  controllers: [ItemTypesController],
  providers: [ItemTypesService, LogService, PrismaService],
})
export class ItemTypesModule {}
