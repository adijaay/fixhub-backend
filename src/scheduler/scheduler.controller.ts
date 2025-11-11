import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { SchedulerService } from './scheduler.service';

@Controller('scheduler')
export class SchedulerController {
  constructor(private readonly schedulerService: SchedulerService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('update-user-availability')
  @Permission('users', 'u')
  async updateUserAvailability() {
    try {
      await this.schedulerService.updateUserAvailability();
      return {
        success: true,
        message: 'User availability update completed successfully',
      };
    } catch (error) {
      return handleError(error);
    }
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post('recompute-project-loads')
  @Permission('projects', 'u')
  async recomputeProjectLoads() {
    try {
      await this.schedulerService.recomputeProjectLoads();
      return {
        success: true,
        message: 'Project loads recomputation completed successfully',
      };
    } catch (error) {
      return handleError(error);
    }
  }
}
