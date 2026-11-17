import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  MaxFileSizeValidator,
  NotFoundException,
  Param,
  ParseFilePipe,
  Post,
  Put,
  Query,
  Request,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import * as fs from 'fs';
import { createReadStream } from 'fs';
import { diskStorage } from 'multer';
import { multerConfig } from 'multer.config';
import { extname, resolve } from 'path';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { UpdateUserDto } from './dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpsertUserSkillsDto } from './dto/user-skills.dto';
import { ChangePasswordDto } from './permissions-users/dto/change-password.dto';
import { UsersService } from './users.service';
import { UpdateUseratSTODto } from './dto/update-sto.dto';
import { RateLimiterService } from 'src/utils/rate-limit-auth/rate-limiter.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private RateLimiterService: RateLimiterService
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('users', 'r')
  async findAll(@Body() data?: any) {
    try {
      const users = await this.usersService.findAll(data);
      return {
        statusCode: 200,
        message: 'Users fetched successfully',
        data: users,
      };
    } catch (error) {
      handleError(error, 'Error getting users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('sto')
  @Permission('users', 'r')
  async stoAll(@Body() data?: any) {
    try {
      const users = await this.usersService.allSto(data);
      return {
        statusCode: 200,
        message: 'Users fetched successfully',
        data: users,
      };
    } catch (error) {
      handleError(error, 'Error getting users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('users-minim')
  @Permission('users', 'r')
  async userMinim(@Body() data?: any) {
    try {
      const users = await this.usersService.userMinim(data);
      return {
        statusCode: 200,
        message: 'Users fetched successfully',
        data: users,
      };
    } catch (error) {
      handleError(error, 'Error getting users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('all')
  // @Permission('users', 'r')
  async optionAll(@Body() data?: any) {
    try {
      const users = await this.usersService.findAll(data);
      return {
        statusCode: 200,
        message: 'Users fetched successfully',
        data: users,
      };
    } catch (error) {
      handleError(error, 'Error getting users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: multerConfig.img,
      fileFilter: multerConfig.imageFilter,
      limits: { fileSize: UploadConstantKey.fileSizeImage },
    }),
  )
  @Permission('users', 'c')
  async store(
    @Body() data: CreateUserDto,
    @Request() req,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    // if (!image) {
    //   throw new BadRequestException('image is required');
    // }
    try {
      const currentUserId = req.user.user_id;
      const log = {
        item_type: Table.user,
        userId: currentUserId,
      };

      const user = await this.usersService.create(data, image, log);

      return {
        statusCode: 200,
        message: 'User created successfully',
        data: user,
      };
    } catch (error) {
      handleError(error, 'Error creating user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('users', 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      const userId = Number(id);
      const user = await this.usersService.findOne(userId);

      if (!user) {
        return {
          statusCode: 404,
          message: 'User not found',
        };
      }

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, role, positionId, department_id, ...rest } = user;

      return {
        statusCode: 200,
        message: 'User fetched successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error fetching user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('myprofile')
  async myProfile(@Request() req) {
    try {
      const userId = req.user.user_id;
      const user = await this.usersService.findOne(userId);
      if (!user) {
        return {
          statusCode: 404,
          message: 'User not found',
        };
      }
      user.image = await this.usersService.getImgUrl(user.image);

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, role, positionId, department_id, ...rest } = user;

      return {
        statusCode: 200,
        message: 'User fetched successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error fetching user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('users', 'u')
  @UseInterceptors(FileInterceptor('image', { storage: multerConfig.img }))
  async update(
    @Query('id') id: number,
    @Body() data: UpdateUserDto,
    @UploadedFile() image: Express.Multer.File,
    @Request() req,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      if (!data) {
        throw new BadRequestException('data is required');
      }

      const userId = Number(id);
      const user = await this.usersService.findOne(userId);
      if (!user) {
        return {
          statusCode: 404,
          message: 'User not found',
        };
      }

      const currentUserId = req.user.user_id;
      const { password: _, ...restUser } = user;

      const log = {
        item_id: userId,
        item_type: Table.user,
        old_value: restUser,
        userId: currentUserId,
      };

      const updatedUser = await this.usersService.update(
        userId,
        data,
        image,
        log,
      );

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: __, ...rest } = updatedUser;

      return {
        statusCode: 200,
        message: 'User updated successfully',
        data: rest,
      };
    } catch (error) {
      return handleError(error, 'Error updating user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('sto')
  @Permission('users', 'u')
  async updateFromSTO(
    @Query('id') id: number,
    @Body() data: UpdateUseratSTODto,
    @Request() req,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      if (!data) {
        throw new BadRequestException('data is required');
      }

      const userId = Number(id);
      const user = await this.usersService.findOne(userId);
      if (!user) {
        return {
          statusCode: 404,
          message: 'User not found',
        };
      }
      const currentUserId = req.user.user_id;

      const { password: _, ...restUser } = user;

      const log = {
        item_id: userId,
        item_type: Table.user,
        old_value: restUser,
        userId: currentUserId,
      };

      const updatedUser = await this.usersService.updateFromSTO(
        userId,
        data,
        log,
      );

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: __, ...rest } = updatedUser;

      return {
        statusCode: 200,
        message: 'User updated successfully',
        data: rest,
      };
    } catch (error) {
      return handleError(error, 'Error updating user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('/myprofile')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: multerConfig.img,
      fileFilter: multerConfig.imageFilter,
      limits: { fileSize: UploadConstantKey.fileSizeImage },
    }),
  )
  async updateMyProfile(
    @Body() data: UpdateUserDto,
    @UploadedFile() image: Express.Multer.File,
    @Request() req,
  ) {
    try {
      const id = Number(req.user.user_id);

      if (!id) {
        throw new BadRequestException('id is required');
      }

      if (!data) {
        throw new BadRequestException('data is required');
      }

      const userId = Number(id);
      const user = await this.usersService.findOne(userId);
      if (!user) {
        return {
          statusCode: 404,
          message: 'User not found',
        };
      }

      const { password: _, role, ...restUser } = user;
      const currentUserId = req.user.user_id;

      const log = {
        item_id: userId,
        item_type: Table.user,
        old_value: restUser,
        userId: currentUserId,
      };

      const updatedUser = await this.usersService.updateMyProfile(
        userId,
        data,
        image,
        log,
      );

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: __, ...rest } = updatedUser;

      return {
        statusCode: 200,
        message: 'Updated successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error updating user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('users', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }
      const userId = Number(id);
      const user = await this.usersService.findOne(userId);

      if (!user) {
        throw new NotFoundException('User #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...rest } = user;

      const log = {
        old_value: rest,
        item_type: Table.user,
        userId: currentUserId,
      };

      await this.usersService.remove(userId, log);

      return {
        statusCode: 200,
        message: 'User deleted successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error deleting user');
    }
  }

  @Get('/image/:filename')
  async getImage(@Param('filename') filename: string, @Res() res: Response) {
    if (!filename) {
      throw new BadRequestException('Filename is required');
    }

    const image = await this.usersService.findByFilepath(filename);

    if (!image) {
      throw new NotFoundException('Image not found');
    }

    // Path traversal protection
    const baseDir = resolve(process.cwd(), 'public', 'assets', 'img');
    const filePath = resolve(baseDir, filename);
    if (!filePath.startsWith(baseDir)) {
      throw new BadRequestException('Invalid filename');
    }

    const fileExists = fs.existsSync(filePath);
    if (!fileExists) {
      throw new NotFoundException('Image file not found');
    }

    const fileExt = extname(filename).toLowerCase();

    let contentType: string;

    switch (fileExt) {
      case '.jpg':
      case '.jpeg':
        contentType = 'image/jpeg';
        break;
      case '.png':
        contentType = 'image/png';
        break;
      case '.gif':
        contentType = 'image/gif';
        break;
      case '.bmp':
        contentType = 'image/bmp';
        break;
      case '.webp':
        contentType = 'image/webp';
        break;
      case '.svg':
        contentType = 'image/svg+xml';
        break;
      default:
        throw new NotFoundException('Unsupported image file type');
    }

    res.setHeader('Content-Type', contentType);
    // Sanitize filename to prevent header injection
    const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);

    const fileStream = createReadStream(filePath);
    return fileStream.pipe(res);
  }

  @UseGuards(JwtAuthGuard)
  @Put('/reactivate-deleted')
  @Permission('users', 'u')
  async reactivateDeleted(@Query('id') id: number, @Request() req: any) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }
      const userId = Number(id);
      const user = await this.usersService.findOne(userId);

      if (!user) {
        throw new NotFoundException('User #' + id + ' not found');
      }

      if (user.deleted_at === null) {
        throw new BadRequestException('User is already active');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.user,
        userId: currentUserId,
      };

      const result = await this.usersService.reactivate(userId, log);

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...rest } = result;

      return {
        statusCode: 200,
        message: 'User reactivated successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error reactivating user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('/reactivate-locked')
  @Permission('users', 'u')
  async reactivate(@Query('id') id: number, @Request() req: any) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }
      const userId = Number(id);
      const user = await this.usersService.findOne(userId);

      if (!user) {
        throw new NotFoundException('User #' + id + ' not found');
      }

      if (user.isActive === true) {
        throw new BadRequestException('User is already active');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.user,
        userId: currentUserId,
      };

      const result = await this.usersService.reactivate(userId, log);

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...rest } = result;

      return {
        statusCode: 200,
        message: 'User reactivated successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error reactivating user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('/update-status')
  @Permission('users', 'u')
  async updateStatus(
    @Query('id') id: number,
    @Body('isActive') isActive: boolean,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      if (isActive === undefined || isActive === null) {
        throw new BadRequestException('isActive is required');
      }

      const userId = Number(id);
      const user = await this.usersService.findOne(userId);

      if (!user) {
        throw new NotFoundException('User #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: userId,
        item_type: Table.user,
        old_value: { isActive: user.isActive },
        userId: currentUserId,
      };

      const result = await this.usersService.updateStatus(
        userId,
        isActive,
        log,
      );

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...rest } = result;

      return {
        statusCode: 200,
        message: 'User status updated successfully',
        data: rest,
      };
    } catch (error) {
      handleError(error, 'Error updating user status');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('/unlock')
  @Permission('users', 'u')
  async unlockUser(@Query('id') id: number, @Request() req: any) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      const userId = Number(id);
      const user = await this.usersService.findOne(userId);

      if (!user) {
        throw new NotFoundException('User #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: userId,
        item_type: Table.user,
        old_value: { lockedUntil: user.lockedUntil, failedAttempts: user.failedAttempts },
        userId: currentUserId,
      };

      const { user: unlockedUser, ipsToReset } = await this.usersService.unlockUser(userId, log);

      // Reset IP rate limits for IPs that failed login for this user
      let resetIps = 0;
      for (const ip of ipsToReset) {
        const result = await this.RateLimiterService.resetIp(ip);
        if (result.count > 0) resetIps++;
      }

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...rest } = unlockedUser;

      return {
        statusCode: 200,
        message: 'User unlocked successfully',
        data: rest,
        resetIps,
      };
    } catch (error) {
      return handleError(error, 'Error unlocking user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('/change-password')
  async changePassword(@Body() body: ChangePasswordDto, @Request() req: any) {
    try {
      const userId = Number(req.user.user_id);
      const { confirmPassword, newPassword, oldPassword } = body;

      if (newPassword !== confirmPassword) {
        throw new BadRequestException('Passwords do not match');
      }

      await this.usersService.changePassword(userId, newPassword, oldPassword);

      return {
        statusCode: 200,
        message: 'Password changed successfully',
      };
    } catch (error) {
      handleError(error, 'Error changing password');
    }
  }

  // @Post('upload-csv')
  // @UseInterceptors(
  //   FileInterceptor('file', {
  //     storage: diskStorage({
  //       destination: './uploads/csv',
  //       filename: (req, file, callback) => {
  //         const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
  //         callback(null, `users-${uniqueSuffix}.csv`);
  //       },
  //     }),
  //     fileFilter: (req, file, callback) => {
  //       if (file.mimetype !== 'text/csv') {
  //         return callback(new BadRequestException('Only CSV files are allowed'), false);
  //       }
  //       callback(null, true);
  //     },
  //   }),
  // )
  // async uploadUsersCsv(
  //   @UploadedFile(
  //     new ParseFilePipe({
  //       validators: [
  //         new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
  //         new FileTypeValidator({ fileType: 'text/csv' }),
  //       ],
  //     }),
  //   )
  //   file: Express.Multer.File,
  // ) {
  //   if (!file) {
  //     throw new BadRequestException('Please upload a CSV file');
  //   }

  //   try {
  //     const result = await this.usersService.processUsersCsv(file.path);
  //     return {
  //       message: 'CSV processed successfully',
  //       ...result,
  //     };
  //   } catch (error) {
  //     throw new BadRequestException(`Failed to process CSV: ${error.message}`);
  //   }
  // }

  @UseGuards(JwtAuthGuard)
  @Post('upload-xlsx')
  @Permission('users', 'x')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/xlsx',
        filename: (req, file, callback) => {
          const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          callback(null, `users-${uniqueSuffix}.xlsx`);
        },
      }),
      fileFilter: (req, file, callback) => {
        const allowedMimeTypes = [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel'
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
          return callback(new BadRequestException('Only XLSX files are allowed'), false);
        }
        callback(null, true);
      },
    }),
  )
  async uploadUsersXlsx(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }), // 10MB
        ],
      }),
    )
    file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload an XLSX file');
    }
    const currentUserId = req.user.user_id;

    const log = {
      userId: currentUserId,
    };

    try {
      const result = await this.usersService.processUsersXlsx(file.path, log);
      return {
        message: 'XLSX processed successfully',
        filename: file.originalname,
        ...result,
      };
    } catch (error) {
      throw new BadRequestException(`Failed to process XLSX: ${error.message}`);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('users', 'x')
  @Post('reset-rate-limit-ip')
  async resetRateLimitIp(@Body() body: { ip?: string, all?: boolean }) {
    if (body.all) {
      const result = await this.RateLimiterService.resetAll();
      return {
        message: `Rate limit for ${result.count} IP(s) reset successfully`,
      };
    }

    if (body.ip) {
      const ip = body.ip;
      const result = await this.RateLimiterService.resetIp(ip);
      if (result.count === 0) {
        throw new NotFoundException('No rate limit data found for the specified IP');
      }
      return {
        message: `Rate limit for IP ${ip} reset successfully`,
      };
    }

    throw new BadRequestException('IP parameter or "all" flag required');
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload-cv/:userId')
  @Permission('users', 'u')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async uploadCV(
    @Param('userId') userId: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: UploadConstantKey.fileSizeDocument }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const currentUserId = req.user.user_id;

    // IDOR protection: only allow self-upload or admin
    if (currentUserId !== Number(userId) && req.user.roleId !== 1) {
      throw new BadRequestException('You can only upload documents for yourself');
    }

    const log = {
      item_type: Table.user,
      userId: currentUserId,
    };

    try {
      const result = await this.usersService.uploadUserDocument(
        Number(userId),
        file,
        'CV',
        log,
      );

      return {
        statusCode: 200,
        message: 'CV uploaded successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error uploading CV');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload-ijazah/:userId')
  @Permission('users', 'u')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async uploadIjazah(
    @Param('userId') userId: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: UploadConstantKey.fileSizeDocument }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const currentUserId = req.user.user_id;

    // IDOR protection: only allow self-upload or admin
    if (currentUserId !== Number(userId) && req.user.roleId !== 1) {
      throw new BadRequestException('You can only upload documents for yourself');
    }

    const log = {
      item_type: Table.user,
      userId: currentUserId,
    };

    try {
      const result = await this.usersService.uploadUserDocument(
        Number(userId),
        file,
        'IJAZAH',
        log,
      );

      return {
        statusCode: 200,
        message: 'Ijazah uploaded successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error uploading ijazah');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload-sertifikat/:userId')
  @Permission('users', 'u')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async uploadSertifikat(
    @Param('userId') userId: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: UploadConstantKey.fileSizeDocument }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const currentUserId = req.user.user_id;

    // IDOR protection: only allow self-upload or admin
    if (currentUserId !== Number(userId) && req.user.roleId !== 1) {
      throw new BadRequestException('You can only upload documents for yourself');
    }

    const log = {
      item_type: Table.user,
      userId: currentUserId,
    };

    try {
      const result = await this.usersService.uploadUserDocument(
        Number(userId),
        file,
        'SERTIFIKAT',
        log,
      );

      return {
        statusCode: 200,
        message: 'Sertifikat uploaded successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error uploading sertifikat');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload-sk/:userId')
  @Permission('users', 'u')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async uploadSK(
    @Param('userId') userId: number,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: UploadConstantKey.fileSizeDocument }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Request() req,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const currentUserId = req.user.user_id;

    // IDOR protection: only allow self-upload or admin
    if (currentUserId !== Number(userId) && req.user.roleId !== 1) {
      throw new BadRequestException('You can only upload documents for yourself');
    }

    const log = {
      item_type: Table.user,
      userId: currentUserId,
    };

    try {
      const result = await this.usersService.uploadUserDocument(
        Number(userId),
        file,
        'SK',
        log,
      );

      return {
        statusCode: 200,
        message: 'SK uploaded successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error uploading SK');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('documents/:userId')
  @Permission('users', 'r')
  async getUserDocuments(@Param('userId') userId: number) {
    try {
      const documents = await this.usersService.getUserDocuments(Number(userId));

      return {
        statusCode: 200,
        message: 'User documents fetched successfully',
        data: documents,
      };
    } catch (error) {
      handleError(error, 'Error fetching user documents');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('document/download/:filename')
  @Permission('users', 'r')
  async downloadUserDocument(
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    try {
      if (!filename) {
        throw new BadRequestException('Filename is required');
      }

      // Path traversal protection
      const baseDir = resolve(process.cwd(), 'public', 'assets', 'documents');
      const filePath = resolve(baseDir, filename);
      if (!filePath.startsWith(baseDir)) {
        throw new BadRequestException('Invalid filename');
      }

      const fileExists = fs.existsSync(filePath);
      if (!fileExists) {
        throw new NotFoundException('File not found');
      }

      const fileExt = extname(filename).toLowerCase();
      let contentType: string;

      switch (fileExt) {
        case '.pdf':
          contentType = 'application/pdf';
          break;
        case '.doc':
        case '.docx':
          contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
          break;
        case '.xls':
        case '.xlsx':
          contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
          break;
        case '.ppt':
        case '.pptx':
          contentType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
          break;
        case '.txt':
          contentType = 'text/plain';
          break;
        default:
          throw new NotFoundException('Unsupported file type');
      }

      res.setHeader('Content-Type', contentType);
      // Sanitize filename to prevent header injection
      const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);

      const fileStream = createReadStream(filePath);
      return fileStream.pipe(res);
    } catch (error) {
      handleError(error, 'Error downloading document');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete('document/:documentId')
  @Permission('users', 'd')
  async deleteUserDocument(
    @Param('documentId') documentId: number,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const log = {
        item_type: Table.user,
        userId: currentUserId,
      };

      await this.usersService.deleteUserDocument(Number(documentId), log);

      return {
        statusCode: 200,
        message: 'Document deleted successfully',
      };
    } catch (error) {
      handleError(error, 'Error deleting document');
    }
  }

  // User Skills Management
  @UseGuards(JwtAuthGuard)
  @Get('skills/:userId')
  @Permission('users', 'r')
  async getUserSkills(@Param('userId') userId: number) {
    try {
      const skills = await this.usersService.getUserSkills(Number(userId));
      return {
        statusCode: 200,
        message: 'User skills retrieved successfully',
        data: skills,
      };
    } catch (error) {
      handleError(error, 'Error fetching user skills');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('skills/store')
  @Permission('users', 'u')
  async upsertUserSkills(@Body() data: UpsertUserSkillsDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;
      const log = {
        item_type: Table.user,
        userId: currentUserId,
      };

      const skills = await this.usersService.upsertUserSkills(
        Number(data.userId),
        data.skills
      );

      return {
        statusCode: 200,
        message: 'User skills updated successfully',
        data: skills,
      };
    } catch (error) {
      handleError(error, 'Error updating user skills');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete('skills/:userId')
  @Permission('users', 'u')
  async removeUserSkill(
    @Param('userId') userId: number,
    @Query('skillId') skillId: number,
  ) {
    try {
      await this.usersService.removeUserSkill(Number(userId), Number(skillId));
      return {
        statusCode: 200,
        message: 'User skill removed successfully',
      };
    } catch (error) {
      handleError(error, 'Error removing user skill');
    }
  }
}
