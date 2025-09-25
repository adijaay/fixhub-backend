import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class ProductsService {
    constructor(
        private prisma: PrismaService,
        private logService: LogService,
    ) { }

    async findOne(id: number) {
        return this.prisma.projectProduct.findUnique({
            where: {
                id: id,
            },
            include: {
                product: true,
                project: true
            }
        });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.projectProduct.delete({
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
        const project = await prisma.project.findUnique({
            where: {
                id: data.projectId,
            },
        })

        if (!project) {
            throw new NotFoundException('Project not found');
        }

        const product = await prisma.projectProduct.findUnique({
            where: {
                id: data.productId
            }
        })

        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.projectProduct.create({
                data,
            })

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

    async update(id: number, data: any, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.projectProduct.update({
                where: {
                    id: id,
                },
                data,
            });

            if (logs) {
                await this.logService.updateLog(
                    id,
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
