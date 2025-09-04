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
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { AnnouncementService } from './announcement.service';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('announcement')
export class AnnouncementController {
  constructor(private readonly announcementService: AnnouncementService) { }

  @HttpCode(200)
  @Post()
  async index(@Body() data?: any) {
    try {
      const result = await this.announcementService.findAll(data);
      return {
        statusCode: 200,
        message: 'Announcements retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error getting announcements');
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
  @Permission('announcement', 'c')
  async create(
    @Body() data,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;

      if (data.status != 1 && data.status != 0) {
        throw new BadRequestException('Status must be 1 or 0');
      }

      data.status = Number(data.status) == 1 ? 'active' : 'inactive';

      const log = {
        item_type: Table.announcement,
        userId: currentUserId,
      };

      const result = await this.announcementService.create(
        data,
        documents,
        log,
      );

      return {
        statusCode: 201,
        message: 'Announcement created successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error creating announcement');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('announcement', 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const currentUserId = req.user.user_id;
    const exist = await this.announcementService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Announcement with ID ${id} not found`);
    }

    try {
      const log = {
        old_value: exist,
        item_type: Table.announcement,
        userId: currentUserId,
      };

      const result = await this.announcementService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Announcement deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting announcement');
    }
  }

  @Get(':link')
  @Permission('announcement', 'r')
  async show(@Param('link') link: string) {
    if (!link) {
      throw new BadRequestException('link is required');
    }

    try {
      const announcement = await this.announcementService.findOneByLink(link);

      if (!announcement) {
        throw new NotFoundException(
          `Announcement with link: '${link}' not found`,
        );
      }

      return {
        statusCode: 200,
        message: 'Announcement retrieved successfully',
        data: announcement,
      };
    } catch (error) {
      handleError(error, 'Error getting announcement');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  @Permission('announcement', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: any,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);
    if (data.status) {
      if (data.status != 1 && data.status != 0) {
        throw new BadRequestException('Status must be 1 or 0');
      }

      data.status = Number(data.status) == 1 ? 'active' : 'inactive';
    }

    const currentUserId = req.user.user_id;
    const exist = await this.announcementService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Announcement with ID ${id} not found`);
    }

    try {
      const log = {
        item_id: id,
        item_type: Table.announcement,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.announcementService.update(
        id,
        data,
        documents,
        log,
      );

      return {
        statusCode: 200,
        message: 'Announcement updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating announcement');
    }
  }
}
