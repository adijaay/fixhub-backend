import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { RoomsController } from './rooms.controller';
import { BookingModule } from './booking/booking.module';
import { LogService } from 'src/utils';

@Module({
  controllers: [RoomsController],
  providers: [RoomsService, LogService],
  imports: [BookingModule],
})
export class RoomsModule {}
