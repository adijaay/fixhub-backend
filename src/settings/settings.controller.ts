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
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { handleError } from 'src/utils';
import { Table } from 'src/constants';
import { SettingConstantKey } from 'src/constants/settings.constant';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('settings', 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.settingsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Settings retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting Settings');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('settings', 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.settingsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Settings #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Settings fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching Settings');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission('settings', 'c')
  async create(@Body() data: any, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      if (!Object.values(SettingConstantKey).includes(data.key)) {
        throw new NotFoundException(
          `Invalid key. It must be one of the following: ${Object.values(
            SettingConstantKey,
          ).join(', ')}`,
        );
      }

      // const keyExist = await this.settingsService.findUniqueKey(data.key);
      // console.log('keyExist: ', keyExist);
      // if (keyExist) {
      //   throw new BadRequestException('Key already exist');
      // }

      if (data.key != SettingConstantKey.picReminderAsset) {
        const keyExist = await this.settingsService.findUniqueKey(data.key);
        console.log('keyExist: ', keyExist);
      if (data.key != SettingConstantKey.picReminderAsset) {
        const keyExist = await this.settingsService.findUniqueKey(data.key);
        if (keyExist.length > 0) {
          throw new BadRequestException('Key already exist');
        }
      }
      }
      const log = {
        item_type: Table.setting,
        userId: currentUserId,
      };

      const result = await this.settingsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Settings created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating item Settings');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('settings', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.settingsService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Settings #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.setting,
        userId: currentUserId,
      };

      const result = await this.settingsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Settings deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting item Settings');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('settings', 'u')
  async update(@Query('id') id: number, @Body() data: any, @Request() req) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;
      const exist = await this.settingsService.findOne(id);
      if (data.key) {
        if (!Object.values(SettingConstantKey).includes(data.key)) {
          throw new NotFoundException(
            `Invalid key. It must be one of the following: ${Object.values(
              SettingConstantKey,
            ).join(', ')}`,
          );
        }

        if (data.key != exist.key) {
          const keyExist = await this.settingsService.findUniqueKey(data.key);
          if (keyExist) {
            throw new BadRequestException('Key already exist');
          }
        }
      }

      const log = {
        item_id: id,
        item_type: Table.setting,
        userId: currentUserId,
      };

      const result = await this.settingsService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'Settings updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating item Settings');
    }
  }
}
