import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { AtsController } from './ats.controller';
import { AtsService } from './ats.service';

@Module({
  controllers: [AtsController],
  providers: [AtsService, PrismaService, LogService, UploadService],
})
export class AtsModule {}
