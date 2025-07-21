import { Module } from '@nestjs/common';
import { EmailService } from 'src/utils';
import { EmailController } from './email.controller';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma';

@Module({
  imports: [],
  controllers: [EmailController],
  providers: [EmailService, ConfigService, PrismaService],
  exports: [EmailService],
})
export class EmailModule {}
