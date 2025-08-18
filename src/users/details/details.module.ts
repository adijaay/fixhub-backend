import { Module } from '@nestjs/common';
import { DetailsService } from './details.service';
import { DetailsController } from './details.controller';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Module({
  controllers: [DetailsController],
  providers: [DetailsService,
    PrismaService,
    LogService,
  ],
})
export class DetailsModule { }
