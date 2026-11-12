import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { handleError, LogService, UploadService } from 'src/utils';
import { CRMSv2_MESSAGES } from './constants';
import { generateRequestNumber } from './helpers/request-number.helper';
import { validateTransition } from './helpers/workflow.helper';
import { IPaginatedResult } from './interfaces';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class Crmsv2Service {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
    private notificationsService: NotificationsService,
  ) {}

  async create(
    dto: any,
    documents: Express.Multer.File[],
    userId: number,
    logs: any,
  ): Promise<any> {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      try {
        const requestNumber = await generateRequestNumber(prisma);

        const sanitizedData = {
          ...dto,
          subTasks: Array.isArray(dto.subTasks)
            ? dto.subTasks.filter((t: any) => t && t.text)
            : [],
          approvals: Array.isArray(dto.approvals)
            ? dto.approvals.filter((a: any) => a && a.approvalOrder)
            : [],
        };

        const result = await tx.cRMSv2_ChangeRequest.create({
          data: {
            requestNumber,
            title: sanitizedData.title,
            description: sanitizedData.description,
            type: sanitizedData.type || 'STANDARD',
            priority: sanitizedData.priority || 'MEDIUM',
            environment: sanitizedData.environment || 'DEVELOPMENT',
            riskLevel: sanitizedData.riskLevel,
            impactAnalysis: sanitizedData.impactAnalysis || undefined,
            rollbackPlan: sanitizedData.rollbackPlan,
            startDatetime: sanitizedData.startDatetime
              ? new Date(sanitizedData.startDatetime)
              : undefined,
            endDatetime: sanitizedData.endDatetime
              ? new Date(sanitizedData.endDatetime)
              : undefined,
            deadline: sanitizedData.deadline
              ? new Date(sanitizedData.deadline)
              : undefined,
            justification: sanitizedData.justification,
            source: sanitizedData.source || 'manual',
            createdById: userId,
            assignedToId: sanitizedData.assignedToId || undefined,
            category: sanitizedData.category || undefined,
            subTasks:
              sanitizedData.subTasks.length > 0
                ? {
                    create: sanitizedData.subTasks.map((task: any) => ({
                      text: task.text || '',
                      completed: !!task.completed,
                      sortOrder: task.sortOrder || 0,
                    })),
                  }
                : undefined,
            approvals:
              sanitizedData.approvals.length > 0
                ? {
                    create: sanitizedData.approvals.map((approval: any) => ({
                      approverId: approval.approverId || undefined,
                      roleName: approval.roleName || undefined,
                      approvalOrder: approval.approvalOrder || 1,
                      transitionType: approval.transitionType || undefined,
                    })),
                  }
                : undefined,
          },
        });

        // Create initial history entry
        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: result.id,
            userId,
            action: 'CREATED',
            description: 'Change request created',
            toStatus: 'DRAFT' as any,
          },
        });

        // Handle document uploads
        if (documents && documents.length > 0) {
          await this.handleDocuments(documents, result.id, userId, tx);
        }

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        const fullResult = await tx.cRMSv2_ChangeRequest.findUnique({
          where: { id: result.id },
          include: {
            subTasks: true,
            approvals: true,
            documents: { include: { document: true } },
            createdBy: { select: { name: true, email: true, image: true } },
            assignedTo: {
              select: { name: true, email: true, image: true },
            },
          },
        });

        return fullResult;
      } catch (error) {
        handleError(error, 'Error creating change request');
      }
    });

    // Notify assigned user if exists
    if (transaction && transaction.assignedToId) {
      await this.notificationsService.notifyWorkflowEvent({
        type: 'CREATED',
        changeRequestId: transaction.id,
        actorId: userId,
        recipientIds: [transaction.assignedToId],
        title: `Change Request "${transaction.title}" Assigned to You`,
        body:
          transaction.description?.substring(0, 200) ||
          'A change request has been assigned to you.',
        sendEmail: true,
      });
    }

    // Notify approvers
    if (transaction && transaction.approvals?.length > 0) {
      const approverIds = transaction.approvals
        .map((a: any) => a.approverId)
        .filter((id: any) => id && id !== userId); // exclude creator

      if (approverIds.length > 0) {
        await this.notificationsService.notifyWorkflowEvent({
          type: 'CREATED',
          changeRequestId: transaction.id,
          actorId: userId,
          recipientIds: [...new Set(approverIds)], // unique
          title: `Change Request "${transaction.title}" - You are assigned as approver`,
          body:
            transaction.description?.substring(0, 200) ||
            'You have been assigned to approve this change request.',
          sendEmail: true,
        });
      }
    }

    return transaction;
  }

  async findAll(
    data: any,
    canViewAll?: boolean,
  ): Promise<IPaginatedResult<any>> {
    const conditions: any[] = [{ deletedAt: null }];

    if (data.search) {
      conditions.push({
        OR: [
          { title: { contains: data.search } },
          { requestNumber: { contains: data.search } },
          { description: { contains: data.search } },
        ],
      });
    }

    if (data.status) {
      conditions.push({ status: data.status });
    }

    if (data.type) {
      conditions.push({ type: data.type });
    }

    if (data.priority) {
      conditions.push({ priority: data.priority });
    }

    if (data.environment) {
      conditions.push({ environment: data.environment });
    }

    if (data.createdById) {
      conditions.push({ createdById: Number(data.createdById) });
    }

    if (data.assignedToId) {
      conditions.push({ assignedToId: Number(data.assignedToId) });
    }

    if (data.category) {
      conditions.push({ category: data.category });
    }

    if (data.startDate && data.endDate) {
      conditions.push({
        createdAt: {
          gte: new Date(data.startDate),
          lte: new Date(
            new Date(data.endDate).setDate(
              new Date(data.endDate).getDate() + 1,
            ),
          ),
        },
      });
    }

    if (!canViewAll && data.currentUserId) {
      conditions.push({
        OR: [
          { createdById: Number(data.currentUserId) },
          { assignedToId: Number(data.currentUserId) },
          { approvals: { some: { approverId: Number(data.currentUserId) } } },
        ],
      });
    }

    const where = { AND: conditions };

    const page = Number(data.page) || 1;
    const perPage = Number(data.per_page) || 10;
    const skip = (page - 1) * perPage;

    // Map snake_case sort keys from client to camelCase for Prisma
    const sortFieldMap: Record<string, string> = {
      created_at: 'createdAt',
      updated_at: 'updatedAt',
      deleted_at: 'deletedAt',
      request_number: 'requestNumber',
      risk_level: 'riskLevel',
      rollback_plan: 'rollbackPlan',
      start_datetime: 'startDatetime',
      end_datetime: 'endDatetime',
      assigned_to_id: 'assignedToId',
      created_by_id: 'createdById',
    };
    const rawSortBy = data.sortBy || 'createdAt';
    const sortBy = sortFieldMap[rawSortBy] || rawSortBy;
    const sortOrder = data.sortOrder === 'asc' ? 'asc' : 'desc';

    const totalItems = await this.prisma.cRMSv2_ChangeRequest.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.cRMSv2_ChangeRequest.findMany({
      where,
      skip,
      take: perPage,
      orderBy: { [sortBy]: sortOrder },
      include: {
        subTasks: { orderBy: { sortOrder: 'asc' } },
        approvals: true,
        createdBy: {
          select: { id: true, name: true, email: true, image: true },
        },
        assignedTo: {
          select: { id: true, name: true, email: true, image: true },
        },
        _count: { select: { comments: true, documents: true } },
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

  async findOne(id: string): Promise<any> {
    const item = await this.prisma.cRMSv2_ChangeRequest.findUnique({
      where: { id },
      include: {
        subTasks: { orderBy: { sortOrder: 'asc' } },
        approvals: {
          orderBy: { approvalOrder: 'asc' },
          include: {
            approver: { select: { id: true, name: true, email: true } },
          },
        },
        documents: {
          include: { document: true },
        },
        comments: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        histories: {
          include: {
            user: {
              select: { id: true, name: true, email: true, image: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        createdBy: {
          select: { id: true, name: true, email: true, image: true },
        },
        assignedTo: {
          select: { id: true, name: true, email: true, image: true },
        },
        cancellationRequestedByUser: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!item || item.deletedAt) {
      throw new NotFoundException(CRMSv2_MESSAGES.NOT_FOUND);
    }

    // Add autoCloseAt for IMPLEMENTED status (fallback to updatedAt for legacy data)
    if (item.status === 'IMPLEMENTED') {
      const baseTime = item.implementedAt ?? item.updatedAt;
      const autoCloseAt = new Date(baseTime.getTime() + 24 * 60 * 60 * 1000);
      return { ...item, autoCloseAt: autoCloseAt.toISOString() };
    }

    return item;
  }

  async update(
    id: string,
    dto: any,
    documents: Express.Multer.File[],
    userId: number,
    logs: any,
  ): Promise<any> {
    const existing = await this.findOne(id);

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: {
            title: dto.title ?? existing.title,
            description: dto.description ?? existing.description,
            type: dto.type ?? existing.type,
            priority: dto.priority ?? existing.priority,
            environment: dto.environment ?? existing.environment,
            riskLevel: dto.riskLevel ?? existing.riskLevel,
            impactAnalysis: dto.impactAnalysis ?? existing.impactAnalysis,
            rollbackPlan: dto.rollbackPlan ?? existing.rollbackPlan,
            startDatetime: dto.startDatetime
              ? new Date(dto.startDatetime)
              : existing.startDatetime,
            endDatetime: dto.endDatetime
              ? new Date(dto.endDatetime)
              : existing.endDatetime,
            deadline: dto.deadline
              ? new Date(dto.deadline)
              : existing.deadline,
            justification: dto.justification ?? existing.justification,
            assignedToId:
              dto.assignedToId ?? existing.assignedToId,
            category: dto.category ?? existing.category,
          },
        });

        // Replace subTasks if provided
        if (dto.subTasks) {
          await tx.cRMSv2_SubTask.deleteMany({
            where: { changeRequestId: id },
          });
          const validSubTasks = Array.isArray(dto.subTasks)
            ? dto.subTasks.filter((t: any) => t && t.text)
            : [];
          if (validSubTasks.length > 0) {
            await tx.cRMSv2_SubTask.createMany({
              data: validSubTasks.map((task: any) => ({
                changeRequestId: id,
                text: task.text,
                completed: !!task.completed,
                sortOrder: task.sortOrder || 0,
              })),
            });
          }
        }

        // Replace approvals if provided
        if (dto.approvals) {
          await tx.cRMSv2_Approval.deleteMany({
            where: { changeRequestId: id },
          });
          const validApprovals = Array.isArray(dto.approvals)
            ? dto.approvals.filter((a: any) => a && a.approvalOrder)
            : [];
          if (validApprovals.length > 0) {
            await tx.cRMSv2_Approval.createMany({
              data: validApprovals.map((approval: any) => ({
                changeRequestId: id,
                approverId: approval.approverId || undefined,
                roleName: approval.roleName || undefined,
                approvalOrder: approval.approvalOrder || 1,
                transitionType: approval.transitionType || undefined,
              })),
            });
          }
        }

        // Delete documents if requested
        if (dto.deletedDocIds?.length) {
          await tx.cRMSv2_Document.deleteMany({
            where: {
              id: { in: dto.deletedDocIds },
              changeRequestId: id,
            },
          });
        }

        // Add new documents
        if (documents && documents.length > 0) {
          await this.handleDocuments(documents, id, userId, tx);
        }

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            { id, ...dto },
            logs.userId,
            tx,
          );
        }

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error updating change request');
      }
    });

    return transaction;
  }

  async toggleSubtask(changeRequestId: string, subtaskId: number): Promise<any> {
    const subtask = await this.prisma.cRMSv2_SubTask.findFirst({
      where: { id: subtaskId, changeRequestId },
    });

    if (!subtask) {
      throw new NotFoundException('Subtask not found');
    }

    return this.prisma.cRMSv2_SubTask.update({
      where: { id: subtaskId },
      data: { completed: !subtask.completed },
    });
  }

  async delete(id: string, userId: number, canDeleteAll: boolean, logs: any): Promise<any> {
    const existing = await this.findOne(id);

    // Only allow delete for DRAFT, REJECTED, or CANCELLED status
    const allowedStatuses = ['DRAFT', 'REJECTED', 'CANCELLED'];
    if (!allowedStatuses.includes(existing.status)) {
      throw new BadRequestException(
        `Cannot delete request with status ${existing.status}. Only DRAFT, REJECTED, or CANCELLED requests can be deleted.`,
      );
    }

    // Check ownership: canDeleteAll OR must be creator
    if (!canDeleteAll && existing.createdById !== userId) {
      throw new ForbiddenException(
        'You can only delete your own requests',
      );
    }

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        // Find and delete physical files
        const docs = await tx.cRMSv2_Document.findMany({
          where: { changeRequestId: id },
          include: { document: true },
        });

        for (const doc of docs) {
          if (doc.document?.filepath) {
            const filepath = path.join(
              process.cwd(),
              'public',
              'assets',
              'documents',
              'crmsv2',
              doc.document.filepath,
            );
            try {
              await fs.unlink(filepath);
            } catch {
              // File might not exist, continue
            }
          }
        }

        // Soft delete
        const result = await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: { deletedAt: new Date() },
        });

        // Record history
        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: 'DELETED',
            description: 'Change request deleted (soft)',
            fromStatus: existing.status,
          },
        });

        if (logs) {
          await this.logService.deleteLog(
            id,
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        return result;
      } catch (error) {
        handleError(error, 'Error deleting change request');
      }
    });

    return transaction;
  }

  async submit(
    id: string,
    dto: any,
    userId: number,
  ): Promise<any> {
    const result = await this.transitionStatus(id, 'IN_REVIEW', userId, dto?.notes);

    // Notify approvers about submission
    const changeRequest = await this.prisma.cRMSv2_ChangeRequest.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        createdById: true,
        approvals: {
          select: { approverId: true },
        },
      },
    });

    if (changeRequest) {
      const approverIds = changeRequest.approvals
        .map(a => a.approverId)
        .filter((id): id is number => id !== null);

      if (approverIds.length > 0) {
        await this.notificationsService.notifyWorkflowEvent({
          type: 'SUBMITTED',
          changeRequestId: id,
          actorId: userId,
          recipientIds: approverIds,
          title: `Change Request "${changeRequest.title}" Moved to In Review`,
          body: `A change request has been moved to In Review status.`,
          sendEmail: true,
        });
      }
    }

    return result;
  }

  async approve(
    id: string,
    dto: any,
    userId: number,
  ): Promise<any> {
    const changeRequest = await this.findOne(id);

    // Only find GENERAL approvals (for IN_APPROVAL → IN_PROGRESS)
    const pendingApproval = changeRequest.approvals?.find(
      (a: any) =>
        a.status === 'PENDING' &&
        !a.transitionType && // Only general approvals (transitionType: null)
        (a.approverId === userId || !a.approverId),
    );

    if (changeRequest.approvals?.length > 0) {
      // Check sequential approval order
      const firstPending = changeRequest.approvals
        .filter((a: any) => a.status === 'PENDING')
        .sort((a: any, b: any) => a.approvalOrder - b.approvalOrder)[0];

      if (
        pendingApproval &&
        pendingApproval.id !== firstPending?.id
      ) {
        throw new BadRequestException(
          'Previous approvals must be completed first',
        );
      }
    }

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        // Mark the approval as approved
        if (pendingApproval) {
          await tx.cRMSv2_Approval.update({
            where: { id: pendingApproval.id },
            data: {
              status: 'APPROVED',
              comment: dto?.comment,
              approvedAt: new Date(),
            },
          });
        }

        // Check if all relevant approvals are done
        // Only check general approvals (for IN_APPROVAL → IN_PROGRESS transition)
        const relevantApprovals = await tx.cRMSv2_Approval.findMany({
          where: {
            changeRequestId: id,
            transitionType: null, // Only general approvals
          },
        });

        const allApproved = relevantApprovals.every(
          (a) => a.status === 'APPROVED' || a.status === 'SKIPPED',
        );

        // When all approvals complete: IN_APPROVAL → IN_PROGRESS
        if (allApproved) {
          validateTransition(changeRequest.status, 'IN_PROGRESS');

          await tx.cRMSv2_ChangeRequest.update({
            where: { id },
            data: { status: 'IN_PROGRESS' as any },
          });

          await tx.cRMSv2_History.create({
            data: {
              changeRequestId: id,
              userId,
              action: 'IN_PROGRESS',
              description: 'All approvals completed, moving to implementation',
              fromStatus: changeRequest.status as any,
              toStatus: 'IN_PROGRESS' as any,
            },
          });
        } else {
          // Individual approval recorded, status stays IN_APPROVAL
          await tx.cRMSv2_History.create({
            data: {
              changeRequestId: id,
              userId,
              action: 'APPROVED',
              description: `Approved by user #${userId}`,
              fromStatus: changeRequest.status as any,
              toStatus: changeRequest.status as any,
            },
          });
        }

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error approving change request');
      }
    });

    // Notify creator about approval
    if (transaction) {
      const changeRequest = await this.prisma.cRMSv2_ChangeRequest.findUnique({
        where: { id },
        select: { id: true, title: true, createdById: true },
      });

      if (changeRequest) {
        await this.notificationsService.notifyWorkflowEvent({
          type: 'APPROVED',
          changeRequestId: id,
          actorId: userId,
          recipientIds: [changeRequest.createdById],
          title: `Change Request "${changeRequest.title}" Approved`,
          body: dto?.comment || `Your change request has been approved.`,
          sendEmail: true,
        });
      }
    }

    return transaction;
  }

  async reject(
    id: string,
    dto: any,
    userId: number,
  ): Promise<any> {
    const changeRequest = await this.findOne(id);

    validateTransition(changeRequest.status, 'REJECTED');

    // Check authorization: creator, assigner, or approver with pending approval
    const isCreator = changeRequest.createdById === userId;
    const isAssigner = changeRequest.assignedToId === userId;
    const hasApprovalAuthority = await this.prisma.cRMSv2_Approval.findFirst({
      where: { changeRequestId: id, approverId: userId, status: 'PENDING' },
    });

    if (!isCreator && !isAssigner && !hasApprovalAuthority) {
      throw new BadRequestException(
        'You are not authorized to reject this request',
      );
    }

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        // Mark pending approvals as rejected
        await tx.cRMSv2_Approval.updateMany({
          where: {
            changeRequestId: id,
            status: 'PENDING',
          },
          data: { status: 'REJECTED' as any },
        });

        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: { status: 'REJECTED' as any },
        });

        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: 'REJECTED',
            description: dto?.reason || 'Rejected',
            fromStatus: changeRequest.status as any,
            toStatus: 'REJECTED' as any,
          },
        });

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error rejecting change request');
      }
    });

    // Notify creator about rejection
    if (transaction) {
      const changeRequest = await this.prisma.cRMSv2_ChangeRequest.findUnique({
        where: { id },
        select: { id: true, title: true, createdById: true },
      });

      if (changeRequest) {
        await this.notificationsService.notifyWorkflowEvent({
          type: 'REJECTED',
          changeRequestId: id,
          actorId: userId,
          recipientIds: [changeRequest.createdById],
          title: `Change Request "${changeRequest.title}" Rejected`,
          body: dto?.reason || `Your change request has been rejected.`,
          sendEmail: true,
        });
      }
    }

    return transaction;
  }

  async cancel(
    id: string,
    reason: string,
    userId: number,
  ): Promise<any> {
    const changeRequest = await this.findOne(id);

    // Check authorization: creator, assigner, or approver with pending approval
    const isCreator = changeRequest.createdById === userId;
    const isAssigner = changeRequest.assignedToId === userId;
    const hasApprovalAuthority = await this.prisma.cRMSv2_Approval.findFirst({
      where: { changeRequestId: id, approverId: userId, status: 'PENDING' },
    });

    if (!isCreator && !isAssigner && !hasApprovalAuthority) {
      throw new BadRequestException(
        'You are not authorized to cancel this request',
      );
    }

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: { status: 'CANCELLED' as any },
        });

        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: 'CANCELLED',
            description: reason || 'Cancelled',
            fromStatus: changeRequest.status as any,
            toStatus: 'CANCELLED' as any,
          },
        });

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error cancelling change request');
      }
    });

    // Notify creator about cancellation
    if (transaction) {
      await this.notificationsService.notifyWorkflowEvent({
        type: 'CANCELLED',
        changeRequestId: id,
        actorId: userId,
        recipientIds: [changeRequest.createdById],
        title: `Change Request "${changeRequest.title}" Cancelled`,
        body: reason || `The change request has been cancelled.`,
        sendEmail: true,
      });
    }

    return transaction;
  }

  async requestCancellation(
    id: string,
    reason: string,
    userId: number,
  ): Promise<any> {
    const changeRequest = await this.findOne(id);

    if (changeRequest.status !== 'IMPLEMENTED') {
      throw new BadRequestException('Can only request cancellation for IMPLEMENTED requests');
    }

    if (changeRequest.cancellationRequestedBy) {
      throw new BadRequestException('Cancellation already requested');
    }

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: {
            cancellationRequestedBy: userId,
            cancellationReason: reason,
            cancellationRequestedAt: new Date(),
          },
        });

        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: 'CANCELLATION_REQUESTED',
            description: reason || 'Cancellation requested',
            fromStatus: changeRequest.status as any,
            toStatus: changeRequest.status as any,
          },
        });

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error requesting cancellation');
      }
    });

    // Notify creator
    if (transaction) {
      const requester = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });

      await this.notificationsService.createInAppNotification(
        changeRequest.createdById,
        id,
        'CANCELLATION_REQUESTED',
        'Cancellation Requested',
        `${requester?.name || 'Someone'} requested to cancel "${changeRequest.title}": ${reason}`,
      );
    }

    return transaction;
  }

  async confirmCancellation(id: string, userId: number): Promise<any> {
    const changeRequest = await this.findOne(id);

    if (changeRequest.createdById !== userId) {
      throw new ForbiddenException('Only the creator can confirm cancellation');
    }

    if (!changeRequest.cancellationRequestedBy) {
      throw new BadRequestException('No cancellation request pending');
    }

    const requesterId = changeRequest.cancellationRequestedBy;

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: {
            status: 'CANCELLED' as any,
            cancellationRequestedBy: null,
            cancellationReason: null,
            cancellationRequestedAt: null,
          },
        });

        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: 'CANCELLED',
            description: `Cancellation confirmed by creator. Reason: ${changeRequest.cancellationReason || 'N/A'}`,
            fromStatus: 'IMPLEMENTED' as any,
            toStatus: 'CANCELLED' as any,
          },
        });

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error confirming cancellation');
      }
    });

    // Notify requester
    if (transaction) {
      await this.notificationsService.createInAppNotification(
        requesterId,
        id,
        'CANCELLED',
        'Cancellation Confirmed',
        `Your cancellation request for "${changeRequest.title}" has been confirmed by the creator.`,
      );
    }

    return transaction;
  }

  async rejectCancellation(id: string, userId: number): Promise<any> {
    const changeRequest = await this.findOne(id);

    if (changeRequest.createdById !== userId) {
      throw new ForbiddenException('Only the creator can reject cancellation');
    }

    if (!changeRequest.cancellationRequestedBy) {
      throw new BadRequestException('No cancellation request pending');
    }

    const requesterId = changeRequest.cancellationRequestedBy;

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: {
            cancellationRequestedBy: null,
            cancellationReason: null,
            cancellationRequestedAt: null,
          },
        });

        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: 'CANCELLATION_REJECTED',
            description: 'Cancellation request rejected by creator',
            fromStatus: 'IMPLEMENTED' as any,
            toStatus: 'IMPLEMENTED' as any,
          },
        });

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error rejecting cancellation');
      }
    });

    // Notify requester
    if (transaction) {
      await this.notificationsService.createInAppNotification(
        requesterId,
        id,
        'CANCELLATION_REJECTED',
        'Cancellation Rejected',
        `Your cancellation request for "${changeRequest.title}" has been rejected by the creator.`,
      );
    }

    return transaction;
  }

  async transitionStatus(
    id: string,
    targetStatus: string,
    userId: number,
    notes?: string,
    userName?: string,
  ): Promise<any> {
    const changeRequest = await this.findOne(id);

    validateTransition(changeRequest.status, targetStatus);

    const transaction = await this.prisma.$transaction(async (tx) => {
      try {
        const isCreator = changeRequest.createdById === userId;
        const isAssigner = changeRequest.assignedToId === userId;

        // Check transition permissions if configured
        const transitionType = `${changeRequest.status}_TO_${targetStatus}`;
        const requiredApprovals = await tx.cRMSv2_Approval.findMany({
          where: {
            changeRequestId: id,
            transitionType,
            status: 'PENDING',
          },
        });

        if (requiredApprovals.length > 0) {
          // Found transition-specific approvals for this transition
          const userApproval = requiredApprovals.find(
            (a) => a.approverId === userId
          );
          const unassignedApproval = requiredApprovals.find(
            (a) => !a.approverId && isAssigner
          );
          const approvalToProcess = userApproval || unassignedApproval;

          // Creator/assigner always authorized, or must have specific approval
          if (!isCreator && !isAssigner && !approvalToProcess) {
            throw new BadRequestException(
              'You are not authorized to perform this transition',
            );
          }

          // If user has approval record, process it
          if (approvalToProcess) {
            await tx.cRMSv2_Approval.update({
              where: { id: approvalToProcess.id },
              data: {
                status: 'APPROVED',
                approvedAt: new Date(),
                comment: notes || `${userName || `User #${userId}`} approved: ${changeRequest.status} → ${targetStatus}`,
              },
            });
          }
        } else {
          // No transition-specific approvals for this transition
          // Check if this request has ANY transition-specific approvals
          const allTransitionApprovals = await tx.cRMSv2_Approval.findMany({
            where: {
              changeRequestId: id,
              transitionType: { not: null },
            },
          });

          if (allTransitionApprovals.length > 0) {
            // This request uses transition-specific approvals, but none for this transition
            // Creator/assigner still authorized
            if (!isCreator && !isAssigner) {
              throw new BadRequestException(
                `Cannot transition: No approver assigned for ${changeRequest.status} → ${targetStatus}. Please edit this request and assign an approver for this transition.`,
              );
            }
          }

          // No transition-specific approvals at all, fall back to general approvals
          const generalApprovals = await tx.cRMSv2_Approval.findMany({
            where: {
              changeRequestId: id,
              transitionType: null,
              status: 'PENDING',
            },
            orderBy: { approvalOrder: 'asc' },
          });

          if (generalApprovals.length > 0) {
            const userApproval = generalApprovals.find(
              (a) => a.approverId === userId
            );
            const unassignedApproval = generalApprovals.find(
              (a) => !a.approverId && isAssigner
            );
            const approvalToProcess = userApproval || unassignedApproval;

            // Creator/assigner always authorized, or must have general approval
            if (!isCreator && !isAssigner && !approvalToProcess) {
              throw new BadRequestException(
                'You are not authorized to perform this transition',
              );
            }

            if (approvalToProcess) {
              await tx.cRMSv2_Approval.update({
                where: { id: approvalToProcess.id },
                data: {
                  status: 'APPROVED',
                  approvedAt: new Date(),
                  comment: notes || `${userName || `User #${userId}`} approved: ${changeRequest.status} → ${targetStatus}`,
                },
              });
            }
          }
          // If no approvals at all, creator/assigner can still proceed
        }

        await tx.cRMSv2_ChangeRequest.update({
          where: { id },
          data: {
            status: targetStatus as any,
            ...(targetStatus === 'IMPLEMENTED' && { implementedAt: new Date() }),
          },
        });

        await tx.cRMSv2_History.create({
          data: {
            changeRequestId: id,
            userId,
            action: `STATUS_CHANGED_TO_${targetStatus}`,
            description: notes || `Status changed to ${targetStatus}`,
            fromStatus: changeRequest.status as any,
            toStatus: targetStatus as any,
          },
        });

        return await this.findOne(id);
      } catch (error) {
        handleError(error, 'Error transitioning status');
      }
    });

    // Notify creator about status change
    if (transaction) {
      await this.notificationsService.notifyWorkflowEvent({
        type: 'STATUS_CHANGE',
        changeRequestId: id,
        actorId: userId,
        recipientIds: [changeRequest.createdById],
        title: `Change Request "${changeRequest.title}" Status: ${targetStatus}`,
        body: notes || `The status has been changed to ${targetStatus}.`,
        sendEmail: true,
      });
    }

    return transaction;
  }

  async addComment(
    id: string,
    content: string,
    userId: number,
  ): Promise<any> {
    const changeRequest = await this.findOne(id);

    const comment = await this.prisma.cRMSv2_Comment.create({
      data: {
        changeRequestId: id,
        userId,
        content,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
    });

    // Notify creator about new comment
    await this.notificationsService.notifyWorkflowEvent({
      type: 'COMMENT',
      changeRequestId: id,
      actorId: userId,
      recipientIds: [changeRequest.createdById],
      title: `New comment on "${changeRequest.title}"`,
      body: content.substring(0, 200), // Truncate long comments
      sendEmail: true,
    });

    // Broadcast comment to all clients viewing this request
    this.notificationsService.sendToRequestRoom(id, 'newComment', comment);

    return comment;
  }

  async getHistory(id: string): Promise<any[]> {
    await this.findOne(id);

    return this.prisma.cRMSv2_History.findMany({
      where: { changeRequestId: id },
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAvailableStatuses(id: string): Promise<string[]> {
    const changeRequest = await this.findOne(id);

    const { CRMSv2_STATUS_TRANSITIONS } = require('./constants/crmsv2-status-machine.constant');
    return CRMSv2_STATUS_TRANSITIONS[changeRequest.status] || [];
  }

  getStatuses(): Record<string, string[]> {
    const { CRMSv2_STATUS_TRANSITIONS } = require('./constants/crmsv2-status-machine.constant');
    return CRMSv2_STATUS_TRANSITIONS;
  }

  async exportExcel(data: any, userId: number): Promise<Buffer> {
    const result = await this.findAll(data, true);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Change Requests');

    // Define columns
    worksheet.columns = [
      { header: 'Request Number', key: 'requestNumber', width: 22 },
      { header: 'Title', key: 'title', width: 40 },
      { header: 'Type', key: 'type', width: 15 },
      { header: 'Priority', key: 'priority', width: 12 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Environment', key: 'environment', width: 15 },
      { header: 'Created By', key: 'createdByName', width: 20 },
      { header: 'Assigned To', key: 'assignedToName', width: 20 },
      { header: 'Created At', key: 'createdAt', width: 20 },
    ];

    // Style header
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: '2563EB' },
    };

    // Add data
    result.data.forEach((item: any) => {
      worksheet.addRow({
        requestNumber: item.requestNumber,
        title: item.title,
        type: item.type,
        priority: item.priority,
        status: item.status,
        environment: item.environment,
        createdByName: item.createdBy?.name || '-',
        assignedToName: item.assignedTo?.name || '-',
        createdAt: item.createdAt
          ? new Date(item.createdAt).toISOString()
          : '-',
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  private async handleDocuments(
    documents: Express.Multer.File[],
    crmsv2Id: string,
    userId: number | undefined,
    tx: Prisma.TransactionClient,
    owner?: any,
  ) {
    for (const document of documents) {
      try {
        const fileUrl = this.uploadService.getFileUrl(document);
        const fileName = document.originalname;

        const asset = await tx.asset.create({
          data: {
            name: fileName,
            item_type: 'crmsv2_docs',
            owner_id: owner?.id || null,
            owner_name: owner?.name || null,
          },
        });

        const uploadedDocument = await tx.documents.create({
          data: {
            name: fileName,
            isPublic: true,
            filename: fileName,
            filepath: fileUrl,
            assetId: asset.id,
          },
        });

        const log = {
          item_type: Table.crmsv2,
          userId,
        };

        await this.logService.createLog(
          log.item_type,
          uploadedDocument,
          log.userId,
          tx,
        );

        await tx.cRMSv2_Document.create({
          data: {
            changeRequestId: crmsv2Id,
            documentId: uploadedDocument.id,
            documentType: document.mimetype,
          },
        });
      } catch (error) {
        handleError(error, 'Error handling document upload');
      }
    }
  }
}
