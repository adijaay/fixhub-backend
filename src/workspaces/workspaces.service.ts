import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';

@Injectable()
export class WorkspacesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateWorkspaceDto, userId: number) {
    const MAX_WORKSPACES_PER_USER = 5;

    const ownedCount = await this.prisma.workspaceMember.count({
      where: { userId, role: 'owner', workspace: { deleted_at: null } },
    });

    if (ownedCount >= MAX_WORKSPACES_PER_USER) {
      throw new ForbiddenException(
        `Maximum ${MAX_WORKSPACES_PER_USER} workspaces allowed per user`,
      );
    }

    const DEFAULT_COLUMNS = [
      { name: 'Backlog', color: '#6b7280', is_default: true },
      { name: 'To Do', color: '#003B71', is_default: false },
      { name: 'In Progress', color: '#FFD700', is_default: false },
      { name: 'Review', color: '#001F3F', is_default: false },
      { name: 'Done', color: '#002B5C', is_default: false },
    ];

    const workspace = await this.prisma.workspace.create({
      data: {
        name: dto.name,
        description: dto.description,
        creator_id: userId,
        members: {
          create: {
            userId: userId,
            role: 'owner',
          },
        },
        columns: {
          create: DEFAULT_COLUMNS.map((col, i) => ({
            name: col.name,
            color: col.color,
            order: i,
            is_default: col.is_default,
          })),
        },
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        columns: {
          orderBy: { order: 'asc' },
        },
      },
    });

