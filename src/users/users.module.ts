import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { JwtModule } from '@nestjs/jwt';
import { UploadService } from 'src/utils/upload.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { LogService } from 'src/utils/logs.service';
import { PermissionsModule } from './permissions/permissions.module';
import { PermissionsUsersModule } from './permissions-users/permissions-users.module';
import { DetailsModule } from './details/details.module';
import { RateLimiterService } from 'src/utils/rate-limit-auth/rate-limiter.service';
import { BoosterModule } from './booster/booster.module';

@Module({
  imports: [PrismaModule, JwtModule, PermissionsModule, PermissionsUsersModule, DetailsModule, BoosterModule],
  controllers: [UsersController],
  providers: [UsersService, UploadService, LogService, RateLimiterService],
  exports: [UsersService],
})
export class UsersModule {}
