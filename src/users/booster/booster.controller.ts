import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { BoosterService } from './booster.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';

@Controller('users/booster')
export class BoosterController {
  constructor(private readonly boosterService: BoosterService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.users, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.boosterService.findAll(data);

      return {
        statusCode: 200,
        message: 'User Booster retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching User Booster');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.users, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const result = await this.boosterService.findOne(id);

      return {
        statusCode: 200,
        message: 'User Booster retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching User Booster');
    }
  }

}
