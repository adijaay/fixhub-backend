import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailService } from 'src/utils';
import { EmailController } from './email.controller';

@Module({
  imports: [],
  controllers: [EmailController],
  providers: [EmailService, ConfigService],
  exports: [EmailService],
})
export class EmailModule { }
