import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class IncidentHistoryService {
  constructor(private prisma: PrismaService) {}

  async create(data: any) {
    return await this.prisma.ticketHistory.create({
      data,
    });
  }
}
