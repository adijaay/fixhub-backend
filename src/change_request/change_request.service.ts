import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { handleError, logger, LogService, UploadService } from 'src/utils';

@Injectable()
export class ChangeRequestService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
    // private emailService: EmailService,
    // private userService: UsersService,
  ) { }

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

  async create(data: any, documents?: Express.Multer.File[], logs?: any) {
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
          // include: {
          //   SubTask: true,
          //   ApprovalChangeRequest: true,
          //   CRMS_DocsRelated: { include: { document: true } },
          // },
        });

        if (documents && documents.length > 0) {
          await this.handleDocuments(
            documents,
            result.id,
            logs?.userId,
            tx
          );
        }

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        const fullResult = await tx.change_Request.findUnique({
          where: { id: result.id },
          include: {
            SubTask: true,
            ApprovalChangeRequest: true,
            CRMS_DocsRelated: { include: { document: true } },
          },
        });

        return fullResult;
      } catch (error) {
        handleError(error, 'Error creating change');
      }
    });

    return transaction;
  }

  async update(id: string, data: any,
    documents?: Express.Multer.File[],
    logs?: any) {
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

        if (!documents || documents.length === 0) {
          const relatedDocs = await tx.cRMS_DocsRelated.findMany({
            where: {
              changeRequestId: result.id,
            },
            include: {
              document: true,
            },
          });

          for (const doc of relatedDocs) {
            const filePath = path.join(
              process.cwd(),
              'public',
              'assets',
              'documents',
              doc.document.filepath,
            );

            try {
              await fs.unlink(filePath);
            } catch (err) {
              logger.error(err);
            }
          }

          await tx.cRMS_DocsRelated.deleteMany({
            where: {
              changeRequestId: result.id,
            },
          });
        } else {
          const relatedDocs = await tx.cRMS_DocsRelated.findMany({
            where: {
              changeRequestId: result.id,
            },
            include: {
              document: true,
            },
          });

          for (const doc of relatedDocs) {
            const filePath = path.join(
              process.cwd(),
              'public',
              'assets',
              'documents',
              doc.document.filepath,
            );

            try {
              await fs.unlink(filePath);
            } catch (err) {
              logger.error(err);
            }
          }

          await tx.cRMS_DocsRelated.deleteMany({
            where: {
              changeRequestId: result.id,
            },
          });

          await this.handleDocuments(
            documents,
            result.id,
            logs?.userId,
            tx,
          );
        }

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

        const docs_relateds = await tx.cRMS_DocsRelated.findMany({
          where: {
            changeRequestId: id,
          },
          include: {
            document: true,
          },
        });

        for (const docs_related of docs_relateds) {
          const filePath = path.join(
            process.cwd(),
            'public',
            'assets',
            'documents',
            docs_related.document.filepath,
          );

          try {
            await fs.unlink(filePath);
          } catch (err) {
            logger.error(err);
          }

          const doc = await tx.documents.delete({
            where: {
              id: docs_related.documentId,
            },
          });

          if (doc.assetId) {
            await tx.asset.delete({
              where: {
                id: doc.assetId,
              },
            });
          }
        }

        const deleted = await tx.change_Request.delete({
          where: { id },
        });

        if (logs) {
          await this.logService.deleteLog(
            id,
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
        CRMS_DocsRelated: {
          include: {
            document: true,
          },
        },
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
  }

  private async handleDocuments(
    documents: Express.Multer.File[],
    crms_id: string,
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
            item_type: 'change_request_docs',
            owner_id: owner?.id || null,
            owner_name: owner?.name || null,
          },
        });

        const uploadedDocument = await tx.documents.create({
          data: {
            name: fileName,
            isPublic: false,
            filename: fileName,
            filepath: fileUrl,
            assetId: asset.id,
          },
        });

        const log = {
          item_type: Table.change,
          userId: userId,
        };

        await this.logService.createLog(
          log.item_type,
          uploadedDocument,
          log.userId,
          tx,
        );

        await tx.cRMS_DocsRelated.create({
          data: {
            changeRequestId: crms_id,
            documentId: uploadedDocument.id,
          },
        });
      } catch (err) {
        throw err;
      }
    }
  }
}
