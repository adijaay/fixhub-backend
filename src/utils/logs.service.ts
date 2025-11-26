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
    bulk?: boolean,
  ): Promise<any> {
    if (!tx) {
      return null;
    }

    let action_type = 'create ' + item_type;
    if (bulk) {
      action_type = 'bulk create ' + item_type;
    }

    const logData = {
      item_type,
      action_type: action_type,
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
    bulk?: boolean,
  ): Promise<Logs> {
    if (!tx) {
      return null;
    }

    let action_type = 'update ' + item_type;
    if (bulk) {
      action_type = 'bulk update ' + item_type;
    }

    const logData = {
      item_id: String(item_id),
      item_type: item_type,
      action_type: action_type,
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
    bulk?: boolean,
  ): Promise<Logs> {
    if (!tx) {
      return null;
    }
    let action_type = 'delete ' + item_type;
    if (bulk) {
      action_type = 'bulk delete ' + item_type;
    }

    const logData = {
      item_id: String(item_id),
      item_type: item_type,
      action_type: item_type,
      old_value: old_value,
      userId: userId,
    };

    return tx.logs.create({
      data: logData,
    });
  }
}
