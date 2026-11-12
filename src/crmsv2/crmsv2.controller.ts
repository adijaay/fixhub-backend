import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Request,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, createReadStream } from 'fs';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { UploadConstantKey } from 'src/constants/upload.constant';
import { PrismaService } from 'src/prisma';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { Crmsv2Service } from './crmsv2.service';
import { CRMSv2_MESSAGES } from './constants';
import {
  ApproveCrmsv2Dto,
  CreateCrmsv2Dto,
  QueryCrmsv2Dto,
  RejectCrmsv2Dto,
  SubmitCrmsv2Dto,
  UpdateCrmsv2Dto,
} from './dto';

const crmsv2MulterConfig = {
  storage: diskStorage({
    destination: './public/assets/documents/crmsv2',
    filename: (_req, file, cb) => {
      const uniqueSuffix =
        Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(
        null,
        `crmsv2-${uniqueSuffix}${extname(file.originalname)}`,
      );
    },
  }),
  fileFilter: (
    _req: any,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const allowedExtensions = [
      '.pdf',
      '.doc',
      '.docx',
      '.xls',
      '.xlsx',
      '.png',
      '.jpg',
      '.jpeg',
    ];
    const ext = extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOC, DOCX, XLS, XLSX, PNG, JPG files are allowed'), false);
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
};

@Controller('crmsv2')
export class Crmsv2Controller {
  constructor(
    private readonly crmsv2Service: Crmsv2Service,
    private readonly prisma: PrismaService,
  ) {}

  // ──────────────────────────────────────────────
  // LIST (with pagination, filter, search)
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('changes', 'r')
  async index(@Body() data: QueryCrmsv2Dto, @Request() req?) {
    try {
      const queryData: any = { ...data, currentUserId: req.user.user_id };
      const currentUserId = req.user.user_id;

      const user = await this.prisma.user.findUnique({
        where: { id: currentUserId },
        include: {
          Role: {
            include: {
              permissions: {
                where: { module: 'crmsv2', actions: { contains: 'x' } },
              },
            },
          },
        },
      });

      const hasSpecialPermission =
        user?.Role?.permissions?.length > 0;

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(currentUserId),
            module: 'crmsv2',
            actions: { contains: 'x' },
          },
        });

      const canViewAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const result = await this.crmsv2Service.findAll(queryData, canViewAll);

      return {
        statusCode: 200,
        message: 'Change requests retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting change requests');
    }
  }

  // ──────────────────────────────────────────────
  // CREATE
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post('store')
  @UseInterceptors(
    FilesInterceptor('documents', 5, crmsv2MulterConfig),
  )
  @Permission('changes', 'c')
  async create(
    @Body() data: CreateCrmsv2Dto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req?,
  ) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.crmsv2,
        userId: currentUserId,
      };

      const result = await this.crmsv2Service.create(
        data,
        documents,
        currentUserId,
        log,
      );

      return {
        statusCode: 201,
        message: CRMSv2_MESSAGES.CREATED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating change request');
    }
  }

  // ──────────────────────────────────────────────
  // UPDATE
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Put()
  @UseInterceptors(
    FilesInterceptor('documents', 5, crmsv2MulterConfig),
  )
  @Permission('changes', 'u')
  async update(
    @Query('id') id: string,
    @Body() data: UpdateCrmsv2Dto,
    @UploadedFiles() documents: Express.Multer.File[],
    @Request() req,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.crmsv2,
        userId: currentUserId,
      };

      const result = await this.crmsv2Service.update(
        id,
        data,
        documents,
        currentUserId,
        log,
      );

      return {
        statusCode: 200,
        message: CRMSv2_MESSAGES.UPDATED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating change request');
    }
  }

  // ──────────────────────────────────────────────
  // DELETE (soft)
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('changes', 'd')
  async delete(@Query('id') id: string, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    try {
      const currentUserId = req.user.user_id;

      // Check if user can delete all requests (has 'crmsv2'/'x' permission)
      const user = await this.prisma.user.findUnique({
        where: { id: currentUserId },
        include: {
          Role: {
            include: {
              permissions: {
                where: { module: 'crmsv2', actions: { contains: 'x' } },
              },
            },
          },
        },
      });

      const hasSpecialPermission = user?.Role?.permissions?.length > 0;

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(currentUserId),
            module: 'crmsv2',
            actions: { contains: 'x' },
          },
        });

      const canDeleteAll = !!(hasSpecialPermission || perUserSpecialPermission);

      const log = {
        item_type: Table.crmsv2,
        userId: currentUserId,
      };

      const result = await this.crmsv2Service.delete(
        id,
        currentUserId,
        canDeleteAll,
        log,
      );

      return {
        statusCode: 200,
        message: CRMSv2_MESSAGES.DELETED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting change request');
    }
  }

  // ──────────────────────────────────────────────
  // CHECK PERMISSIONS
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('permissions/check')
  async checkPermissions(@Request() req: any) {
    try {
      const currentUserId = req.user.user_id;

      const user = await this.prisma.user.findUnique({
        where: { id: currentUserId },
        include: {
          Role: {
            include: {
              permissions: {
                where: { module: 'crmsv2', actions: { contains: 'x' } },
              },
            },
          },
        },
      });

      const hasSpecialPermission = user?.Role?.permissions?.length > 0;

      const perUserSpecialPermission =
        await this.prisma.permissionsPerUser.findFirst({
          where: {
            userId: Number(currentUserId),
            module: 'crmsv2',
            actions: { contains: 'x' },
          },
        });

      const canDeleteAll = !!(hasSpecialPermission || perUserSpecialPermission);

      return {
        statusCode: 200,
        message: 'Permissions checked',
        data: { canDeleteAll },
      };
    } catch (error) {
      handleError(error, 'Error checking permissions');
    }
  }

  // ──────────────────────────────────────────────
  // GET DETAIL
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('changes', 'r')
  async findOne(@Param('id') id: string) {
    try {
      const data = await this.crmsv2Service.findOne(id);

      return {
        statusCode: 200,
        message: 'Change request fetched successfully',
        data,
      };
    } catch (error) {
      handleError(error, 'Error fetching change request');
    }
  }

  // ──────────────────────────────────────────────
  // TOGGLE SUBTASK
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Patch(':id/subtasks/:subtaskId/toggle')
  @Permission('changes', 'u')
  async toggleSubtask(
    @Param('id') id: string,
    @Param('subtaskId') subtaskId: string,
  ) {
    try {
      const result = await this.crmsv2Service.toggleSubtask(id, Number(subtaskId));

      return {
        statusCode: 200,
        message: 'Subtask toggled successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error toggling subtask');
    }
  }

  // ──────────────────────────────────────────────
  // SUBMIT
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/submit')
  @Permission('changes', 'u')
  async submit(
    @Param('id') id: string,
    @Body() dto: SubmitCrmsv2Dto,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.submit(
        id,
        dto,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: CRMSv2_MESSAGES.SUBMITTED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error submitting change request');
    }
  }

  // ──────────────────────────────────────────────
  // APPROVE
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/approve')
  @Permission('changes', 'u')
  async approve(
    @Param('id') id: string,
    @Body() dto: ApproveCrmsv2Dto,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.approve(
        id,
        dto,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: CRMSv2_MESSAGES.APPROVED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error approving change request');
    }
  }

  // ──────────────────────────────────────────────
  // REJECT
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/reject')
  @Permission('changes', 'u')
  async reject(
    @Param('id') id: string,
    @Body() dto: RejectCrmsv2Dto,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.reject(
        id,
        dto,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: CRMSv2_MESSAGES.REJECTED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error rejecting change request');
    }
  }

  // ──────────────────────────────────────────────
  // CANCEL
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/cancel')
  @Permission('changes', 'u')
  async cancel(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.cancel(
        id,
        reason,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: CRMSv2_MESSAGES.CANCELLED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error cancelling change request');
    }
  }

  // ──────────────────────────────────────────────
  // REQUEST CANCELLATION (for IMPLEMENTED status)
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/request-cancellation')
  @Permission('changes', 'u')
  async requestCancellation(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.requestCancellation(
        id,
        reason,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: 'Cancellation request submitted',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error requesting cancellation');
    }
  }

  // ──────────────────────────────────────────────
  // CONFIRM CANCELLATION (creator only)
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/confirm-cancellation')
  @Permission('changes', 'u')
  async confirmCancellation(
    @Param('id') id: string,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.confirmCancellation(
        id,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: 'Cancellation confirmed',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error confirming cancellation');
    }
  }

  // ──────────────────────────────────────────────
  // REJECT CANCELLATION (creator only)
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/reject-cancellation')
  @Permission('changes', 'u')
  async rejectCancellation(
    @Param('id') id: string,
    @Request() req,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.rejectCancellation(
        id,
        currentUserId,
      );

      return {
        statusCode: 200,
        message: 'Cancellation rejected',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error rejecting cancellation');
    }
  }

  // ──────────────────────────────────────────────
  // TRANSITION STATUS
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/transition')
  @Permission('changes', 'u')
  async transition(
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('notes') notes: string,
    @Request() req,
  ) {
    if (!status) {
      throw new BadRequestException('status is required');
    }

    try {
      const currentUserId = req.user.user_id;
      const currentUserName = req.user.name;
      const result = await this.crmsv2Service.transitionStatus(
        id,
        status,
        currentUserId,
        notes,
        currentUserName,
      );

      return {
        statusCode: 200,
        message: `Status changed to ${status}`,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error transitioning status');
    }
  }

  // ──────────────────────────────────────────────
  // ADD COMMENT
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Post(':id/comments')
  @Permission('changes', 'u')
  async addComment(
    @Param('id') id: string,
    @Body('content') content: string,
    @Request() req,
  ) {
    if (!content) {
      throw new BadRequestException('content is required');
    }

    try {
      const currentUserId = req.user.user_id;
      const result = await this.crmsv2Service.addComment(
        id,
        content,
        currentUserId,
      );

      return {
        statusCode: 201,
        message: CRMSv2_MESSAGES.COMMENT_ADDED,
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error adding comment');
    }
  }

  // ──────────────────────────────────────────────
  // GET HISTORY
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get(':id/history')
  @Permission('changes', 'r')
  async getHistory(@Param('id') id: string) {
    try {
      const result = await this.crmsv2Service.getHistory(id);

      return {
        statusCode: 200,
        message: 'History retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error getting history');
    }
  }

  // ──────────────────────────────────────────────
  // EXPORT TO EXCEL
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('export')
  @Permission('changes', 'r')
  async export(
    @Query() query: QueryCrmsv2Dto,
    @Request() req,
    @Res() res: Response,
  ) {
    try {
      const currentUserId = req.user.user_id;
      const buffer = await this.crmsv2Service.exportExcel(
        { ...query, currentUserId },
        currentUserId,
      );

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename=crmsv2-export-${Date.now()}.xlsx`,
      );
      res.send(buffer);
    } catch (error) {
      handleError(error, 'Error exporting change requests');
    }
  }

  // ──────────────────────────────────────────────
  // GET AVAILABLE STATUSES
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get(':id/statuses')
  @Permission('changes', 'r')
  async getAvailableStatuses(@Param('id') id: string) {
    try {
      const result = await this.crmsv2Service.getAvailableStatuses(id);

      return {
        statusCode: 200,
        message: 'Available statuses retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error getting available statuses');
    }
  }

  // ──────────────────────────────────────────────
  // SERVE DOCUMENTS
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('documents/:filepath')
  async serveDocument(
    @Param('filepath') filepath: string,
    @Query('filename') filename: string,
    @Res() res: Response,
  ) {
    const filePath = join(process.cwd(), 'public', 'assets', 'documents', 'crmsv2', filepath);
    if (!existsSync(filePath)) {
      throw new NotFoundException('File not found');
    }

    // Set Content-Type based on file extension
    const ext = filepath.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      pdf: 'application/pdf',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
    };
    const contentType = mimeTypes[ext || ''] || 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${filename || filepath}"`);
    const fileStream = createReadStream(filePath);
    return fileStream.pipe(res);
  }

  // ──────────────────────────────────────────────
  // GET ALL STATUSES
  // ──────────────────────────────────────────────
  @UseGuards(JwtAuthGuard)
  @Get('statuses')
  @Permission('changes', 'r')
  async getStatuses() {
    try {
      const result = this.crmsv2Service.getStatuses();

      return {
        statusCode: 200,
        message: 'Statuses retrieved successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error getting statuses');
    }
  }

}
