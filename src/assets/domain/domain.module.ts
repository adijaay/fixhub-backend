import { Module } from '@nestjs/common';
import { DomainService } from './domain.service';
import { DomainController } from './domain.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [DomainController],
  providers: [DomainService, LogService],
})
export class DomainModule {}
