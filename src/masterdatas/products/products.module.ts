import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService, LogService],
})
export class ProductsModule { }
