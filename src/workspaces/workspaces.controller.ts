import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseIntPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';

@Controller('workspaces')
@UseGuards(JwtAuthGuard)
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Post()
  async create(@Body() dto: CreateWorkspaceDto, @Request() req) {
    const userId = req.user.user_id;
    const workspace = await this.workspacesService.create(dto, userId);
    return {
      statusCode: 201,
      message: 'Workspace created successfully',
      data: workspace,
    };
  }

  @Get()
  async findAll(@Request() req) {
    const userId = req.user.user_id;
    const workspaces = await this.workspacesService.findAll(userId);
    return {
      statusCode: 200,
      data: workspaces,
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const userId = req.user.user_id;
    const workspace = await this.workspacesService.findOne(id, userId);
    return {
      statusCode: 200,
      data: workspace,
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWorkspaceDto,
    @Request() req,
  ) {
    const userId = req.user.user_id;
    const workspace = await this.workspacesService.update(id, dto, userId);
    return {
      statusCode: 200,
      message: 'Workspace updated successfully',
      data: workspace,
    };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const userId = req.user.user_id;
    await this.workspacesService.remove(id, userId);
    return {
      statusCode: 200,
      message: 'Workspace deleted successfully',
    };
  }

  @Post(':id/members')
  async addMember(
    @Param('id', ParseIntPipe) workspaceId: number,
    @Body() dto: AddMemberDto,
    @Request() req,
  ) {
    const userId = req.user.user_id;
    const member = await this.workspacesService.addMember(
      workspaceId,
      dto,
      userId,
    );
    return {
      statusCode: 201,
      message: 'Member added successfully',
      data: member,
    };
  }

  @Delete(':id/members/:memberId')
  async removeMember(
    @Param('id', ParseIntPipe) workspaceId: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Request() req,
  ) {
    const userId = req.user.user_id;
    await this.workspacesService.removeMember(workspaceId, memberId, userId);
    return {
      statusCode: 200,
      message: 'Member removed successfully',
    };
  }

  @Patch(':id/members/:memberId/role')
  async updateMemberRole(
    @Param('id', ParseIntPipe) workspaceId: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @Body('role') role: string,
    @Request() req,
  ) {
    const userId = req.user.user_id;
    const member = await this.workspacesService.updateMemberRole(
      workspaceId,
      memberId,
      role,
      userId,
    );
    return {
      statusCode: 200,
      message: 'Member role updated successfully',
      data: member,
    };
  }
}
