import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { DocsRelatedService } from './docs-related.service';

@Controller('standard-policy/docs-related')
export class DocsRelatedController {
  constructor(
    private readonly docsRelatedService: DocsRelatedService,
    private readonly prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);
    const doc = await this.prisma.standard_Policy.findUnique({
      where: {
        id,
      },
    });

    if (!doc) {
      throw new NotFoundException(`Standard Policy with ID ${id} not found`);
    }

    try {
      const docsRelated = await this.docsRelatedService.findDocsRelated(id);

      if (!docsRelated) {
        throw new NotFoundException(`DocsRelated with ID ${id} not found`);
      }

      return {
        statusCode: 200,
        message: 'DocsRelated retrieved successfully',
        data: docsRelated,
      };
    } catch (e) {
      throw e;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(
    @Query('id') id: number,
    @Request() req: any,
    @Body() data: any,
  ) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const currentUserId = req.user.user_id;

    const exist = await this.docsRelatedService.findOne(id);

    if (data) {
      data.delasset = 1 ? true : false;
    }

    if (!exist) {
      throw new NotFoundException(`DocsRelated with ID ${id} not found`);
    }

    try {
      const log = {
        old_value: exist,
        item_type: Table.standard_policy_docsrelated,
        userId: currentUserId,
      };

      const result = await this.docsRelatedService.delete(id, log, data);

      return {
        statusCode: 200,
        message: 'DocsRelated deleted successfully',
        data: result,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error deleting DocsRelated',
        error: error.message,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  async create(@Body() data, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.standard_policy_docsrelated,
        userId: currentUserId,
      };

      const result = await this.docsRelatedService.create(data, log);
      return {
        statusCode: 200,
        message: 'DocsRelated created successfully',
        data: result,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error creating DocsRelated',
        error: error.message,
      };
    }
  }
}
