import { Module } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { EmailService, LogService, UploadService } from 'src/utils';
import { ServiceCommentsModule } from './service-comments/service-comments.module';
import { ServiceDesksController } from './service-desks.controller';
import { ServiceDesksService } from './service-desks.service';
import { ServiceHistoryModule } from './service-history/service-history.module';

@Module({
  controllers: [ServiceDesksController],
  providers: [
    ServiceDesksService,
    LogService,
    UsersService,
    UploadService,
    EmailService,
  ],
  imports: [ServiceCommentsModule, ServiceHistoryModule],
})
export class ServiceDesksModule {}
