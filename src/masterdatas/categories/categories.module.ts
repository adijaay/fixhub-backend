import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  controllers: [CategoriesController],
  providers: [CategoriesService, LogService],
})
export class CategoriesModule { }
