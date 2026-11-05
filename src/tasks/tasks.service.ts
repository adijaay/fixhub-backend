import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateTaskDto, userId: number) {
    // Verify user is member of workspace
    const membership = await this.prisma.workspaceMember.findFirst({
      where: {
        workspaceId: dto.workspace_id,
        userId: userId,
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this workspace');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { department_id: true },
    });

    if (!user?.department_id) {
      throw new NotFoundException('User department not found');
    }

    return this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description,
        priority: dto.priority || 'MEDIUM',
        due_date: dto.due_date ? new Date(dto.due_date) : null,
        assignee_id: dto.assignee_id,
        creator_id: userId,
        department_id: user.department_id,
        workspace_id: dto.workspace_id,
        status: dto.status || 'BACKLOG',
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
        workspace: { select: { id: true, name: true } },
      },
    });
  }

  async findAll(query: any, userId: number, isAdmin: boolean) {
    const { search, page = 1, per_page = 50, status, workspace_id } = query;

    const where: any = { deleted_at: null };

    if (!isAdmin) {
      // Get user's workspace memberships
      const memberships = await this.prisma.workspaceMember.findMany({
        where: { userId: userId },
        select: { workspaceId: true },
      });
      const workspaceIds = memberships.map((m) => m.workspaceId);

      if (workspace_id) {
        // Specific workspace requested - verify membership
        if (!workspaceIds.includes(Number(workspace_id))) {
          throw new ForbiddenException('You are not a member of this workspace');
        }
        where.workspace_id = Number(workspace_id);
      } else {
        // Show tasks from all user's workspaces
        where.workspace_id = { in: workspaceIds };
      }
    } else {
      if (workspace_id) {
        where.workspace_id = Number(workspace_id);
      }
    }

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const skip = (Number(page) - 1) * Number(per_page);

    const [data, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: {
          assignee: { select: { id: true, name: true, email: true, image: true } },
          creator: { select: { id: true, name: true, email: true } },
          department: { select: { id: true, name: true } },
          workspace: { select: { id: true, name: true } },
        },
        orderBy: [{ order: 'asc' }, { created_at: 'desc' }],
        skip,
        take: Number(per_page),
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      total_items: total,
      total_pages: Math.ceil(total / Number(per_page)),
      current_page: Number(page),
      per_page: Number(per_page),
      data,
    };
  }

  async findOne(id: number) {
    const task = await this.prisma.task.findUnique({
      where: { id, deleted_at: null },
      include: {
        assignee: { select: { id: true, name: true, email: true, image: true } },
        creator: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true } },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  async update(id: number, dto: UpdateTaskDto) {
    const task = await this.prisma.task.findUnique({
      where: { id, deleted_at: null },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return this.prisma.task.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        priority: dto.priority,
        due_date: dto.due_date ? new Date(dto.due_date) : null,
        assignee_id: dto.assignee_id,
        status: dto.status,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async move(id: number, status: any, order: number, userId: number) {
    const task = await this.prisma.task.findUnique({
      where: { id, deleted_at: null },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    // Check if user is member of the workspace
    if (task.workspace_id) {
      const membership = await this.prisma.workspaceMember.findFirst({
        where: {
          workspaceId: task.workspace_id,
          userId: userId,
        },
      });

      if (!membership) {
        throw new ForbiddenException('You are not a member of this workspace');
      }
    }

    return this.prisma.task.update({
      where: { id },
      data: { status, order },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
    });
  }

  async remove(id: number) {
    const task = await this.prisma.task.findUnique({
      where: { id, deleted_at: null },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.prisma.task.update({
      where: { id },
      data: { deleted_at: new Date() },
    });

    return { message: 'Task deleted successfully' };
  }
}
