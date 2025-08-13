import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { SkillsService } from './skills.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';

@Controller('masterdatas/skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  async findAll(@Body() data?: any) {
    try {
      const result = await this.skillsService.findAll(data);

      return {
        statusCode: 200,
        message: 'Skills retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching skills');
    }
  }
}
