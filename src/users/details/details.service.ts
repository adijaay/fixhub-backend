import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { handleError, LogService } from 'src/utils';

@Injectable()
export class DetailsService {
    constructor(
        private prisma: PrismaService,
        private logService: LogService,
    ) { }

    async findAll(data?: any, admin?: boolean) {
        const where: any = {};

        if (data.key) {
            where.OR = [{ key: { contains: data.key } }];
        }
        if (data.value) {
            where.OR = [{ value: { contains: data.value } }];
        }

        if (data.startDate && data.endDate) {
            where.createdAt = {
                gte: new Date(data.startDate),
                lte: new Date(
                    new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
                ),
            };
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const skip = (page - 1) * perPage;

        const sortBy = data.sortBy || 'createdAt';
        const sortOrder = data.sortOrder === 'asc' ? 'asc' : 'desc';

        const totalItems = await this.prisma.users_Detail.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.users_Detail.findMany({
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

    async create(data: any, logs?: any) {
        const prisma = this.prisma;

        const user = await prisma.user.findUnique({
            where: {
                id: data.userId,
            },
        });

        if (!user) {
            throw new BadRequestException('User #' + data.userId + ' not found');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            try {
                const result = await tx.users_Detail.upsert({
                    where: {
                        userId_key: {
                            userId: data.userId,
                            key: data.key
                        }
                    },
                    update: {
                        value: data.value,
                        updatedAt: new Date(), 
                    },
                    create: {
                        userId: data.userId,
                        value: data.value,
                        key: data.key,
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

                const fullResult = await tx.users_Detail.findUnique({
                    where: { id: result.id },
                });

                return fullResult;
            } catch (error) {
                handleError(error, 'Error creating user detail');
            }
        });

        return transaction;
    }

    async findOne(id: number) {
        return this.prisma.users_Detail.findUnique({
            where: {
                id: id,
            }
        });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.users_Detail.delete({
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

    async update(id: number, data: any, logs?: any) {
        const prisma = this.prisma;
        const exist = await prisma.users_Detail.findFirst({
            where: {
                key: data.key,
                NOT: {
                    id: id,
                },
            },
        });

        if (exist) {
            throw new BadRequestException('User detail already exists');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.users_Detail.update({
                where: {
                    id,
                },
                data,
            });

            if (logs) {
                await this.logService.updateLog(
                    logs.item_id,
                    logs.item_type,
                    logs.old_value,
                    result,
                    logs.userId,
                    tx,
                );
            }

            return result;
        });

        return transaction;
    }
}
