import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { DetailsService } from './details.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { CreateUserDetailsDto } from './dto/create-details.dto';
import { Table } from 'src/constants';
import { CreateUserDetailsBulkDto } from './dto/create-bulk-details.dto';

@Controller('users/details')
export class DetailsController {
  constructor(private readonly detailsService: DetailsService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.users, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.detailsService.findAll(data);

      return {
        statusCode: 200,
        message: 'User Detail retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching User Detail');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @Permission(ModuleConstantKey.users, 'c')
  async create(@Body() data: CreateUserDetailsDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.userDetails,
      userId: currentUserId,
    };

    try {
      const result = await this.detailsService.create(data, log);

      return {
        statusCode: 201,
        message: 'User details created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating user details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store/bulk')
  @HttpCode(201)
  @Permission(ModuleConstantKey.users, 'c')
  async createBulk(@Body() data: CreateUserDetailsBulkDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.userDetails,
      userId: currentUserId,
    };

    try {
      const result = await this.detailsService.createBulkParallel(data.details, log);

      return {
        statusCode: 201,
        message: `${result.success} user details processed successfully. ${result.failed} failed.`,
        data: {
          success: result.success,
          failed: result.failed,
          results: result.results,
          errors: result.errors
        },
      };
    } catch (error) {
      handleError(error, 'Error creating bulk user details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.users, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.detailsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('User details #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.userDetails,
        userId: currentUserId,
      };

      const result = await this.detailsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'User details #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting User details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete('bulk')
  @Permission(ModuleConstantKey.users, 'd')
  async bulkRemove(@Body() body: { ids: number[] }, @Request() req: any) {
    try {
      const { ids } = body;

      // Validate input
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        throw new BadRequestException('IDs array is required and cannot be empty');
      }

      // Convert to numbers and filter valid IDs
      const validIds = ids.map(id => Number(id)).filter(id => !isNaN(id) && id > 0);

      if (validIds.length === 0) {
        throw new BadRequestException('No valid IDs provided');
      }

      const currentUserId = req.user.user_id;
      const logs = [];
      const notFound = [];

      // Check each record individually and prepare logs
      for (const id of validIds) {
        try {
          const exist = await this.detailsService.findOne(id);
          if (exist) {
            logs.push({
              id: id,
              old_value: exist,
              item_type: Table.userDetails,
              userId: currentUserId,
            });
          } else {
            notFound.push(id);
          }
        } catch (error) {
          notFound.push(id);
        }
      }

      if (logs.length === 0) {
        throw new NotFoundException('No user details found for the provided IDs');
      }

      const idsToDelete = logs.map(log => log.id);
      const result = await this.detailsService.bulkDelete(idsToDelete, logs);

      const successCount = result.successful.length;
      const failedCount = result.failed.length;

      return {
        statusCode: 200,
        message: `Bulk delete completed. ${successCount} deleted successfully, ${failedCount} failed, ${notFound.length} not found`,
        data: {
          successful: result.successful,
          failed: result.failed,
          notFound: notFound,
          summary: {
            total_requested: validIds.length,
            successful: successCount,
            failed: failedCount,
            not_found: notFound.length
          }
        }
      };
    } catch (error) {
      handleError(error, 'Error performing bulk delete of User details');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.users, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.detailsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('User detail not found');
      }

      return {
        statusCode: 200,
        message: 'User detail fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching User detail');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.users, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateUserDetailsDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.detailsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('User Details #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.userDetails,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.detailsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'User Details updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating User Details');
    }
  }
}
