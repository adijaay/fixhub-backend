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
  Res,
  UseGuards,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { Response } from 'express';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { ComputersService } from './computers.service';
import { CreateComputerDto } from './dto/create-computer.dto';
import { UpdateComputerDto } from './dto/update-computer.dto';
import { join } from 'path';
import * as fs from 'fs';

@Controller('assets/computers')
export class ComputersController {
  constructor(private readonly computersService: ComputersService) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('computers', 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.computersService.findAll(data);

      return {
        statusCode: 200,
        message: 'Item computers retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting item computers');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('computers', 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.computersService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Item computer #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Item computer fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching item computer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission('computers', 'c')
  async create(@Body() data: CreateComputerDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.computers,
        userId: currentUserId,
      };

      const result = await this.computersService.create(data, log);

      return {
        statusCode: 201,
        message: 'Computer created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating item computer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('computers', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.computersService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Computer #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.computers,
        userId: currentUserId,
      };

      const result = await this.computersService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Computer deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting item computer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('computers', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateComputerDto,
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.computers,
        userId: currentUserId,
      };

      const result = await this.computersService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'Computer updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating item computer');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('computers', 'r')
  @Get('export')
  async exportToExcel(@Query() query: any, @Res() res: Response) {
    try {
      const computers = await this.computersService.exportData(query);

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Computers');

      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Name', key: 'name', width: 30 },
        { header: 'Serial Number', key: 'serial_number', width: 20 },
        { header: 'Inventory Number', key: 'inventory_number', width: 20 },
        { header: 'Expiration', key: 'expiration', width: 20 },
        { header: 'Manufacturer', key: 'manufacturer_name', width: 20 },
        { header: 'Type', key: 'computer_type_name', width: 20 },
        { header: 'Model', key: 'model_name', width: 20 },
        { header: 'Location', key: 'location_name', width: 20 },
        { header: 'Price', key: 'price', width: 15 },
        { header: 'Owner', key: 'owner', width: 20 },
        { header: 'Status', key: 'status_name', width: 20 },
        { header: 'Created At', key: 'created_at', width: 20 },
      ];

      computers.data.forEach((computer) => {
        worksheet.addRow({
          id: computer.id,
          name: computer.name,
          serial_number: computer.serial_number,
          inventory_number: computer.inventory_number,
          expiration: computer.expiration,
          manufacturer_name: computer.manufacturer_name,
          computer_type_name: computer.computer_type_name,
          model_name: computer.model_name,
          location_name: computer.location_name,
          price: computer.price,
          owner: computer.owner_name,
          status_name: computer.status_name,
          created_at: computer.created_at,
        });
      });

      const currentDate = new Date().toISOString().split('T')[0];
      const currentTime = new Date()
        .toTimeString()
        .split(' ')[0]
        .replace(/:/g, '-');
      const fileName = `computers-${currentDate}-${currentTime}.xlsx`;

      const exportDir = join(process.cwd(), 'public', 'assets', 'exports');
      if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
      }

      const filePath = join(exportDir, fileName);
      await workbook.xlsx.writeFile(filePath);

      const fileStream = fs.createReadStream(filePath);

      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${fileName}"`,
      );
      return fileStream.pipe(res);
    } catch (error) {
      handleError(error, 'Error exporting computers');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('computers', 'r')
  @Get('expcomputer')
  async expireComputers() {
    try {
      const computers = await this.computersService.getExpiringComputers();

      return {
        statusCode: 200,
        message: 'Item computers retrieved successfully',
        result: computers,
      };
    } catch (error) {
      handleError(error, 'Error getting item computers');
    }
  }
}
