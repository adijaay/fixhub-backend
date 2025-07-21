import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { handleError, LogService } from 'src/utils';

@Injectable()
export class ChangeRequestService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    // private uploadService: UploadService,
    // private emailService: EmailService,
    // private userService: UsersService,
  ) {}

  async findAll(data?: any, admin?: boolean) {
    const where: any = {};

    if (data.search) {
      where.OR = [{ title: { contains: data.search } }];
    }

    if (data.startDate && data.endDate) {
      where.created_at = {
        gte: new Date(data.startDate),
        lte: new Date(
          new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
        ),
      };
    }

    if (data.status) {
      where.status = data.status;
    }

    if (!admin) {
      where.created_by_id = data.currentUserId;
    }

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;

    const skip = (page - 1) * perPage;

    const sortBy = data.sortBy || 'created_at';
    const sortOrder = data.sortOrder === 'asc' ? 'asc' : 'desc';

    const totalItems = await this.prisma.change_Request.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.change_Request.findMany({
      where,
      skip: skip,
      take: perPage,
      orderBy: {
        [sortBy]: sortOrder,
      },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            image: true,
            Role: true,
          },
        },
      },
    });

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: items,
    };
  }

  async create(data: any, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      try {
        const result = await tx.change_Request.create({
          data: {
            title: data.title,
            description: data.description,
            priority: data.priority || 'low',
            environment: data.environment || 'development',
            type: data.type || 'bug',
            deadline: data.deadline ? new Date(data.deadline) : null,
            status: data.status || 'pending',
            userId: data.created_by_id,
            SubTask: data.subTasks
              ? {
                  create: data.subTasks.map((task) => ({
                    text: task.text,
                    completed: !!task.completed,
                  })),
                }
              : undefined,
            ApprovalChangeRequest: data.approvals
              ? {
                  create: data.approvals.map((approval) => ({
                    role: approval.role,
                    approved: !!approval.approved,
                  })),
                }
              : undefined,
          },
          include: {
            SubTask: true,
            ApprovalChangeRequest: true,
          },
        });

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        return result;
      } catch (error) {
        handleError(error, 'Error creating change');
      }
    });

    return transaction;
  }

  async update(id: string, data: any, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      try {
        await tx.change_Request.update({
          where: { id },
          data: {
            title: data.title,
            description: data.description,
            priority: data.priority,
            environment: data.environment,
            type: data.type,
            deadline: data.deadline ? new Date(data.deadline) : undefined,
            status: data.status,
            updated_at: new Date(),
          },
        });

        // Optional: Replace SubTasks if provided
        if (data.subTasks) {
          // Delete old
          await tx.subTask.deleteMany({ where: { changeRequestId: id } });
          // Create new
          await tx.subTask.createMany({
            data: data.subTasks.map((task) => ({
              changeRequestId: id,
              text: task.text,
              completed: !!task.completed,
            })),
          });
        }

        // Optional: Replace Approvals if provided
        if (data.approvals) {
          await tx.approvalChangeRequest.deleteMany({
            where: { changeRequestId: id },
          });
          await tx.approvalChangeRequest.createMany({
            data: data.approvals.map((approval) => ({
              changeRequestId: id,
              role: approval.role,
              approved: !!approval.approved,
            })),
          });
        }

        const result = await tx.change_Request.findUnique({
          where: { id },
          include: {
            SubTask: true,
            ApprovalChangeRequest: true,
          },
        });

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        return result;
      } catch (error) {
        handleError(error, 'Error updating change');
      }
    });

    return transaction;
  }

  async delete(id: string, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      try {
        // await tx.subTask.deleteMany({ where: { changeRequestId: id } });
        // await tx.approvalChangeRequest.deleteMany({
        //   where: { changeRequestId: id },
        // });

        const deleted = await tx.change_Request.delete({
          where: { id },
        });

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            deleted,
            logs.userId,
            tx,
          );
        }

        return deleted;
      } catch (error) {
        handleError(error, 'Error deleting change');
      }
    });

    return transaction;
  }

  async findOne(id: string) {
    return await this.prisma.change_Request.findUnique({
      where: { id },
      include: {
        SubTask: true,
        ApprovalChangeRequest: true,
      },
    });
  }
}
