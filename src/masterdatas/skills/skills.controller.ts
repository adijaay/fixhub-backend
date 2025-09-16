import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Post, Put, Query, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { PrismaService } from 'src/prisma';
import { handleError, LogService } from 'src/utils';
import { SkillsService } from './skills.service';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { Permission } from 'src/utils/permissions';
import { Table } from 'src/constants';
import { CreateSkillDto } from './dto/create-skill.dto';

@Controller('masterdatas/skills')
export class SkillsController {
  constructor(
    private readonly skillsService: SkillsService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  @Post()
  @Permission(ModuleConstantKey.categories, 'r')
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

  @UseGuards(JwtAuthGuard)
  @Get('show/:id')
  @Permission(ModuleConstantKey.skills, 'r')
  async findOne(@Param('id') id: number) {
    try {
      const data = await this.skillsService.findOne(Number(id));

      if (!data) {
        throw new NotFoundException('Skills not found');
      }

      return {
        statusCode: 200,
        message: 'Skills fetched successfully',
        data: data,
      };
    } catch (error) {
      handleError(error, 'Error fetching Skills');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  @Permission(ModuleConstantKey.skills, 'd')
  async remove(@Query('id') id: number, @Request() req: any) {
    try {
      id = Number(id);
      const exist = await this.skillsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Skills #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        old_value: exist,
        item_type: Table.skills,
        userId: currentUserId,
      };

      const result = await this.skillsService.delete(id, log);

      return {
        statusCode: 200,
        message: 'Skills #' + id + ' deleted successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error deleting Skills');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post('store')
  @HttpCode(201)
  @Permission(ModuleConstantKey.skills, 'c')
  async create(@Body() data: CreateSkillDto, @Request() req) {
    const currentUserId = req.user.user_id;

    const log = {
      item_type: Table.skills,
      userId: currentUserId,
    };

    try {
      const result = await this.skillsService.create(data, log);

      return {
        statusCode: 201,
        message: 'Skill created successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error creating skill');
    }
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  @Permission(ModuleConstantKey.skills, 'u')
  async update(
    @Query('id') id: number,
    @Body() data: CreateSkillDto,
    @Request() req: any,
  ) {
    try {
      if (!id) {
        throw new BadRequestException('id is required');
      }

      id = Number(id);

      const exist = await this.skillsService.findOne(id);

      if (!exist) {
        throw new NotFoundException('Skills #' + id + ' not found');
      }

      const currentUserId = req.user.user_id;

      const log = {
        item_id: id,
        item_type: Table.skills,
        old_value: exist,
        userId: currentUserId,
      };

      const result = await this.skillsService.update(id, data, log);

      return {
        statusCode: 200,
        message: 'Skills updated successfully',
        data: result,
      };
    } catch (error) {
      handleError(error, 'Error updating Skills');
    }
  }
}
