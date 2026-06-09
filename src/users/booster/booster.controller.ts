import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { BoosterService } from './booster.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { CreateUserBoosterDto } from './dto/create-booster.dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { Table } from 'src/constants';
import { UpdateUserBoosterDto } from './dto/update-booster.dto';

@Controller('users/booster')
export class BoosterController {
  constructor(private readonly boosterService: BoosterService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.users, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.boosterService.findAll(data);

      return {
        statusCode: 200,
        message: 'User Booster retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching User Booster');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.users, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const result = await this.boosterService.findOne(id);

      return {
        statusCode: 200,
        message: 'User Booster retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching User Booster');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 5, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @HttpCode(201)
  @Permission(ModuleConstantKey.users, 'c')
  async create(@Body() data: CreateUserBoosterDto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: 'users_Booster',
      userId: currentUserId,
    };

    try {
      const result = await this.boosterService.create(data, documents, log);

      return {
        statusCode: 201,
        message: 'User Booster created successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error creating User Booster');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.users, 'u')
  @Put()
  @UseInterceptors(
    FilesInterceptor('documents', 5, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async update(
    @Query('id') id: number,
    @Body() data: UpdateUserBoosterDto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    const currentUserId = req.user.user_id;
    const exist = await this.boosterService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`User booster with ID ${id} not found`);
    }

    try {
      const log = {
        item_id: id,
        item_type: Table.userBoosters,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.boosterService.update(id, data, documents, log);

      return {
        statusCode: 200,
        message: 'User booster updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating User booster');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.users, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.boosterService.findOne(id);

      if (!exist) {
        throw new NotFoundException('User booster #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.userBoosters,
        userId: currentUserId,
      };

      const result = await this.boosterService.delete(id, log);

      return {
        statusCode: 200,
        message: 'User booster #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting User booster');
    }
  }
}
