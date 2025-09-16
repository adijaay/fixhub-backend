import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StatusTicket, TicketType } from '@prisma/client';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import {
  EmailService,
  handleError,
  LogService,
  UploadService,
} from 'src/utils';

@Injectable()
export class ChangeModuleService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
    private emailService: EmailService,
    private userService: UsersService,
  ) {}

  getCurrentDayAndTime() {
    const daysInIndonesian = [
      'minggu',
      'senin',
      'selasa',
      'rabu',
      'kamis',
      'jumat',
      'sabtu',
    ];

    const now = new Date();
    const day = daysInIndonesian[now.getDay()];
    const time = now.toTimeString().split(' ')[0];
    return { day, time };
  }

  async create(data: any, attachments?: Express.Multer.File[], logs?: any) {
    const { day, time } = this.getCurrentDayAndTime();
    const timeZone = await this.prisma.mD_Timezone.findFirst({
      where: {
        day,
      },
    });

    if (!timeZone) {
      throw new BadRequestException(`No timezone found for day '${day}'.`);
    }

    // Validasi apakah waktu saat ini berada dalam rentang start_time dan end_time
    if (time < timeZone.start_time || time > timeZone.end_time) {
      throw new BadRequestException(
        `Current time '${time}' is outside the allowed range (${timeZone.start_time} - ${timeZone.end_time}).`,
      );
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      try {
        data.status = 'NEW';
        data.type = TicketType.CHANGE;

        if (data.priority) {
          const validPriorities = ['low', 'medium', 'high'];

          if (
            typeof data.priority !== 'string' ||
            !validPriorities.includes(data.priority.toLowerCase())
          ) {
            throw new BadRequestException(
              'Invalid priority value. Allowed values: low, medium, high.',
            );
          }
        }

        if (data.categoryId) {
          data.categoryId = Number(data.categoryId);
          const category = await tx.mD_Categories.findUnique({
            where: {
              id: data.categoryId,
              item_category: 'ticket_category',
            },
          });

          if (!category) {
            throw new BadRequestException('Category not found');
          }
        }

        let assetsInput = [];
        if (data.asset) {
          assetsInput = JSON.parse(data.asset);
          delete data.asset;
        }

        const result = await tx.tickets.create({
          data,
        });
        if (attachments && attachments.length > 0) {
          await this.handleAttachment(attachments, result.id, logs?.userId, tx);
        }

        const history = {
          status: data.status,
          userId: data.created_by_id,
          ticketId: result.id,
        };

        await tx.ticketHistory.create({
          data: history,
        });

        if (assetsInput && Array.isArray(assetsInput)) {
          const assets = await tx.asset.findMany({
            where: { id: { in: assetsInput.map((id: number) => Number(id)) } },
            select: { id: true, item_type: true },
          });

          const foundAssetIds = assets.map((asset) => asset.id);
          const missingAssets = assetsInput.filter(
            (id: number) => !foundAssetIds.includes(id),
          );
          if (missingAssets.length > 0) {
            throw new BadRequestException(
              `Assets not found: ${missingAssets.join(', ')}`,
            );
          }

          const assetMappings = assets.map((asset) => ({
            ticketId: result.id,
            item_id: asset.id,
            item_type: asset.item_type,
          }));

          await tx.ticketItemsMapping.createMany({
            data: assetMappings,
          });
        }

        if (logs) {
          await this.logService.createLog(
            logs.item_type,
            result,
            logs.userId,
            tx,
          );
        }

        const fullResult = await tx.tickets.findUnique({
          where: {
            id: result.id,
          },
          include: {
            category: true,
            assignee: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                np: true,
                image: true,
                created_at: true,
              },
            },
            created_by: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                np: true,
                image: true,
                created_at: true,
              },
            },
            TicketAttachment: true,
            TicketComment: true,
            TicketHistory: true,
            TicketItemsMapping: true,
          },
        });

        const user = await this.userService.findOne(fullResult.created_by_id);
        const subject = `Your Change has been Created: ${fullResult.id}`;
        const emailBody = `
        Dear ${user.name},
        <br><br>
        Your change request (ID: ${fullResult.id}) has been successfully created.
        <br><br>
        You will receive further updates regarding the status of your issue. 
        <br><br>
        If you have any questions, feel free to contact us.
        <br><br>
        Thank you for contacting us!
        `;

        this.emailService.sendMail(user.email, subject, emailBody);
        return fullResult;
      } catch (error) {
        handleError(error, 'Error creating change');
      }
    });

    return transaction;
  }

  private async handleAttachment(
    attachments: Express.Multer.File[],
    incidentId: number,
    userId: number | undefined,
    tx: Prisma.TransactionClient,
  ) {
    try {
      for (const file of attachments) {
        const fileUrl = this.uploadService.getFileUrl(file);
        const fileName = file.originalname;

        const uploadedFile = await tx.ticketAttachment.create({
          data: {
            filename: fileName,
            filepath: fileUrl,
            ticketId: incidentId,
          },
        });

        const log = {
          item_type: 'attachment',
          item_id: uploadedFile.id,
          userId,
        };

        await this.logService.createLog(
          log.item_type,
          uploadedFile,
          log.userId,
          tx,
        );
      }
    } catch (error) {
      handleError(error, 'Error creating attachment');
    }
  }

  async deleteHistory(id: number) {
    return await this.prisma.ticketHistory.delete({
      where: {
        id,
      },
    });
  }

  async findOne(id: number) {
    const result = await this.prisma.tickets.findUnique({
      where: {
        id,
        type: TicketType.CHANGE,
      },
      include: {
        category: true,
        assignee: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            np: true,
            image: true,
            created_at: true,
          },
        },
        created_by: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            np: true,
            image: true,
            created_at: true,
          },
        },
        TicketAttachment: true,
        TicketComment: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                np: true,
                image: true,
                created_at: true,
              },
            },
          },
        },
        TicketHistory: true,
        TicketItemsMapping: {
          include: {
            asset: {
              include: {
                // projects: true,
                Licenses: true,
                Documents: true,
                Computers: true,
              },
            },
          },
        },
      },
    });

    if (!result) {
      throw new NotFoundException('Change not #' + id + ' found');
    }

    if (result.TicketItemsMapping) {
      result.TicketItemsMapping = result.TicketItemsMapping.map((item) => {
        // delete item.asset;
        delete item.item_id;
        delete item.item_type;
        delete item.created_at;
        delete item.ticketId;
        delete item.id;
        return item;
      });
    }

    return result;
  }

  async findAll(data?: any, admin?: boolean) {
    const where: any = {
      type: TicketType.CHANGE,
    };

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

    const totalItems = await this.prisma.tickets.count({
      where,
    });

    const totalPages = Math.ceil(totalItems / perPage);

    const items = await this.prisma.tickets.findMany({
      where,
      skip: skip,
      take: perPage,
    });

    return {
      total_items: totalItems,
      total_pages: totalPages,
      current_page: page,
      per_page: perPage,
      data: items,
    };
  }

  async update(id: number, data: any, logs?: any) {
    const exist = await this.findOne(id);
    if (data.priority) {
      const validPriorities = ['low', 'medium', 'high'];

      if (
        typeof data.priority !== 'string' ||
        !validPriorities.includes(data.priority.toLowerCase())
      ) {
        throw new BadRequestException(
          'Invalid priority value. Allowed values: low, medium, high.',
        );
      }
    }

    if (data.status) {
      data.status = data.status.toUpperCase();
      const isValidStatus = Object.values(StatusTicket).includes(
        data.status as StatusTicket,
      );

      if (!isValidStatus) {
        throw new NotFoundException('Status #' + data.status + ' not found');
      }
    }

    let assetsInput = [];
    // console.log(typeof data.asset);
    if (data.asset) {
      if (typeof data.asset === 'string') {
        assetsInput = JSON.parse(data.asset);
      } else if (Array.isArray(data.asset)) {
        assetsInput = data.asset;
      } else {
        throw new BadRequestException(
          'Asset must be a valid array or JSON string',
        );
      }

      delete data.asset;
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const updateData: any = {
        ...data,
      };

      if (data.assigneeId) {
        data.assigneeId = Number(data.assigneeId);
        const userAssignee = await tx.user.findUnique({
          where: {
            id: data.assigneeId,
          },
        });

        updateData.assignee = {
          connect: { id: data.assigneeId },
        };
        delete updateData.assigneeId;
        if (!userAssignee) {
          throw new NotFoundException('Assignee not found');
        }
      } else {
        updateData.assignee = {
          disconnect: true,
        };
        delete updateData.assigneeId;
      }

      if (data.categoryId) {
        const category = await tx.mD_Categories.findUnique({
          where: { id: Number(data.categoryId) },
        });

        if (!category) {
          throw new NotFoundException('Category not found');
        }

        updateData.category = {
          connect: { id: Number(data.categoryId) },
        };
        delete updateData.categoryId;
      } else {
        updateData.category = {
          disconnect: true,
        };
        delete updateData.categoryId;
      }

      const result = await tx.tickets.update({
        where: { id },
        data: updateData,
      });

      if (assetsInput && Array.isArray(assetsInput)) {
        const assets = await tx.asset.findMany({
          where: { id: { in: assetsInput.map((id: number) => Number(id)) } },
          select: { id: true, item_type: true },
        });

        const foundAssetIds = assets.map((asset) => asset.id);
        const missingAssets = assetsInput.filter(
          (id: number) => !foundAssetIds.includes(id),
        );

        if (missingAssets.length > 0) {
          throw new BadRequestException(
            `Assets not found: ${missingAssets.join(', ')}`,
          );
        }

        await tx.ticketItemsMapping.deleteMany({
          where: {
            ticketId: id,
          },
        });

        const assetMappings = assets.map((asset) => ({
          ticketId: result.id,
          item_id: asset.id,
          item_type: asset.item_type,
        }));

        await tx.ticketItemsMapping.createMany({
          data: assetMappings,
        });
      }

      if (data.status) {
        const history = {
          status: data.status,
          userId: data.created_by_id
            ? data.created_by_id
            : result.created_by_id,
          ticketId: result.id,
        };

        await tx.ticketHistory.create({
          data: history,
        });
      }

      if (logs) {
        await this.logService.updateLog(
          logs.item_id,
          logs.item_type,
          exist,
          result,
          logs.userId,
          tx,
        );
      }

      const fullResult = await tx.tickets.findUnique({
        where: {
          id: result.id,
        },
        include: {
          category: true,
          assignee: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              np: true,
              image: true,
              created_at: true,
            },
          },
          created_by: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              np: true,
              image: true,
              created_at: true,
            },
          },
          TicketAttachment: true,
          TicketComment: true,
          TicketHistory: true,
          TicketItemsMapping: true,
        },
      });
      const user = await this.userService.findOne(result.created_by_id);
      const subject = `Update on Your Change: ${result.id}`;
      const emailBody = `
          Dear ${user.name},
          <br><br>
          We wanted to let you know that the change you submitted (ID: ${result.id}) has been updated.
          The issue has been reviewed, and there are new updates regarding the status of your report.
         <br><br>
          Please log in to your account to view the details of the update. If you have any questions, feel free to contact us.
         <br><br>
          Thank you for reporting the issue and helping us improve.
          `;

      this.emailService.sendMail(user.email, subject, emailBody);
      return fullResult;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.tickets.delete({
        where: {
          id,
          type: TicketType.CHANGE,
        },
      });

      if (logs) {
        await this.logService.deleteLog(
          id,
          logs.item_type,
          logs.old_value,
          logs.userId,
          tx,
        );
      }

      return result;
    });

    return transaction;
  }
}
