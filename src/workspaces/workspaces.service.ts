import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { AddMemberDto } from './dto/add-member.dto';

@Injectable()
export class WorkspacesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateWorkspaceDto, userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { department_id: true },
    });

    if (!user?.department_id) {
      throw new ForbiddenException('User department not found');
    }

    const workspace = await this.prisma.workspace.create({
      data: {
        name: dto.name,
        description: dto.description,
        creator_id: userId,
        department_id: user.department_id,
        members: {
          create: {
            userId: userId,
            role: 'owner',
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
}
