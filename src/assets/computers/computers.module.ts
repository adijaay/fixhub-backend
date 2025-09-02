import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { ComputersController } from './computers.controller';
import { ComputersService } from './computers.service';
import { ItemsModule } from './relation/items/items.module';

@Module({
  controllers: [ComputersController],
  providers: [ComputersService, LogService],
  imports: [ItemsModule],
})
export class ComputersModule {}
