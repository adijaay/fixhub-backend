import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';

@Controller('masterdatas/clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.client, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.clientsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Client retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching client');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @Permission(ModuleConstantKey.client, 'c')
  async create(@Body() data: CreateClientDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.client,
      userId: currentUserId,
    };

    try {
      const result = await this.clientsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Client created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating client');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.client, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.clientsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Client #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.client,
        userId: currentUserId,
      };

      const result = await this.clientsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Client #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Client');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.client, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.clientsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Client not found');
      }

      return {
        statusCode: 200,
        message: 'Client fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching client');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.client, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateClientDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.clientsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Client #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.client,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.clientsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Client updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Client');
    }
  }
}
