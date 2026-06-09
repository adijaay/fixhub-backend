import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils/logs.service';

@Injectable()
export class BoosterService {
    constructor(
        private prisma: PrismaService,
        private logService: LogService,
    ) { }

    async findAll(data?: any, admin?: boolean) {
        const where: any = {};
        if (data.user_id) {
            where.user_id = data.user_id;
        }

        if (data.name) {
            where.name = {
                contains: data.name,
                mode: 'insensitive',
            };
        }

        if (data.year) {
            const year = Number(data.year);

            where.date = {
                gte: new Date(year, 0, 1),
                lt: new Date(year + 1, 0, 1),
            };
        }

        if (data.month) {
            const month = Number(data.month) - 1;
            const year = data.year ? Number(data.year) : new Date().getFullYear();

            where.date = {
                gte: new Date(year, month, 1),
                lt: new Date(year, month + 1, 1),
            };
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const skip = (page - 1) * perPage;

        const sortBy = data.sortBy || 'createdAt';
        const sortOrder = data.sortOrder === 'asc' ? 'asc' : 'desc';

        const totalItems = await this.prisma.users_Booster.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.users_Booster.findMany({
            where,
            skip: skip,
            take: perPage,
            orderBy: {
                [sortBy]: sortOrder,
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

    async findOne(id: number) {
        return await this.prisma.users_Booster.findUnique({ where: { id } });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.users_Booster.delete({
                where: {
                    id: id,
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

    async create(data: any, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.users_Booster.create({
                data,
            });

            if (logs) {
                await this.logService.createLog(
                    result.id,
                    logs.item_type,
                    logs.new_value,
                    logs.userId,
                    tx,
                );
            }

            return result;
        });
    }
}
