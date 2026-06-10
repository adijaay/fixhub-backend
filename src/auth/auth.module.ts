import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import * as dotenv from 'dotenv';
import { UsersModule } from 'src/users/users.module';
import { EmailModule } from 'src/email/email.module';
import { RateLimiterService } from 'src/utils/rate-limit-auth/rate-limiter.service';
import { UserRateLimiterService } from 'src/utils/rate-limit-auth/user-rate-limiter.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

// Load environment variables
dotenv.config();

// console.log('JWT Secret:', process.env.JWT_SECRET); // For debugging purposes

@Module({
  imports: [
    UsersModule,
    EmailModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: process.env.EXP_JWT_ACCESS || '1h' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, RateLimiterService, UserRateLimiterService],
})
export class AuthModule { }

