import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { WhatsappService } from 'src/whatsapp/whatsapp.service';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [HttpModule],
  controllers: [BookingController],
  providers: [BookingService, LogService, WhatsappService],
})
export class BookingModule { }