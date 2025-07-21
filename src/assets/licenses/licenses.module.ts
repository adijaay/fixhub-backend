import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { LicensesController } from './licenses.controller';
import { LicensesService } from './licenses.service';
import { ItemsModule } from './relation/items/items.module';

@Module({
  controllers: [LicensesController],
  providers: [LicensesService, PrismaService, LogService],
  exports: [LicensesService],
  imports: [ItemsModule],
})
export class LicensesModule {}