    return workspace;
  }

  async findAll(userId: number) {
    const workspaces = await this.prisma.workspace.findMany({
      where: {
        deleted_at: null,
        members: {
          some: {
            userId: userId,
          },
        },
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            tasks: {
              where: {
                deleted_at: null,
              },
            },
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
    });

    return workspaces;
  }

  async findOne(id: number, userId: number) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id, deleted_at: null },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            tasks: {
              where: {
                deleted_at: null,
              },
            },
          },
        },
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const isMember = workspace.members.some((m) => m.userId === userId);
    if (!isMember) {
      throw new ForbiddenException('You are not a member of this workspace');
    }

    return workspace;
  }

  async update(id: number, dto: UpdateWorkspaceDto, userId: number) {
    const workspace = await this.findOne(id, userId);

    const isOwner = workspace.members.some(
      (m) => m.userId === userId && m.role === 'owner',
    );
    if (!isOwner) {
      throw new ForbiddenException('Only workspace owner can update workspace');
    }

    return this.prisma.workspace.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });
  }

  async remove(id: number, userId: number) {
    const workspace = await this.findOne(id, userId);

    const isOwner = workspace.members.some(
      (m) => m.userId === userId && m.role === 'owner',
    );
    if (!isOwner) {
      throw new ForbiddenException('Only workspace owner can delete workspace');
    }

    return this.prisma.workspace.update({
      where: { id },
      data: {
        deleted_at: new Date(),
      },
    });
  }

  async addMember(workspaceId: number, dto: AddMemberDto, userId: number) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwnerOrAdmin = workspace.members.some(
      (m) => m.userId === userId && (m.role === 'owner' || m.role === 'admin'),
    );
    if (!isOwnerOrAdmin) {
      throw new ForbiddenException('Only workspace owner or admin can add members');
    }

    const existingMember = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: workspaceId,
          userId: dto.user_id,
        },
      },
    });

    if (existingMember) {
      throw new ForbiddenException('User is already a member of this workspace');
    }

    const member = await this.prisma.workspaceMember.create({
      data: {
        workspaceId: workspaceId,
        userId: dto.user_id,
        role: dto.role || 'member',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return member;
  }

  async removeMember(workspaceId: number, memberId: number, userId: number) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwnerOrAdmin = workspace.members.some(
      (m) => m.userId === userId && (m.role === 'owner' || m.role === 'admin'),
    );
    if (!isOwnerOrAdmin) {
      throw new ForbiddenException('Only workspace owner or admin can remove members');
    }

    const member = await this.prisma.workspaceMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.workspaceId !== workspaceId) {
      throw new NotFoundException('Member not found in this workspace');
    }

    if (member.role === 'owner') {
      throw new ForbiddenException('Cannot remove workspace owner');
    }

    const currentUser = workspace.members.find((m) => m.userId === userId);
    if (member.role === 'admin' && currentUser?.role !== 'owner') {
      throw new ForbiddenException('Only workspace owner can remove admins');
    }

    return this.prisma.workspaceMember.delete({
      where: { id: memberId },
    });
  }

  async updateMemberRole(
    workspaceId: number,
    memberId: number,
    role: string,
    userId: number,
  ) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwner = workspace.members.some(
      (m) => m.userId === userId && m.role === 'owner',
    );
    if (!isOwner) {
      throw new ForbiddenException('Only workspace owner can update member roles');
    }

    if (!['member', 'admin'].includes(role)) {
      throw new ForbiddenException('Invalid role. Must be "member" or "admin"');
    }

    const member = await this.prisma.workspaceMember.findUnique({
      where: { id: memberId },
    });

    if (!member || member.workspaceId !== workspaceId) {
      throw new NotFoundException('Member not found in this workspace');
    }

    if (member.role === 'owner') {
      throw new ForbiddenException('Cannot change workspace owner role');
    }

    return this.prisma.workspaceMember.update({
      where: { id: memberId },
      data: { role },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  async getColumns(workspaceId: number, userId: number) {
    await this.findOne(workspaceId, userId);

    let columns = await this.prisma.workspaceColumn.findMany({
      where: { workspace_id: workspaceId },
      orderBy: { order: 'asc' },
    });

    // Auto-create default columns if none exist
    if (columns.length === 0) {
      const DEFAULT_COLUMNS = [
        { name: 'Backlog', color: '#6b7280', is_default: true },
        { name: 'To Do', color: '#003B71', is_default: false },
        { name: 'In Progress', color: '#FFD700', is_default: false },
        { name: 'Review', color: '#001F3F', is_default: false },
        { name: 'Done', color: '#002B5C', is_default: false },
      ];

      for (let i = 0; i < DEFAULT_COLUMNS.length; i++) {
        await this.prisma.workspaceColumn.create({
          data: {
            workspace_id: workspaceId,
            ...DEFAULT_COLUMNS[i],
            order: i,
          },
        });
      }

      columns = await this.prisma.workspaceColumn.findMany({
        where: { workspace_id: workspaceId },
        orderBy: { order: 'asc' },
      });
    }

    return columns;
  }

  async createColumn(workspaceId: number, dto: any, userId: number) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwnerOrAdmin = workspace.members.some(
      (m) => m.userId === userId && (m.role === 'owner' || m.role === 'admin'),
    );
    if (!isOwnerOrAdmin) {
      throw new ForbiddenException('Only workspace owner or admin can manage columns');
    }

    const existingColumn = await this.prisma.workspaceColumn.findFirst({
      where: {
        workspace_id: workspaceId,
        name: dto.name,
      },
    });

    if (existingColumn) {
      throw new ForbiddenException('Column name already exists');
    }

    const maxOrder = await this.prisma.workspaceColumn.aggregate({
      where: { workspace_id: workspaceId },
      _max: { order: true },
    });

    return this.prisma.workspaceColumn.create({
      data: {
        workspace_id: workspaceId,
        name: dto.name,
        color: dto.color || '#6b7280',
        order: (maxOrder._max.order || 0) + 1,
        is_default: dto.is_default || false,
      },
    });
  }

  async updateColumn(workspaceId: number, columnId: number, dto: any, userId: number) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwnerOrAdmin = workspace.members.some(
      (m) => m.userId === userId && (m.role === 'owner' || m.role === 'admin'),
    );
    if (!isOwnerOrAdmin) {
      throw new ForbiddenException('Only workspace owner or admin can manage columns');
    }

    const column = await this.prisma.workspaceColumn.findUnique({
      where: { id: columnId },
    });

    if (!column || column.workspace_id !== workspaceId) {
      throw new NotFoundException('Column not found');
    }

    if (dto.name) {
      const existingColumn = await this.prisma.workspaceColumn.findFirst({
        where: {
          workspace_id: workspaceId,
          name: dto.name,
          id: { not: columnId },
        },
      });

      if (existingColumn) {
        throw new ForbiddenException('Column name already exists');
      }

      // Cascade rename to tasks
      if (dto.name !== column.name) {
        await this.prisma.task.updateMany({
          where: { workspace_id: workspaceId, status: column.name },
          data: { status: dto.name },
        });
      }
    }

    return this.prisma.workspaceColumn.update({
      where: { id: columnId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.color !== undefined && { color: dto.color }),
        ...(dto.order !== undefined && { order: dto.order }),
        ...(dto.is_default !== undefined && { is_default: dto.is_default }),
      },
    });
  }

  async deleteColumn(workspaceId: number, columnId: number, userId: number) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwnerOrAdmin = workspace.members.some(
      (m) => m.userId === userId && (m.role === 'owner' || m.role === 'admin'),
    );
    if (!isOwnerOrAdmin) {
      throw new ForbiddenException('Only workspace owner or admin can manage columns');
    }

    const column = await this.prisma.workspaceColumn.findUnique({
      where: { id: columnId },
    });

    if (!column || column.workspace_id !== workspaceId) {
      throw new NotFoundException('Column not found');
    }

    const defaultColumn = await this.prisma.workspaceColumn.findFirst({
      where: {
        workspace_id: workspaceId,
        is_default: true,
        id: { not: columnId },
      },
    });

    if (!defaultColumn) {
      throw new ForbiddenException('Cannot delete column. Set another column as default first');
    }

    await this.prisma.task.updateMany({
      where: {
        workspace_id: workspaceId,
        status: column.name,
      },
      data: {
        status: defaultColumn.name,
      },
    });

    return this.prisma.workspaceColumn.delete({
      where: { id: columnId },
    });
  }

  async reorderColumns(workspaceId: number, columnIds: number[], userId: number) {
    const workspace = await this.findOne(workspaceId, userId);

    const isOwnerOrAdmin = workspace.members.some(
      (m) => m.userId === userId && (m.role === 'owner' || m.role === 'admin'),
    );
    if (!isOwnerOrAdmin) {
      throw new ForbiddenException('Only workspace owner or admin can manage columns');
    }

    const columns = await this.prisma.workspaceColumn.findMany({
      where: { workspace_id: workspaceId },
    });

    const columnIdSet = new Set(columns.map((c) => c.id));
    for (const id of columnIds) {
      if (!columnIdSet.has(id)) {
        throw new NotFoundException(`Column ${id} not found in this workspace`);
      }
    }

    const updates = columnIds.map((id, index) =>
      this.prisma.workspaceColumn.update({
        where: { id },
        data: { order: index },
      }),
    );

    await this.prisma.$transaction(updates);

    return this.getColumns(workspaceId, userId);
  }
}
