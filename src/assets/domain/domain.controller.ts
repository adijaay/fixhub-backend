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
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { DomainService } from './domain.service';
import { CreateDomainDto } from './dto/create-domain.dto';
import { UpdateDomainDto } from './dto/update-domain.dto';

@Controller('assets/domains')
export class DomainController {
  constructor(private readonly domainService: DomainService) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.domains, 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.domainService.findAll(data);

      return {
        statusCode: 200,
        message: 'Domains retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting domains');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.domains, 'r')
  async show(@Param('id') id: number) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    try {
      const domain = await this.domainService.findOne(id);

      if (!domain) {
        throw new NotFoundException(`domain with ID ${id} not found`);
      }
      return {
        statusCode: 200,
        message: 'domain fetched successfully',
        data: domain,
      };
    } catch (error) {
      handleError(error, 'Error fetching domain');
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('store')
  @Permission(ModuleConstantKey.domains, 'c')
  async create(@Body() data: CreateDomainDto, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.domains,
        userId: currentUserId,
      };

      const result = await this.domainService.create(data, log);

      return {
        statusCode: 201,
        message: 'domain created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating domain');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.domains, 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.domainService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Domain #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.domains,
        userId: currentUserId,
      };

      const result = await this.domainService.delete(id, log);

      return {
        statusCode: 200,
        message: 'domain deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting domain');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.domains, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateDomainDto,
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.domains,
        userId: currentUserId,
      };

      const result = await this.domainService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'Domain updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating domain');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.domains, 'r')
  @Get('export')
  async exportToExcel(@Query() query: any, @Res() res: Response) {
    try {
      const domains = await this.domainService.exportData(query);

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Domains');

      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Name', key: 'domain_name', width: 30 },
        { header: 'Registar', key: 'registar', width: 20 },
        { header: 'Registration Date', key: 'register', width: 20 },
        { header: 'Expiration Date', key: 'expiration', width: 20 },
        { header: 'IP Address', key: 'ip', width: 20 },
        { header: 'SSL Status', key: 'ssl_status', width: 20 },
        { header: 'SSL Expiry', key: 'ssl_expiry', width: 20 },
        { header: 'Owner', key: 'owner', width: 20 },
        { header: 'Status', key: 'status', width: 20 },
        { header: 'Created At', key: 'created_at', width: 20 },
      ];

      domains.data.forEach((domain) => {
        worksheet.addRow({
          id: domain.id,
          domain_name: domain.domain_name,
          registar: domain.registar,
          register: domain.registration_date,
          expiration: domain.expiration_date,
          ip: domain.ip_address,
          ssl_status: domain.ssl_status,
          ssl_expiry: domain.ssl_expiry,
          owner: domain.owner_name,
          status: domain.status,
          created_at: domain.created_at,
        });
      });

      const currentDate = new Date().toISOString().split('T')[0];
      const currentTime = new Date()
        .toTimeString()
        .split(' ')[0]
        .replace(/:/g, '-');
      const fileName = `domains-${currentDate}-${currentTime}.xlsx`;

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
      handleError(error, 'Error exporting domains');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.domains, 'r')
  @Get('expdomain')
  async expireDomains() {
    try {
      const domains = await this.domainService.getExpiringDomains();

      return {
        statusCode: 200,
        message: 'Expired domains retrieved successfully',
        data: domains,
      };
    } catch (error) {
      handleError(error, 'Error fetching expired domains');
    }
  }
}
