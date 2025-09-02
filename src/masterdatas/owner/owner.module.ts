import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { OwnerController } from './owner.controller';
import { OwnerService } from './owner.service';

@Module({
  controllers: [OwnerController],
  providers: [OwnerService, LogService],
})
export class OwnerModule {}
