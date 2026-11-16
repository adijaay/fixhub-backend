import { FileInterceptor } from '@nestjs/platform-express';
import { AuthService } from './auth.service';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { Response } from 'express';
import { multerConfig } from 'multer.config';
import { CreateUserDto } from 'src/users/dto';
import { UsersService } from 'src/users/users.service';
import { LoginDto, ForgotPasswordDto, ResetPasswordDto } from './dto';
import { RequestClaimDto } from './dto/request-claim.dto';
import { VerifyClaimDto } from './dto/verify-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { Request } from 'express';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private readonly usersService: UsersService,
  ) { }

  @Get()
  getHello() {
    return 'Auth!';
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() loginDto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (!loginDto.email || !loginDto.password) {
      throw new BadRequestException('Email and password are required');
    }

    try {
      const data = await this.authService.signIn(loginDto, req);

      // Set httpOnly cookie for secure token storage
      const isDev = process.env.ENVIRONMENT === 'dev';
      res.cookie('access_token', data.access_token, {
        httpOnly: true,
        secure: isDev ? false : true,
        sameSite: isDev ? 'lax' : 'lax',
        path: '/',
        maxAge: 8 * 60 * 60 * 1000, // 8 hours
      });

      return data;
    } catch (error) {
      // Log the real error for debugging
      console.error('Login error:', error.message);
      // Re-throw UnauthorizedException and BadRequestException as-is
      if (error instanceof UnauthorizedException || error instanceof BadRequestException) {
        throw error;
      }
      // Generic error message for unexpected errors
      throw new UnauthorizedException(error.message || 'Invalid credentials');
    }
  }

  // @Post('register')
  // @UseInterceptors(
  //   FileInterceptor('image', {
  //     storage: multerConfig.img,
  //     fileFilter: multerConfig.imageFilter,
  //     limits: { fileSize: UploadConstantKey.fileSizeImage },
  //   }),
  // )
  // async store(
  //   @Body(new ValidationPipe()) data: CreateUserDto,
  //   @UploadedFile() image: Express.Multer.File,
  // ) {
  //   if (!image) {
  //     throw new BadRequestException('image is required');
  //   }
  //   // console.log('image: ', image);
  //   // return;
  //   try {
  //     const user = await this.usersService.create(data, image);

  //     return user;
  //   } catch (error) {
  //     return {
  //       statusCode: 500,
  //       message: 'Error creating user',
  //       error: error.message,
  //     };
  //   }
  // }

  @HttpCode(HttpStatus.OK)
  @Post('check-token')
  async checkToken(@Headers('authorization') authorization: string) {
    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw new BadRequestException(
        'Authorization header with Bearer token is required',
      );
    }

    const token = authorization.split(' ')[1];

    try {
      const result = await this.authService.checkToken(token);

      if (result.valid) {
        return {
          statusCode: 200,
          message: 'Token is valid',
          data: result,
        };
      }

      // Return 401 untuk invalid token
      return {
        statusCode: 401,
        message: result.message || 'Token is invalid',
        data: { valid: false }
      };
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  async forgotPassword(@Body(new ValidationPipe()) data: ForgotPasswordDto, @Req() req: Request) {
    try {
      const result = await this.authService.forgotPassword(data, req);
      return result;
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  async resetPassword(@Body(new ValidationPipe()) data: ResetPasswordDto, @Req() req: Request) {
    try {
      const result = await this.authService.resetPassword(data, req);
      return result;
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('request-claim')
  async requestClaim(@Body(new ValidationPipe()) data: RequestClaimDto, @Req() req: Request) {
    try {
      const result = await this.authService.requestClaim(data.np, req);
      return result;
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify-claim')
  async verifyClaim(@Body(new ValidationPipe()) data: VerifyClaimDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      const result = await this.authService.verifyClaim(data.np, data.code, req);

      // Set httpOnly cookie
      const isDev = process.env.ENVIRONMENT === 'dev';
      res.cookie('access_token', result.access_token, {
        httpOnly: true,
        secure: !isDev,
        sameSite: isDev ? 'none' : 'lax',
        path: '/',
        maxAge: 8 * 60 * 60 * 1000,
      });

      return result;
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('update-claim')
  @UseGuards(JwtAuthGuard)
  async updateClaim(@Body(new ValidationPipe()) data: UpdateClaimDto, @Req() req: Request) {
    try {
      const userId = (req as any).user?.user_id;
      if (!userId) {
        throw new UnauthorizedException('User not authenticated');
      }
      const result = await this.authService.updateClaim(userId, data.email, data.password, data.confirmPassword);
      return result;
    } catch (error) {
      throw new BadRequestException(error.message);
    }
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = (req as any).cookies?.access_token;
    if (token) {
      await this.authService.invalidateToken(token);
    }
    res.clearCookie('access_token', { path: '/' });
    return { success: true };
  }

  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @UseGuards(JwtAuthGuard)
  async refreshToken(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const userId = (req as any).user?.user_id;
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    const result = await this.authService.refreshToken(userId);

    // Set new httpOnly cookie
    const isDev = process.env.ENVIRONMENT === 'dev';
    res.cookie('access_token', result.access_token, {
      httpOnly: true,
      secure: isDev ? false : true,
      sameSite: isDev ? 'lax' : 'lax',
      path: '/',
      maxAge: 8 * 60 * 60 * 1000,
    });

    return result;
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: Request) {
    // JwtAuthGuard already validated token and populated req.user
    return (req as any).user;
  }
}
