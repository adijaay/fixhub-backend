import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ProjectRolesService } from './roles.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { handleError } from 'src/utils';
import { allowedRoles } from '../users/dto/projectusers.dto';

@Controller('projects/roles')
export class ProjectRolesController {
  constructor(private readonly rolesService: ProjectRolesService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.projects, 'r')
  async findAll(@Body() data?: any) {
    try {
      const result = await this.rolesService.findAll(data);

      return {
        statusCode: 200,
        message: 'project roles retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error fetching project roles');
    }
  }

  @Get()
  getRoles(): string[] {
    return allowedRoles;
  }
}
