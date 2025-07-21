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
import * as fs from 'fs';
import { join } from 'path';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { CreateLicensesDto } from './dto/create-licenses.dto';
import { UpdateLicensesDto } from './dto/update-licenses.dto';
import { LicensesService } from './licenses.service';

@Controller('assets/licenses')
export class LicensesController {
  constructor(
    private readonly licensesService: LicensesService,
    private prisma: PrismaService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('licenses', 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.licensesService.findAll(data);

      return {
        statusCode: 200,
        message: 'Licenses retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting licenses');
    }
  }

  // @Get('test')
  // @HttpCode(200)
  // test() {
  //   return this.licensesService.getExpiringLicenses();
  // }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission('licenses', 'c')
  async create(@Body() data: CreateLicensesDto, @Request() req) {
    try {
      if (data.publisher_id) {
        const md_publisher = await this.prisma.mD_Type.findUnique({
          where: {
            id: Number(data.publisher_id),
          },
        });

        if (!md_publisher) {
          throw new NotFoundException(
            'Publisher #' + data.publisher_id + ' not found',
          );
        }
      }

      if (data.status_id) {
        const md_status = await this.prisma.mD_Status.findUnique({
          where: {
            id: Number(data.status_id),
          },
        });

        if (!md_status) {
          throw new NotFoundException(
            'Status #' + data.status_id + ' not found',
          );
        }
      }

      if (data.type_id) {
        const md_type = await this.prisma.mD_Type.findUnique({
          where: {
            id: Number(data.type_id),
          },
        });

        if (!md_type) {
          throw new NotFoundException('Type #' + data.type_id + ' not found');
        }
      }
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.license,
        userId: currentUserId,
      };

      const result = await this.licensesService.create(data, log);

      return {
        statusCode: 201,
        message: 'License created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating license');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('licenses', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.licensesService.findOne(id);

    if (!exist) {
      throw new NotFoundException('License #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.license,
        userId: currentUserId,
      };

      const result = await this.licensesService.delete(id, log);

      return {
        statusCode: 200,
        message: 'License deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting license');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('licenses', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateLicensesDto,
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.license,
        userId: currentUserId,
      };

      const result = await this.licensesService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'License updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating item license');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('licenses', 'r')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    try {
      const license = await this.licensesService.findOne(id);

      if (!license) {
        throw new NotFoundException(`License with ID ${id} not found`);
      }
      return {
        statusCode: 200,
        message: 'License fetched successfully',
        data: license,
      };
    } catch (error) {
      handleError(error, 'Error fetching license');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('licenses', 'r')
  @Get('export')
  async exportToExcel(@Query() query: any, @Res() res: Response) {
    try {
      const licenses = await this.licensesService.exportData(query);

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Licenses');

      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Name', key: 'name', width: 30 },
        { header: 'Expiration', key: 'expiration', width: 20 },
        { header: 'Description', key: 'description', width: 40 },
        { header: 'Serial Number', key: 'serial_number', width: 20 },
        { header: 'Publisher', key: 'publisher_name', width: 20 },
        { header: 'Type', key: 'license_type', width: 20 },
        { header: 'Price', key: 'price', width: 15 },
        { header: 'Qty', key: 'number', width: 15 },
        { header: 'Owner', key: 'owner', width: 20 },
        { header: 'Status', key: 'status_name', width: 20 },
      ];

      licenses.data.forEach((license) => {
        worksheet.addRow({
          id: license.id,
          name: license.name,
          expiration: license.expiration,
          description: license.description,
          serial_number: license.serial_number,
          publisher_name: license.publisher_name,
          license_type: license.type_name,
          price: license.price,
          number: license.number,
          owner: license.owner_name,
          status_name: license.status_name,
        });
      });

      const currentDate = new Date().toISOString().split('T')[0];
      const currentTime = new Date()
        .toTimeString()
        .split(' ')[0]
        .replace(/:/g, '-');
      const fileName = `licenses-${currentDate}-${currentTime}.xlsx`;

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
      handleError(error, 'Error exporting license');
    }
  }

  @Get('test')
  async test() {
    return await this.licensesService.updateStatusExpired();
  }
}
