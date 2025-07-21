import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TicketType } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { LogService, UploadService } from 'src/utils';

@Injectable()
export class IncidentCommentService {
  constructor(
    private prisma: PrismaService,
    private logService: LogService,
    private uploadService: UploadService,
  ) {}

  async create(data: any, logs?: any, file?: Express.Multer.File) {
    data.incident_id = Number(data.incident_id);
    const exist = await this.prisma.tickets.findUnique({
      where: { id: data.incident_id, type: TicketType.INCIDENT },
    });

    if (!exist) {
      throw new NotFoundException(
        'Incident #' + data.incident_id + ' not found',
      );
    }

    let fileUrl: string | null = null;
    // let fileName: string | null = null;

    if (file) {
      fileUrl = this.uploadService.getFileUrl(file);
      // fileName = file.originalname;
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.ticketComment.create({
        data: {
          comment: data.comment,
          filepath: fileUrl,
          user: {
            connect: { id: data.userId },
          },
          ticket: {
            connect: { id: data.incident_id },
          },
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
    });

    return transaction;
  }

  async findOne(id: number) {
    return await this.prisma.ticketComment.findUnique({
      where: {
        id: id,
      },
    });
  }

  async update(id: number, data: any, logs?: any) {
    const exist = await this.findOne(id);

    if (!exist) {
      throw new NotFoundException('Problem Comment not found');
    }

    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.ticketComment.update({
        where: {
          id,
        },
        data,
      });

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

      return result;
    });

    return transaction;
  }

  async delete(id: number, logs?: any) {
    const prisma = this.prisma;

    const transaction = await prisma.$transaction(async (tx) => {
      const result = await tx.ticketComment.delete({
        where: {
          id,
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

  async findAll(data?: { incident_id?: number }) {
    if (!data?.incident_id) {
      throw new BadRequestException('Incident ID is required');
    }

    const ticketId = Number(data.incident_id);

    const incidentExists = await this.prisma.tickets.findUnique({
      where: { id: ticketId },
    });

    if (!incidentExists) {
      throw new NotFoundException('Incident not found');
    }

    return await this.prisma.ticketComment.findMany({
      where: {
        ticketId: ticketId,
      },
      orderBy: {
        created_at: 'asc',
      },
    });
  }
}
