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
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { TableAsset } from 'src/constants';
import { DocumentsService } from '../../documents.service';
import {
  AssociatedItemDto,
  CreateAssociatedItemsDto,
} from '../dto/create-associatedItem.dto';
import { AssociatedItemsService } from './associated-items.service';

@Controller('assets/documents/items')
export class AssociatedItemsController {
  constructor(
    private readonly associatedItemsService: AssociatedItemsService,
    private readonly documentsService: DocumentsService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async index(@Query('documentID') documentID: number, @Body() data?: any) {
    if (!documentID) {
      throw new BadRequestException('documentID is required');
    }

    const documentId = Number(documentID);

    data.id = documentId;
    const dataDocument = await this.documentsService.findOne(documentId);
    if (!dataDocument) {
      throw new NotFoundException(`Document with ID ${documentId} not found`);
    }
    return await this.associatedItemsService.getData(data);
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  async create(@Body() data: AssociatedItemDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      // if (!Object.values(TableAsset).includes(data.item_type)) {
      //   throw new BadRequestException(
      //     `Invalid item_type. It must be one of the following: ${Object.values(TableAsset).join(', ')}`,
      //   );
      // }

      const log = {
        item_type: TableAsset.documentItems,
        userId: currentUserId,
      };

      const result = await this.associatedItemsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Document_item created successfully',
        data: result,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error creating document',
        error: error.message,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('associated-items')
  async createMultipleAssociatedItems(
    @Body() createAssociatedItemsDto: CreateAssociatedItemsDto,
  ) {
    return this.associatedItemsService.createAssociatedItems(
      createAssociatedItemsDto.associatedItems,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async remove(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }
    id = Number(id);

    const associatedItem = await this.associatedItemsService.findOne(id);
    if (!associatedItem) {
      throw new NotFoundException(`AssociatedItem with ID ${id} not found`);
    }
    const currentUserId = req.user.user_id;
    try {
      const log = {
        old_value: associatedItem,
        item_type: TableAsset.documentItems,
        userId: currentUserId,
      };

      await this.associatedItemsService.remove(id, log);

      return {
        statusCode: 200,
        message: 'AssociatedItem deleted successfully',
        data: associatedItem,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error deleting document',
        error: error.message,
      };
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const associatedItem = await this.associatedItemsService.findOne(id);
    if (!associatedItem) {
      throw new NotFoundException(`AssociatedItem with ID ${id} not found`);
    }

    return {
      statusCode: 200,
      message: 'AssociatedItem retrieved successfully',
      data: associatedItem,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  async update(@Query('id') id: number, @Body() data: any, @Request() req) {
    if (!id) {
      throw new BadRequestException('id param is required');
    }
    const documentItemId = Number(id);

    const documentItemData =
      await this.associatedItemsService.findOne(documentItemId);

    if (!documentItemData) {
      throw new NotFoundException(`Document with ID ${id} not found`);
    }

    try {
      if (data.item_type) {
        if (!Object.values(TableAsset).includes(data.item_type)) {
          throw new BadRequestException(
            `Invalid item_type. It must be one of the following: ${Object.values(TableAsset).join(', ')}`,
          );
        }
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: documentItemId,
        item_type: TableAsset.documentItems,
        old_value: documentItemData,
        userId: currentUserId,
      };

      const result = await this.associatedItemsService.update(
        documentItemId,
        data,
        log,
      );

      return {
        statusCode: 200,
        message: 'Document updated successfully',
        data: result,
      };
    } catch (error) {
      return {
        statusCode: 500,
        message: 'Error updating document',
        error: error.message,
      };
    }
  }
}
