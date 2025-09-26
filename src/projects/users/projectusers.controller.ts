import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { UsersProjectService } from './projectusers.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';
import { handleError } from 'src/utils';
import { ProjectUsersDTO } from './dto/projectusers.dto';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { ModuleConstantKey } from 'src/constants/modules.constant';

@Controller('projects/users')
export class UsersController {
  constructor(private readonly usersProjectService: UsersProjectService, private prisma: PrismaService) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission('projects', 'r')
  async index(@Body() data?: any) {
    try {
      const result = await this.usersProjectService.findAll(data);

      return {
        statusCode: 200,
        message: 'Projects User retrieved successfully',
        result,
      };
    } catch (error) {
      handleError(error, 'Error getting projects users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @Permission('projects', 'c')
  async create(@Body() data: ProjectUsersDTO, @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.projectUser,
        userId: currentUserId,
      };

      const result = await this.usersProjectService.create(data, log);

      return {
        statusCode: 201,
        message: 'Project User created successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error creating project user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store-many')
  @Permission('projects', 'c')
  async createMany(@Body() data: ProjectUsersDTO[], @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.projectUser,
        userId: currentUserId,
      };

      const results = await this.usersProjectService.createMany(data, log);

      return {
        statusCode: 201,
        message: 'Project Users created successfully',
        data: results,
      };
    } catch (error) {
      return handleError(error, 'Error creating project users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put('update-many')
  @Permission('projects', 'u')
  async updateMany(
    @Query('id') id: number,
    @Body() data: ProjectUsersDTO[],
    @Request() req) {
    try {
      const currentUserId = req.user.user_id;

      const log = {
        item_type: Table.projectUser,
        userId: currentUserId,
      };

      const results = await this.usersProjectService.smartUpdateProjectUsers(id, data, log);

      return {
        statusCode: 201,
        message: 'Project Users updated successfully',
        data: results,
      };
    } catch (error) {
      return handleError(error, 'Error updating project users');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission('projects', 'r')
  async show(@Param('id') id: number) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.usersProjectService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Project User #' + id + ' not found');
      }

      return {
        statusCode: 200,
        message: 'Project User fetched successfully',
        data: exist,
      };
    } catch (error) {
      return handleError(error, 'Error fetching project user');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission('projects', 'd')
  async delete(@Query('id') id: number, @Request() req: any) {
    if (!id) {
      throw new BadRequestException('id is required');
    }

    id = Number(id);

    const exist = await this.usersProjectService.findOne(id);

    if (!exist) {
      throw new NotFoundException('Project User #' + id + ' not found');
    }

    try {
      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.usersProjectService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Project User deleted successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error deleting user project');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission('projects', 'u')
  async update(
    @Query('id') id: number,
    @Body() data: ProjectUsersDTO,
    @Request() req,
  ) {
    try {
      id = Number(id);
      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.project,
        userId: currentUserId,
      };

      const result = await this.usersProjectService.update(id, data, log);
      return {
        statusCode: 200,
        message: 'project user updated successfully',
        data: result,
      };
    } catch (error) {
      return handleError(error, 'Error updating project user');
    }
  }

  @Post('test')
  async test(@Body() data) {
    const weight = await this.usersProjectService.calculateWeightPerson(data);

    const project = await this.prisma.project.findUnique({
      where: { id: Number(data.projectId) },
    });

    return {
      weight,
      role: data.role,
      type_output: project.type_output,
      phase: project.phase,
      load: project.load,
    }
  }

  @Post('test-load')
  async testLoad(@Body() data) {
    const userId = Number(data.userId) || data.userId;

    const weight = await this.usersProjectService.calculateTotalLoadUser(userId);

    return {
      total: weight,
    }
  }

  @Post('test-loadpersentase')
  async testLoadPersentase(@Body() data) {
    const userId = Number(data.userId) || data.userId;

    const weight = await this.usersProjectService.calculateTotalLoadUserPersentase(userId);

    return {
      total: weight,
    }
  }

  @Post('update-availability-bulk')
  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.users, 'u')
  async updateAvailabilityBulk() {
    const result = await this.usersProjectService.updateUserAvailability();

    return {
      statusCode: 200,
      message: 'Project User updated successfully',
      data: result,
    };
  }

}
