import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class ClientsService {
    constructor(
        private logService: LogService,
        private prisma: PrismaService,
    ) { }

    async findAll(data?: any) {
        const where: any = {};

        if (data.search) {
            where.OR = [{ name: { contains: data.search } }];
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const sortBy = data.sortBy || 'name';
        const order = data.order === 'desc' ? 'desc' : 'asc';

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.mD_Clients.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.mD_Clients.findMany({
            where,
            skip: skip,
            take: perPage,
            orderBy: {
                [sortBy]: order,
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

        const exist = await prisma.mD_Clients.findFirst({
            where: {
                name: data.name,
            },
        });

        if (exist) {
            throw new BadRequestException('Client already exists');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.mD_Clients.create({
                data,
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
        return this.prisma.mD_Clients.findUnique({
            where: {
                id: id,
            }
        });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.mD_Clients.delete({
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
        const exist = await prisma.mD_Clients.findFirst({
            where: {
                name: data.name,
                NOT: {
                    id: id,
                },
            },
        });

        if (exist) {
            throw new BadRequestException('Client already exists');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.mD_Clients.update({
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
