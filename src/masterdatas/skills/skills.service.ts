import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Injectable()
export class SkillsService {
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

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.skills.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.skills.findMany({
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

}
