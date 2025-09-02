import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  controllers: [SuppliersController],
  providers: [SuppliersService, LogService],
})
export class SuppliersModule { }
