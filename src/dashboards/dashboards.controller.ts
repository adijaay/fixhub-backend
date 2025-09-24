import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { Permission } from 'src/utils/permissions';
import { DashboardsService } from './dashboards.service';
import { ProjectDashboardBodyDto, ProjectDashboardQueryDto, ProjectDashboardResponseDto } from './dto/dashboard.dto';

@Controller('dashboards')
export class DashboardsController {
  constructor(private readonly dashboardsService: DashboardsService) { }

  @Post('asset')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Permission(ModuleConstantKey.dashboard_asset, 'r')
  async asset(@Body() data?: any) {
    try {
      const result = await this.dashboardsService.assetData2(data);

      return {
        statusCode: 200,
        message: 'Data Assets retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting Data Assets');
    }
  }

  @Post('asset/summary')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Permission(ModuleConstantKey.dashboard_asset, 'r')
  async assetSummary(@Body() data?: any) {
    try {
      const result = await this.dashboardsService.assetSummaryData(data);

      return {
        statusCode: 200,
        message: 'Data Assets summary retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting Data Assets summary');
    }
  }

  // @Post('testatsrab')
  // @UseGuards(JwtAuthGuard)
  // @HttpCode(200)
  // @Permission(ModuleConstantKey.dashboard_asset, 'r')
  // async testatsrab() {
  //   try {
  //     const result = await this.dashboardsService.testatsrab();

  //     return {
  //       statusCode: 200,
  //       message: 'Data Assets retrieved successfully',
  //       result,
  //     };
  //   } catch (error) {
  //     handleError(error, 'Error getting Data Assets');
  //   }
  // }

  // @Post('ticket')
  // @UseGuards(JwtAuthGuard)
  // @HttpCode(200)
  // @Permission(ModuleConstantKey.dashboard_ticket, 'r')
  // async ticket(@Body() data?: any) {
  //   try {
  //     const result = await this.dashboardsService.ticketData(data);

  //     return {
  //       statusCode: 200,
  //       message: 'Data Tickets retrieved successfully',
  //       result,
  //     };
  //   } catch (error) {
  //     handleError(error, 'Error getting Data Tickets');
  //   }
  // }

  @Post('project')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Permission(ModuleConstantKey.dashboard_project, 'r')
  async project(@Body() data?: any) {
    try {
      const result = await this.dashboardsService.projectData(data);

      return {
        statusCode: 200,
        message: 'Data Projects retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting Data Projects');
    }
  }

  @Post('project/donutbystatus')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Permission(ModuleConstantKey.dashboard_project, 'r')
  async projectDonutbyStatus(@Body() data?: any) {
    try {
      const result =
        await this.dashboardsService.getDashboardDonutDataGroupByStatus(data);

      return {
        statusCode: 200,
        message: 'Data Projects retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting Data Projects');
    }
  }

  @Post('project/donutbyowner')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Permission(ModuleConstantKey.dashboard_project, 'r')
  async projectDonut(@Body() data?: any) {
    try {
      const result = await this.dashboardsService.getDashboardByOwner(data);

      return {
        statusCode: 200,
        message: 'Data Projects retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting Data Projects');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('changes-status')
  @Permission('changes', 'r')
  async dashboardStatus() {
    try {
      const data = await this.dashboardsService.countByStatus();
      return {
        statusCode: 200,
        message: 'Change status summary fetched successfully',
        data,
      };
    } catch (error) {
      handleError(error, 'Error fetching dashboard status');
    }
  }

  // @Post('project/donutbyowner')
  // @UseGuards(JwtAuthGuard)
  // @HttpCode(200)
  // @Permission(ModuleConstantKey.dashboard_project, 'r')
  // async getDashboardData2(
  //   @Query() query: ProjectDashboardQueryDto,
  // ): Promise<ProjectDashboardResponseDto> {
  //   return this.dashboardsService.projectDashboardData(query);
  // }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Permission(ModuleConstantKey.dashboard_project, 'r')
  @Post('project/datadonut')
  async getDashboardData(
    @Body() body: ProjectDashboardBodyDto,
  ): Promise<ProjectDashboardResponseDto> {
    return this.dashboardsService.projectDashboardData(body);
  }
}
