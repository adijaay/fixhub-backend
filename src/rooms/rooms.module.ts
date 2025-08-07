import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { RoomsController } from './rooms.controller';
import { BookingModule } from './booking/booking.module';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Module({
  controllers: [RoomsController],
  providers: [RoomsService, PrismaService, LogService],
  imports: [BookingModule],
})
export class RoomsModule {}
