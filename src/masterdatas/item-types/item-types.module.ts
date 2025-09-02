import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { ItemTypesController } from './item-types.controller';
import { ItemTypesService } from './item-types.service';

@Module({
  controllers: [ItemTypesController],
  providers: [ItemTypesService, LogService],
})
export class ItemTypesModule { }