import { Module } from '@nestjs/common';
import { DomainService } from './domain.service';
import { DomainController } from './domain.controller';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Module({
  controllers: [DomainController],
  providers: [DomainService, PrismaService, LogService],
})
export class DomainModule {}
