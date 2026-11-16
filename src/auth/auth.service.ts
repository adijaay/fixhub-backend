import { Injectable, Req, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Request } from 'express';
import * as ms from 'ms';
import { randomBytes } from 'crypto';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { EmailService } from 'src/utils';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RateLimiterService } from 'src/utils/rate-limit-auth/rate-limiter.service';
import { UserRateLimiterService } from 'src/utils/rate-limit-auth/user-rate-limiter.service';
import { logger } from 'src/utils';
import { SettingConstantKey } from 'src/constants/settings.constant';

@Injectable()
export class AuthService {
  // Untuk testing sementara: hanya izinkan IP 10.10.52.47
  // private readonly officeAllowedIps = '10.10.52.48/32';
  private readonly officeAllowedIps = '10.10.0.0/16';

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private prisma: PrismaService,
    private emailService: EmailService,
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
    // Use req.ip which respects trust proxy setting (prevents IP spoofing)
    const userIp = req?.ip || req?.socket?.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] as string || '';

    try {
      const user = await this.usersService.findEmail(data.email);

      // Security controls - only in production
      if (process.env.ENVIRONMENT !== 'dev') {
        const { recaptchaToken } = data;

        const secretKey = process.env.SECRET_KEY_RECAPTCHA || '';
        if (!secretKey) {
          throw new Error('reCAPTCHA secret key is not configured');
        }

        const isRecaptchaValid = await this.verifyRecaptcha(recaptchaToken, secretKey);

        if (!isRecaptchaValid) {
          throw new UnauthorizedException('Invalid reCAPTCHA verification');
        }
      }

      // ===== 1. RATE LIMITING CHECKS =====

      // Check IP-based rate limiting
      const ipLimited = await this.rateLimiterService.checkIpRateLimit(userIp);
      if (ipLimited) {
        await this.logFailedAttempt(userIp, data.email, null, userAgent, 'IP rate limit exceeded');
        throw new UnauthorizedException('Too many login attempts from this device. Please try again later.');
      }

      // ===== 2. USER ACCOUNT RATE LIMITING =====
      // Check if user account is locked
      const userLocked = await this.userRateLimiterService.isUserLocked(data.email);
      if (userLocked.locked) {
        await this.logFailedAttempt(userIp, data.email, user?.id, userAgent, 'Account locked');
        throw new UnauthorizedException('Account is locked due to too many failed login attempts. Please contact admin to unlock.');
      }

      // Check user-specific rate limiting
      const userLimited = await this.userRateLimiterService.checkUserRateLimit(data.email);
      if (userLimited) {
        await this.userRateLimiterService.lockUser(data.email);
        await this.logFailedAttempt(userIp, data.email, user?.id, userAgent, 'Too many failed attempts - account locked');
        throw new UnauthorizedException('Account is locked due to too many failed login attempts. Please contact admin to unlock.');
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
        },
      });

      // Log aktivitas invalidasi token untuk keamanan
      // await this.prisma.logs.create({
      //   data: {
      //     item_type: 'security',
      //     userId: user.id,
      //     action_type: `Previous sessions invalidated - login from new device (IP: ${userIp})`,
      //   },
      // });

      // ===== 8. GENERATE TOKEN AND PERMISSIONS =====

      const { password, ...result } = user;

      // Handle users without a role assigned
      if (!result.role) {
        console.warn(`User ${result.email} has no role assigned. Login denied.`);
        throw new UnauthorizedException('User has no role assigned. Please contact admin.');
      }

      const permission_role = await this.prisma.permission.findMany({
        where: { roleId: result.role },
      }).catch((err) => {
        console.error('Permission query failed for roleId:', result.role, err.message);
        return [];
      });

      const permission_per_user = await this.prisma.permissionsPerUser.findMany({
        where: { userId: result.id },
      }).catch((err) => {
        console.error('Permission per user query failed for userId:', result.id, err.message);
        return [];
      });

      const allPermissions = [...permission_role, ...permission_per_user];

      const permissionMap: Record<string, Set<string>> = allPermissions.reduce(
        (acc, item: { module: string; actions: string | string[] | null }) => {
          const { module, actions } = item;

          if (!acc[module]) {
            acc[module] = new Set();
          }

          if (typeof actions === 'string' && actions) {
            actions.split(',').forEach((action) => acc[module].add(action));
          } else if (Array.isArray(actions)) {
            actions.forEach((action) => acc[module].add(action));
          }

          return acc;
        },
        {} as Record<string, Set<string>>,
      );

      const permissions = Object.entries(permissionMap).map(([module, actionsSet]) => ({
        module,
        actions: Array.from(actionsSet),
      }));

      let department = null;
      if (result.department_id) {
        department = await this.prisma.mD_Owner.findUnique({
          where: { id: result.department_id },
          include: { parent: true },
        });
      }

      const payload = {
        user_id: result.id,
        roleId: result.role,
        permission: permissions,
        tokenVersion: result.tokenVersion ?? 0,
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

      const { Role, ...resultWithoutRole } = result;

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
        user: {
          ...resultWithoutRole,
          roleName: Role?.name ?? null,
          department_id: result.department_id,
          department_name: department?.name ?? null,
        },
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

  async invalidateToken(token: string): Promise<void> {
    await this.prisma.jWTToken.deleteMany({ where: { token } });
  }

  async refreshToken(userId: number): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        Role: {
          include: {
            permissions: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    // Get fresh permissions
    const permissions = await this.prisma.permission.findMany({
      where: { roleId: user.role },
    });

    const payload = {
      user_id: user.id,
      roleId: user.role,
      permission: permissions,
      tokenVersion: user.tokenVersion ?? 0,
    };

    const expiresIn = process.env.EXP_JWT_ACCESS || '1h';
    const validUntil = new Date(Date.now() + ms(expiresIn));

    const token = await this.jwtService.signAsync(payload);

    // Delete existing tokens (single device)
    await this.prisma.jWTToken.deleteMany({ where: { userId: user.id } });

    await this.prisma.jWTToken.create({
      data: {
        userId: user.id,
        roleId: user.role,
        token,
        validUntil,
      },
    });

    return { access_token: token };
  }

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
        }
      };
    } catch (error) {
      return {
        valid: false,
        message: error.message || 'Invalid token'
      };
    }
  }

  /**
   * Generate reset password token (tanpa email)
   * Returns token yang harus diberikan kepada user
   */
  async forgotPassword(data: ForgotPasswordDto, req?: Request) {
    try {
      const userIp = (req?.headers['x-forwarded-for'] as string) || req?.socket?.remoteAddress || 'unknown';
      const userAgent = req?.headers['user-agent'] as string || '';

      // Office IP allowlist (hardcoded in service)
      const allowedList = this.officeAllowedIps;

      if (!this.isIpAllowed(userIp, allowedList)) {
        await this.prisma.logs.create({
          data: {
            item_type: 'security',
            userId: null,
            action_type: 'Forgot-password access from disallowed IP: ' + userIp,
          },
        });
        throw new BadRequestException('Endpoint hanya bisa diakses dari jaringan kantor');
      }

      // IP rate limit: max 5 requests per 15 minutes
      const ipLimited = await this.rateLimiterService.checkIpRateLimit(userIp, 5, 15 * 60 * 1000);
      if (ipLimited) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        throw new BadRequestException('Too many requests from this IP. Please try again later.');
      }

      const user = await this.usersService.findEmail(data.email);

      // Generic response to prevent user enumeration
      const genericMessage = 'Jika email terdaftar, token reset password telah dikirim.';

      if (!user) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        return {
          statusCode: 200,
          message: genericMessage,
          data: { emailSent: false },
        };
      }

      if (!user.np || user.np !== data.np) {
        await this.rateLimiterService.logFailedAttempt(userIp, user.id);
        return {
          statusCode: 200,
          message: genericMessage,
          data: { emailSent: false },
        };
      }

      if (user.deleted_at) {
        await this.rateLimiterService.logFailedAttempt(userIp, user.id);
        return {
          statusCode: 200,
          message: genericMessage,
          data: { emailSent: false },
        };
      }

      // Optional: check user-specific rate limiting (protect against abuse per account)
      const userLimited = await this.userRateLimiterService.checkUserRateLimit(data.email);
      if (userLimited) {
        await this.prisma.logs.create({
          data: {
            item_type: 'security',
            userId: user.id,
            action_type: 'Too many forgot-password requests',
          },
        });
        throw new BadRequestException('Too many requests for this email. Please try again later.');
      }

      // Generate token acak (32 karakter)
      const token = this.generateResetToken();

      // Hapus token reset password yang lama (jika ada)
      await this.prisma.passwordReset.deleteMany({
        where: { userId: user.id },
      });

      // Buat record password reset baru
      // Token berlaku selama 30 menit
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      const resetRecord = await this.prisma.passwordReset.create({
        data: {
          userId: user.id,
          token,
          expiresAt,
        },
      });

      // Log aktivitas
      await this.prisma.logs.create({
        data: {
          item_type: 'security',
          userId: user.id,
          action_type: 'Request reset password',
        },
      });

      // ===== KIRIM EMAIL (OPSIONAL) =====
      const emailEnabled = await this.isEmailModeEnabled();
      if (emailEnabled && user.email) {
        const EmailName = process.env.EMAIL_NAME || 'FixHub PERURI';
        const subject = `Reset Password - ${EmailName}`;
        
        const bodyContent = `
          <h2 style="color:#0a2a5e;margin:0 0 16px;">Reset Password</h2>
          <p>Halo <strong>${user.name}</strong>,</p>
          <p>Kami menerima permintaan reset password untuk akun Anda dengan email <strong>${user.email}</strong>.</p>
          <p>Berikut adalah token reset password Anda:</p>
          <div style="background-color:#f0f4fa;border:1px dashed #4a6a9a;border-radius:8px;padding:16px;margin:20px 0;text-align:center;word-break:break-all;">
            <span style="font-family:'Courier New',monospace;font-size:18px;font-weight:bold;color:#0a2a5e;letter-spacing:2px;">${resetRecord.token}</span>
          </div>
          <p style="font-size:13px;color:#666;">
            <strong>Token ini berlaku selama 30 menit</strong> dan hanya bisa digunakan sekali.
            <br>Jika Anda tidak merasa meminta reset password, abaikan email ini.
          </p>
          <p>Silakan masukkan token di atas pada form reset password untuk melanjutkan.</p>
        `;

        // Kirim secara async, jangan blocking response
        this.emailService.sendMail(user.email, subject, bodyContent).catch((err) => {
          logger.error(`Failed to send forgot-password email to ${user.email}: ${err.message}`);
        });
      }

      // Never return token in response for security
      const responseData: any = {
        expiresAt: resetRecord.expiresAt,
        emailSent: emailEnabled,
      };

      if (emailEnabled) {
        responseData.emailNote = 'Jika email terdaftar, token reset password telah dikirim.';
      } else {
        responseData.note = 'Email tidak aktif. Hubungi administrator untuk reset password.';
      }

      return {
        statusCode: 200,
        message: 'Jika email terdaftar, token reset password telah dikirim.',
        data: responseData,
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Reset password menggunakan token
   */
  async resetPassword(data: ResetPasswordDto, req?: Request) {
    try {
      const userIp = (req?.headers['x-forwarded-for'] as string) || req?.socket?.remoteAddress || 'unknown';
      const userAgent = req?.headers['user-agent'] as string || '';

      // Office IP allowlist (hardcoded in service)
      const allowedList = this.officeAllowedIps; // comma-separated IPs or CIDRs
      if (!this.isIpAllowed(userIp, allowedList)) {
        await this.prisma.logs.create({
          data: {
            item_type: 'security',
            userId: null,
            action_type: 'Reset-password access from disallowed IP: ' + userIp,
          },
        });
        throw new BadRequestException('Endpoint hanya bisa diakses dari jaringan kantor');
      }

      // IP rate limit: max 5 reset attempts per 15 minutes
      const ipLimited = await this.rateLimiterService.checkIpRateLimit(userIp, 5, 15 * 60 * 1000);
      if (ipLimited) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        throw new BadRequestException('Too many requests from this IP. Please try again later.');
      }

      // Validasi password dan confirmPassword
      if (data.newPassword !== data.confirmPassword) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        throw new BadRequestException('Password dan konfirmasi password tidak cocok');
      }

      if (data.newPassword.length < 6) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        throw new BadRequestException('Password minimal 6 karakter');
      }

      // Cari reset token yang valid
      const resetRecord = await this.prisma.passwordReset.findUnique({
        where: { token: data.token },
        include: { user: true },
      });

      if (!resetRecord) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        throw new BadRequestException('Token tidak valid');
      }

      // Cek apakah token sudah expired
      if (new Date() > resetRecord.expiresAt) {
        // Hapus token yang expired
        await this.prisma.passwordReset.delete({
          where: { id: resetRecord.id },
        });
        await this.rateLimiterService.logFailedAttempt(userIp, resetRecord.userId);
        throw new BadRequestException('Token telah kadaluarsa');
      }

      // Cek apakah token sudah digunakan
      if (resetRecord.usedAt) {
        await this.rateLimiterService.logFailedAttempt(userIp, resetRecord.userId);
        throw new BadRequestException('Token ini sudah digunakan');
      }

      // Hash password baru
      const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12', 10);
      const hashedPassword = await bcrypt.hash(data.newPassword, saltRounds);

      // Update password user
      await this.prisma.user.update({
        where: { id: resetRecord.userId },
        data: {
          password: hashedPassword,
          failedAttempts: 0,
          lastFailedLogin: null,
          lockedUntil: null,
        },
      });

      // Mark token sebagai sudah digunakan
      await this.prisma.passwordReset.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      });

      // Invalidate semua JWT token yang ada (force login ulang)
      await this.prisma.jWTToken.deleteMany({
        where: { userId: resetRecord.userId },
      });

      // Log aktivitas
      await this.prisma.logs.create({
        data: {
          item_type: 'security',
          userId: resetRecord.userId,
          action_type: 'Reset password berhasil',
        },
      });

      // ===== KIRIM NOTIFIKASI EMAIL (OPSIONAL) =====
      const emailEnabled = await this.isEmailModeEnabled();
      if (emailEnabled && resetRecord.user.email) {
        const subject = 'Password Berhasil Direset - Fixhub Peruri';

        const bodyContent = `
          <h2 style="color:#0a2a5e;margin:0 0 16px;">Password Berhasil Direset</h2>
          <p>Halo <strong>${resetRecord.user.name}</strong>,</p>
          <p>Password akun Anda dengan email <strong>${resetRecord.user.email}</strong> telah berhasil direset.</p>
          <div style="background-color:#e8f5e9;border:1px solid #4caf50;border-radius:8px;padding:16px;margin:20px 0;">
            <p style="margin:0;color:#2e7d32;font-weight:bold;">✓ Password berhasil diperbarui</p>
          </div>
          <p>Silakan login menggunakan password baru Anda.</p>
          <p style="font-size:13px;color:#666;">
            Jika Anda tidak merasa melakukan reset password, segera hubungi administrator.
          </p>
        `;

        this.emailService.sendMail(resetRecord.user.email, subject, bodyContent).catch((err) => {
          logger.error(`Failed to send reset-password notification to ${resetRecord.user.email}: ${err.message}`);
        });
      }

      return {
        statusCode: 200,
        message: 'Password berhasil direset. Silakan login dengan password baru.',
        data: {
          userId: resetRecord.userId,
          email: resetRecord.user.email,
        },
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Request account claim - generate 6-digit code and send to user's email
   */
  async requestClaim(np: string, req?: Request) {
    try {
      const userIp = (req?.headers['x-forwarded-for'] as string) || req?.socket?.remoteAddress || 'unknown';

      // IP rate limit check (true = blocked)
      const ipBlocked = await this.rateLimiterService.checkIpRateLimit(userIp);
      if (ipBlocked) {
        throw new BadRequestException('Too many requests. Try again later');
      }

      // Find user by NP
      const user = await this.prisma.user.findUnique({ where: { np } });

      if (!user) {
        throw new BadRequestException('Employee number not found');
      }

      if (!user.isActive) {
        throw new BadRequestException('Account is not active');
      }

      if (user.deleted_at) {
        throw new BadRequestException('Account has been deleted');
      }

      if (!user.email) {
        throw new BadRequestException('No email registered for this account');
      }

      // Generate 6-digit code
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

      // Store code in user record
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          claimCode: code,
          claimCodeExpiresAt: expiresAt,
        },
      });

      // Send email with code
      const emailEnabled = await this.isEmailModeEnabled();
      if (emailEnabled) {
        const EmailName = process.env.EMAIL_NAME || 'CRMS PERURI';
        const subject = `Verification Code - ${EmailName}`;

        const bodyContent = `
          <h2 style="color:#0a2a5e;margin:0 0 16px;">Account Verification</h2>
          <p>Hello <strong>${user.name}</strong>,</p>
          <p>Your verification code for account claim:</p>
          <div style="background-color:#f0f4fa;border:1px dashed #4a6a9a;border-radius:8px;padding:16px;margin:20px 0;text-align:center;">
            <span style="font-family:'Courier New',monospace;font-size:24px;font-weight:bold;color:#0a2a5e;letter-spacing:4px;">${code}</span>
          </div>
          <p style="font-size:13px;color:#666;">
            <strong>This code is valid for 15 minutes.</strong>
            <br>If you did not request this, please ignore this email.
          </p>
        `;

        this.emailService.sendMail(user.email, subject, bodyContent).catch((err) => {
          logger.error(`Failed to send claim code email to ${user.email}: ${err.message}`);
        });
      }

      // Mask email for response
      const maskedEmail = user.email.replace(/^(.)(.+)(@.+)$/, '$1***$3');

      return {
        statusCode: 200,
        message: 'Verification code sent to your email',
        data: {
          emailHint: maskedEmail,
          expiresAt,
        },
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Verify claim code and auto-login user
   */
  async verifyClaim(np: string, code: string, req?: Request) {
    try {
      const userIp = (req?.headers['x-forwarded-for'] as string) || req?.socket?.remoteAddress || 'unknown';
      const userAgent = req?.headers['user-agent'] as string || '';

      // IP rate limit check (true = blocked)
      const ipBlocked = await this.rateLimiterService.checkIpRateLimit(userIp);
      if (ipBlocked) {
        throw new BadRequestException('Too many attempts. Try again later');
      }

      // Find user by NP
      const user = await this.prisma.user.findUnique({
        where: { np },
        include: { Role: true },
      });

      if (!user) {
        await this.rateLimiterService.logFailedAttempt(userIp);
        throw new BadRequestException('Employee number not found');
      }

      // Check if user is locked out (too many failed attempts)
      if (user.failedAttempts >= 5) {
        await this.rateLimiterService.logFailedAttempt(userIp, user.id);
        throw new BadRequestException('Too many failed attempts. Request a new code');
      }

      if (!user.claimCode || user.claimCode !== code) {
        // Increment failed attempts
        const newFailedAttempts = user.failedAttempts + 1;
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedAttempts: newFailedAttempts,
            lastFailedLogin: new Date(),
          },
        });
        await this.rateLimiterService.logFailedAttempt(userIp, user.id);

        // Clear claim code after 5 failed attempts
        if (newFailedAttempts >= 5) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: {
              claimCode: null,
              claimCodeExpiresAt: null,
            },
          });
          throw new BadRequestException('Too many failed attempts. Request a new code');
        }

        throw new BadRequestException('Invalid verification code');
      }

      if (!user.claimCodeExpiresAt || user.claimCodeExpiresAt < new Date()) {
        // Increment failed attempts for expired code too
        const newFailedAttempts = user.failedAttempts + 1;
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            failedAttempts: newFailedAttempts,
            lastFailedLogin: new Date(),
          },
        });
        await this.rateLimiterService.logFailedAttempt(userIp, user.id);

        // Clear claim code after 5 failed attempts
        if (newFailedAttempts >= 5) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: {
              claimCode: null,
              claimCodeExpiresAt: null,
            },
          });
          throw new BadRequestException('Too many failed attempts. Request a new code');
        }

        throw new BadRequestException('Verification code has expired');
      }

      // Clear claim code and reset failed attempts
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          claimCode: null,
          claimCodeExpiresAt: null,
          failedAttempts: 0,
          lastFailedLogin: null,
        },
      });

      // Generate JWT token (reuse login logic)
      const { password, ...result } = user;

      if (!result.role) {
        throw new UnauthorizedException('User has no role assigned. Please contact admin.');
      }

      const permission_role = await this.prisma.permission.findMany({
        where: { roleId: result.role },
      }).catch(() => []);

      const permission_per_user = await this.prisma.permissionsPerUser.findMany({
        where: { userId: result.id },
      }).catch(() => []);

      const allPermissions = [...permission_role, ...permission_per_user];

      const permissionMap: Record<string, Set<string>> = allPermissions.reduce(
        (acc, item: { module: string; actions: string | string[] | null }) => {
          const { module, actions } = item;
          if (!acc[module]) acc[module] = new Set();
          if (typeof actions === 'string' && actions) {
            actions.split(',').forEach((action) => acc[module].add(action));
          } else if (Array.isArray(actions)) {
            actions.forEach((action) => acc[module].add(action));
          }
          return acc;
        },
        {} as Record<string, Set<string>>,
      );

      const permissions = Object.entries(permissionMap).map(([module, actionsSet]) => ({
        module,
        actions: Array.from(actionsSet),
      }));

      let department = null;
      if (result.department_id) {
        department = await this.prisma.mD_Owner.findUnique({
          where: { id: result.department_id },
          include: { parent: true },
        });
      }

      const payload = {
        user_id: result.id,
        roleId: result.role,
        permission: permissions,
        tokenVersion: result.tokenVersion ?? 0,
      };

      const expiresIn = process.env.EXP_JWT_ACCESS || '1h';
      const validUntil = new Date(Date.now() + ms(expiresIn));

      const token = await this.jwtService.signAsync(payload);

      // Delete existing tokens (single device)
      await this.prisma.jWTToken.deleteMany({ where: { userId: user.id } });

      await this.prisma.jWTToken.create({
        data: {
          userId: user.id,
          roleId: user.role,
          token,
          validUntil,
        },
      });

      const { Role, ...resultWithoutRole } = result;

      // Log activity
      await this.prisma.logs.create({
        data: {
          item_type: 'system',
          userId: user.id,
          action_type: `account claim from ip: ${userIp}`,
        },
      });

      return {
        status: 'true',
        access_token: token,
        needsClaim: user.needsClaim,
        user: {
          ...resultWithoutRole,
          roleName: Role?.name ?? null,
          department_id: result.department_id,
          department_name: department?.name ?? null,
        },
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Update email and password after claim
   */
  async updateClaim(userId: number, email: string, password: string, confirmPassword: string) {
    try {
      // Validate password match
      if (password !== confirmPassword) {
        throw new BadRequestException('Password and confirm password do not match');
      }

      // Validate password strength
      if (password.length < 12) {
        throw new BadRequestException('Password must be at least 12 characters');
      }
      if (!/[A-Z]/.test(password)) {
        throw new BadRequestException('Password must contain at least one uppercase letter');
      }
      if (!/[a-z]/.test(password)) {
        throw new BadRequestException('Password must contain at least one lowercase letter');
      }
      if (!/\d/.test(password)) {
        throw new BadRequestException('Password must contain at least one number');
      }
      if (!/[^A-Za-z\d]/.test(password)) {
        throw new BadRequestException('Password must contain at least one special character');
      }

      // Check if email already exists
      const existingUser = await this.prisma.user.findUnique({ where: { email } });
      if (existingUser && existingUser.id !== userId) {
        throw new BadRequestException('Email already in use');
      }

      // Hash password
      const saltRounds = parseInt(process.env.SALT_ROUND || '12', 10);
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // Update user
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          email,
          password: hashedPassword,
          needsClaim: false,
        },
      });

      return {
        statusCode: 200,
        message: 'Email and password updated successfully',
      };
    } catch (error) {
      throw error;
    }
  }

  /**
 * Check apakah fitur email untuk reset password sedang aktif.
 * Cek dari tabel settings dengan key 'email_enabled'.
 * Jika value = 'true' maka email akan dikirim.
 * Jika tidak ada setting, default true agar aman.
 */
  private async isEmailModeEnabled(): Promise<boolean> {
    try {
      const setting = await this.prisma.settings.findFirst({
        where: { key: SettingConstantKey.emailEnabled },
      });
      // Jika tidak ada setting atau value bukan 'false', default aktif
      return setting ? setting.value === 'true' : true;
    } catch {
      return true; // default safe: kirim email
    }
  }

  /**
   * Generate random token untuk reset password
   */
  private generateResetToken(): string {
    return randomBytes(24).toString('hex');
  }

  /**
   * Check whether given IP is allowed by the hardcoded office allowlist.
   * Supports comma-separated list of IPs and CIDR ranges (IPv4).
   */
  private isIpAllowed(rawIp: string | undefined, allowedList?: string): boolean {
    if (!allowedList) return true; // no restriction configured
    if (!rawIp) return false;

    // normalize IP (x-forwarded-for may contain comma list)
    let ip = rawIp.split(',')[0].trim();
    // strip IPv6 prefix for IPv4 mapped addresses
    if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');

    const items = allowedList.split(',').map(s => s.trim()).filter(Boolean);
    for (const item of items) {
      if (item.includes('/')) {
        if (this.cidrContains(item, ip)) return true;
      } else {
        if (item === ip) return true;
      }
    }
    return false;
  }

  // Convert IPv4 string to 32-bit number
  private ipToLong(ip: string): number | null {
    const parts = ip.split('.');
    if (parts.length !== 4) return null;
    const nums = parts.map(p => parseInt(p, 10));
    if (nums.some(n => Number.isNaN(n) || n < 0 || n > 255)) return null;
    return ((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3];
  }

  // Check if IPv4 `ip` belongs to CIDR `cidr` (e.g., 192.168.1.0/24)
  private cidrContains(cidr: string, ip: string): boolean {
    const [range, bitsStr] = cidr.split('/');
    const bits = parseInt(bitsStr || '32', 10);
    if (Number.isNaN(bits) || bits < 0 || bits > 32) return false;
    const rangeLong = this.ipToLong(range);
    const ipLong = this.ipToLong(ip);
    if (rangeLong === null || ipLong === null) return false;
    const mask = bits === 0 ? 0 : (~((1 << (32 - bits)) - 1)) >>> 0;
    return (rangeLong & mask) === (ipLong & mask);
  }

}
