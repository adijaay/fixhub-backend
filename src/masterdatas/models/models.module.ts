import { Module } from '@nestjs/common';
import { ModelsService } from './models.service';
import { ModelsController } from './models.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [ModelsController],
  providers: [ModelsService, LogService],
})

export class ModelsModule {}