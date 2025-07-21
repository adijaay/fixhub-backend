import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { ComputersController } from './computers.controller';
import { ComputersService } from './computers.service';
import { ItemsModule } from './relation/items/items.module';

@Module({
  controllers: [ComputersController],
  providers: [ComputersService, LogService, PrismaService],
  imports: [ItemsModule],
})
export class ComputersModule {}
