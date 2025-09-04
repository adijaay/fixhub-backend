import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Request,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { multerConfig } from 'multer.config';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { AtsService } from './ats.service';
import { CreateAtsDto } from './dto/create-ats.dto';
import { UpdateATSDTO } from './dto/update-ats.dto';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('assets/ats')
export class AtsController {
  constructor(private readonly atsService: AtsService) { }

  // @Get('test')
  // async testt() {
  //   return this.atsService.getRAbContentExpiringInDays(7);
  // }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.ats, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.atsService.findAll(data);

      return {
        statusCode: 200,
        message: 'ATS retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting ATS');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.ats, 'r')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    try {
      const ats = await this.atsService.findOne(id);

      if (!ats) {
        throw new NotFoundException(`ATS with ID ${id} not found`);
      }
      // return {
      //   statusCode: 200,
      //   message: 'ATS fetched successfully',
      //   data: ats,
      // }
      return ats;
    } catch (error) {
      handleError(error, 'Error fetching ATS');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission(ModuleConstantKey.ats, 'c')
  async create(
    @Body() data: CreateAtsDto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.ats,
        userId: currentUserId,
      };

      const result = await this.atsService.create(data, documents, log);

      return {
        statusCode: 201,
        message: 'ATS created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating ATS');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ats, 'd')
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const currentUserId = req.user.user_id;
    const exist = await this.atsService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`ATS with ID ${id} not found`);
    }

    try {
      const log = {
        old_value: exist,
        item_type: Table.ats,
        userId: currentUserId,
      };

      const result = await this.atsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'ATS deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting ATS');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ats, 'u')
  @Put()
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async update(
    @Query('id') id: number,
    @Body() data: UpdateATSDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    if (!data) {
      throw new BadRequestException('data is required');
    }

    const currentUserId = req.user.user_id;
    const exist = await this.atsService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`ATS with ID ${id} not found`);
    }

    try {
      const log = {
        item_id: id,
        item_type: Table.ats,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.atsService.update(id, data, documents, log);

      return {
        statusCode: 200,
        message: 'ATS updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating ATS');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.ats, 'r')
  @Get('expats')
  async expiredATS() {
    try {
      const result = await this.atsService.updateStatusExpired();

      return {
        statusCode: 200,
        message: 'Expired ATS retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error getting expired ATS');
    }
  }
}
