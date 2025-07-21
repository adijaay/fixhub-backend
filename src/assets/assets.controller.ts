import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AssetsService } from './assets.service';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assetService: AssetsService) {}

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('assets', 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.assetService.findAll(data);

      return {
        statusCode: 200,
        message: 'Assets retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting assets');
    }
  }
}
