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
import { CreateStandardDTO } from './dto/create-standard.dto';
import { UpdateStandardDTO } from './dto/update-standard.dto';
import { StandardPolicyService } from './standard_policy.service';
import { UploadConstantKey } from 'src/constants/upload.constant';

@Controller('standard-policy')
export class StandardPolicyController {
  constructor(private readonly standardPolicyService: StandardPolicyService) {}

  @HttpCode(200)
  // @UseGuards(JwtAuthGuard)
  @Post()
  // @Permission(ModuleConstantKey.standard_policy, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.standardPolicyService.findAll(data);
      return {
        statusCode: 200,
        message: 'Standards & Policies retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Standards & Policies');
    }
  }

  // @UseGuards(JwtAuthGuard)
  // @Permission(ModuleConstantKey.standard_policy, 'r')
  @Get(':link')
  async show(@Param('link') link: string) {
    if (!link) {
      throw new BadRequestException('link is required');
    }

    try {
      const result = await this.standardPolicyService.findOneByLink(link);

      if (!result) {
        throw new NotFoundException(
          `Standard & Policy with link: '${link}' not found`,
        );
      }

      return {
        statusCode: 200,
        message: 'Standard & Policy retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error fetching Standard & Policy');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.standard_policy, 'c')
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async create(
    @Body() data: CreateStandardDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.standard_policy,
        userId: currentUserId,
      };

      data.author_id = currentUserId;

      if (data.status != 1 && data.status != 0) {
        throw new BadRequestException('Status must be 1 or 0');
      }

      const result = await this.standardPolicyService.create(
        data,
        documents,
        log,
      );

      return {
        statusCode: 201,
        message: 'Standard & Policy created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating Standard & Policy');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.standard_policy, 'd')
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const currentUserId = req.user.user_id;
    const exist = await this.standardPolicyService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Standard & Policy with ID ${id} not found`);
    }

    try {
      const log = {
        old_value: exist,
        item_type: Table.standard_policy,
        userId: currentUserId,
      };

      const result = await this.standardPolicyService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Standard & Policy deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting Standard & Policy');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.standard_policy, 'd')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      storage: multerConfig.documentFile,
      fileFilter: multerConfig.documentFilter,
      limits: { fileSize: UploadConstantKey.fileSizeDocument },
    }),
  )
  async update(
    @Query('id') id: number,
    @Body() data: UpdateStandardDTO,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    if (!data) {
      throw new BadRequestException('data is required');
    }

    id = Number(id);

    const currentUserId = req.user.user_id;
    const exist = await this.standardPolicyService.findOne(id);

    if (!exist) {
      throw new NotFoundException(`Standard or Policy with ID ${id} not found`);
    }

    try {
      const log = {
        item_id: id,
        item_type: Table.standard_policy,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.standardPolicyService.update(
        id,
        data,
        documents,
        log,
      );

      return {
        statusCode: 200,
        message: 'Standard & Policy updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Standard & Policy');
    }
  }

  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.standard_policy, 'c')
  @Post('backfill-extractions')
  async backfillExtractions() {
    try {
      const result = await this.standardPolicyService.backfillExtractions();
      return {
        statusCode: 200,
        message: 'Backfill extractions completed',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error backfilling document extractions');
    }
  }
}
