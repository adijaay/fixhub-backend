import { Injectable, Req, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import * as ms from 'ms';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { LoginDto } from './dto/login.dto';
import { RateLimiterService } from 'src/utils/rate-limit-auth/rate-limiter.service';
import { UserRateLimiterService } from 'src/utils/rate-limit-auth/user-rate-limiter.service';
import { logger } from 'src/utils';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private prisma: PrismaService,
    private rateLimiterService: RateLimiterService,
    private userRateLimiterService: UserRateLimiterService,
  ) { }

  private async verifyRecaptcha(token: string, secretKey: string): Promise<boolean> {
    const verifyUrl = 'https://www.google.com/recaptcha/api/siteverify';
    const minimumScore = 0.5; // Untuk reCAPTCHA v3

    try {
      const params = new URLSearchParams();
      params.append('secret', secretKey);
      params.append('response', token);

      const response = await fetch(verifyUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString()
      });

      const result = await response.json();

      // Untuk reCAPTCHA v2
      if (result.success) {
        return true;
      }

      // Untuk reCAPTCHA v3 - periksa score juga
      if (result.success && result.score !== undefined) {
        if (result.score >= minimumScore) {
          return true;
        } else {
          logger.warn(`reCAPTCHA score too low: ${result.score}`);
          return false;
        }
      }

      logger.warn(`reCAPTCHA response: ${JSON.stringify(result)}`);
      return false;

    } catch (error) {
      logger.error('Error verifying reCAPTCHA', error);
      return false;
    }
  }

  async signIn(data: LoginDto, @Req() req?: Request): Promise<any> {
    const userIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] as string || '';

    try {
      const environment = process.env.ENVIRONMENT || 'prod';
      const user = await this.usersService.findEmail(data.email);

      if (environment !== 'dev') {
        const { recaptchaToken } = data;

        const secretKey = process.env.SECRET_KEY_RECAPTCHA || '';
        if (!secretKey) {
          throw new Error('reCAPTCHA secret key is not configured');
        }

        const isRecaptchaValid = await this.verifyRecaptcha(recaptchaToken, secretKey);

        if (!isRecaptchaValid) {
          throw new UnauthorizedException('Invalid reCAPTCHA verification');
        }

        // if (data.secret !== secretKey || !data.secret) {
        //   await this.logFailedAttempt(userIp, data.email, null, userAgent, 'Invalid secret key');
        //   throw new UnauthorizedException('Invalid secret key');
        // }

        // ===== 1. RATE LIMITING CHECKS =====

        // Check IP-based rate limiting
        const ipLimited = await this.rateLimiterService.checkIpRateLimit(userIp);
        if (ipLimited) {
          await this.logFailedAttempt(userIp, data.email, null, userAgent, 'IP rate limit exceeded');
          throw new UnauthorizedException('Too many requests from this IP. Please try again later.');
        }

        // ===== 2. USER EXISTENCE CHECK =====
        // const user = await this.usersService.findEmail(data.email);

        // ===== 3. USER ACCOUNT RATE LIMITING =====
        // Check if user account is locked
        const userLocked = await this.userRateLimiterService.isUserLocked(data.email);
        if (userLocked.locked) {
          await this.logFailedAttempt(userIp, data.email, user.id, userAgent, 'Account locked');
          throw new UnauthorizedException(`Account is temporarily locked until ${userLocked.lockedUntil}`);
        }

        // Check user-specific rate limiting
        const userLimited = await this.userRateLimiterService.checkUserRateLimit(data.email);
        if (userLimited) {
          await this.userRateLimiterService.lockUser(data.email);
          await this.logFailedAttempt(userIp, data.email, user.id, userAgent, 'Too many failed attempts - account locked');
          throw new UnauthorizedException('Too many failed attempts. Account is now locked.');
        }
      }

      // ===== 2. USER EXISTENCE CHECK =====
      // const user = await this.usersService.findEmail(data.email);
      if (!user) {
        await this.logFailedAttempt(userIp, data.email, null, userAgent, 'User not found');
        throw new UnauthorizedException('Email/Password is incorrect');
      }

      // ===== 4. USER STATUS CHECKS =====
      if (user.deleted_at) {
        await this.logFailedAttempt(userIp, data.email, user.id, userAgent, 'User deleted');
        throw new UnauthorizedException('User has been deleted');
      }

      if (user.isActive === false) {
        await this.logFailedAttempt(userIp, data.email, user.id, userAgent, 'User inactive');
        throw new UnauthorizedException('User is not active');
      }

      // ===== 5. PASSWORD VALIDATION =====
      if (!(await bcrypt.compare(data.password, user.password))) {
        await this.logFailedAttempt(userIp, data.email, user.id, userAgent, 'Invalid password');

        // Increment failed attempts counter
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedAttempts: { increment: 1 },
            lastFailedLogin: new Date(),
          },
        });

        throw new UnauthorizedException('Email/Password is incorrect');
      }

      // ===== 6. SUCCESSFUL LOGIN - RESET COUNTERS =====

      // Reset failed attempts counter on successful login
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedAttempts: 0,
          lastFailedLogin: null,
          lockedUntil: null,
        },
      });

      // Log successful login attempt
      await this.logSuccessfulAttempt(userIp, data.email, user.id, userAgent);

      // ===== 7. SINGLE DEVICE LOGIN - INVALIDATE EXISTING TOKENS =====

      // Hapus semua token yang masih valid untuk user ini (logout dari device lain)
      await this.prisma.jWTToken.deleteMany({
        where: {
          userId: user.id,
          validUntil: {
            gt: new Date(), // Hanya hapus token yang belum expired
          },
        },
      });

      // Log aktivitas invalidasi token untuk keamanan
      await this.prisma.logs.create({
        data: {
          item_type: 'security',
          userId: user.id,
          action_type: `Previous sessions invalidated - login from new device (IP: ${userIp})`,
        },
      });

      // ===== 8. GENERATE TOKEN AND PERMISSIONS =====

      const { password, ...result } = user;

      const permission_role = await this.prisma.permission.findMany({
        where: { roleId: result.role },
      });

      const permission_per_user = await this.prisma.permissionsPerUser.findMany({
        where: { userId: result.id },
      });

      const allPermissions = [...permission_role, ...permission_per_user];

      const permissionMap = allPermissions.reduce(
        (acc: Record<string, Set<string>>, item: { module: string; actions: string | string[] }) => {
          const { module, actions } = item;

          if (!acc[module]) {
            acc[module] = new Set();
          }

          if (typeof actions === 'string') {
            actions.split(',').forEach((action) => acc[module].add(action));
          } else if (Array.isArray(actions)) {
            actions.forEach((action) => acc[module].add(action));
          }

          return acc;
        },
        {},
      );

      const permissions = Object.entries(permissionMap).map(([module, actions]) => ({
        module,
        actions: Array.from(actions),
      }));

      let department = null;
      if (result.department_id) {
        department = await this.prisma.mD_Owner.findUnique({
          where: { id: result.department_id },
          include: { parent: true },
        });
      }

      const payload = {
        name: result.name,
        user_id: result.id,
        email: result.email,
        roleId: result.role,
        roleName: result.Role?.name,
        permission: permissions,
        phone: result.phone || null,
        department: department || null,
      };

      const expiresIn = process.env.EXP_JWT_ACCESS || '1h';
      const validUntil = new Date(Date.now() + ms(expiresIn));

      const token = await this.jwtService.signAsync(payload);

      await this.prisma.jWTToken.create({
        data: {
          userId: user.id,
          roleId: user.role,
          token,
          validUntil,
        },
      });

      const userWithRoleName = { ...result, roleName: payload.roleName };
      const { Role, ...resultWithoutRole } = userWithRoleName;

      // Log system activity
      await this.prisma.logs.create({
        data: {
          item_type: 'system',
          userId: user.id,
          action_type: `login from ip: ${userIp}`,
        },
      });

      return {
        status: 'true',
        access_token: token,
        user: resultWithoutRole,
      };

    } catch (error) {
      // Jika error belum dilog sebelumnya, log di sini
      if (!error.message.includes('rate limit') && !error.message.includes('locked')) {
        await this.logFailedAttempt(userIp, data.email, null, userAgent, error.message);
      }
      throw error;
    }
  }

  // ===== HELPER METHODS =====

  private async logFailedAttempt(
    ip: string,
    email: string,
    userId: number | null,
    userAgent: string,
    errorMessage: string,
  ): Promise<void> {
    await this.prisma.loginAttempts.create({
      data: {
        ip,
        email,
        userId,
        userAgent,
        attemptedAt: new Date(),
        success: false,
        errorMessage,
      },
    });
  }

  private async logSuccessfulAttempt(
    ip: string,
    email: string,
    userId: number,
    userAgent: string,
  ): Promise<void> {
    await this.prisma.loginAttempts.create({
      data: {
        ip,
        email,
        userId,
        userAgent,
        attemptedAt: new Date(),
        success: true,
      },
    });
  }


  // async validateUser(username: string, pass: string): Promise<any> {
  //   const user = await this.usersService.findUsername(username);
  //   if (user && user.password === pass) {
  //     // eslint-disable-next-line @typescript-eslint/no-unused-vars
  //     const { password, ...result } = user;
  //     return result;
  //   }
  //   return null;
  // }

  async checkToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET,
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.user_id },
        select: { id: true, email: true, isActive: true }
      });

      if (!user || !user.isActive) {
        return { valid: false, message: 'User not found or inactive' };
      }

      return {
        valid: true,
        user: {
          id: user.id,
          email: user.email
        },
        payload
      };
    } catch (error) {
      return {
        valid: false,
        message: error.message || 'Invalid token'
      };
    }
  }

}
