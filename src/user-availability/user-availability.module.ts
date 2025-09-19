import { Module } from '@nestjs/common';
import { UsersProjectService } from 'src/projects/users/projectusers.service';
import { LogService } from 'src/utils';
import { UserAvailabilityController } from './user-availability.controller';
import { UserAvailabilityService } from './user-availability.service';

@Module({
  controllers: [UserAvailabilityController],
  providers: [UserAvailabilityService, UsersProjectService, LogService],
})
export class UserAvailabilityModule {}
