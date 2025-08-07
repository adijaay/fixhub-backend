import { Injectable } from '@nestjs/common';
import { Logs, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class LogService {
  constructor(private readonly prisma: PrismaService) { }

  async createLog(
    item_type: string,
    new_value: any,
    userId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<any> {
    if (!tx) {
      return null;
    }

    const logData = {
      item_type,
      action_type: 'create ' + item_type,
      new_value,
      userId,
    };

    return tx.logs.create({
      data: logData,
    });
  }

  async updateLog(
    item_id: number | string,
    item_type: string,
    old_value: any,
    new_value: any,
    userId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<Logs> {
    if (!tx) {
      return null;
    }
    const logData = {
      item_id: String(item_id),
      item_type: item_type,
      action_type: 'update ' + item_type,
      old_value: old_value,
      new_value: new_value,
      userId: userId,
    };

    return tx.logs.create({
      data: logData,
    });
  }

  async deleteLog(
    item_id: number | string,
    item_type: string,
    old_value: any,
    userId: number,
    tx?: Prisma.TransactionClient,
  ): Promise<Logs> {
    if (!tx) {
      return null;
    }

    const logData = {
      item_id: String(item_id),
      item_type: item_type,
      action_type: 'delete ' + item_type,
      old_value: old_value,
      userId: userId,
    };

    return tx.logs.create({
      data: logData,
    });
  }
}
