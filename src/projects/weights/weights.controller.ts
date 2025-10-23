import { BadRequestException, Body, Controller, HttpCode, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { WeightService } from './weights.service';
import { UpdateWeightDto } from './dto/update-weight.dto';
import { Table } from 'src/constants';

@Controller('projects/weights')
export class WeightsController {
  constructor(private readonly weightsService: WeightService) { }


  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.projects, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.weightsService.findAll(data);

      return {
        statusCode: 200,
        message: 'project weight retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching project weight');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.projects, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: UpdateWeightDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.weightsService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'project weight updated successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error updating project weight');
    }
  }
}
