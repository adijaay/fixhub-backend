import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { handleError, logger, LogService, UploadService } from 'src/utils';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class DetailsService {
    constructor(
        private prisma: PrismaService,
        private logService: LogService,
        private uploadService: UploadService,
    ) { }

    async findAll(data?: any, admin?: boolean) {
        const where: any = {};

        if (data.phase) {
            where.phase = data.phase
        }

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

        const sortBy = data.sortBy || 'created_at';
        const sortOrder = data.sortOrder === 'asc' ? 'asc' : 'desc';

        const totalItems = await this.prisma.projectDetails.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.projectDetails.findMany({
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

    async create(data: any, documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;

        const user = await prisma.project.findUnique({
            where: {
                id: data.projectId,
            },
        });

        if (!user) {
            throw new BadRequestException('Project #' + data.projectId + ' not found');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            try {
                const result = await tx.projectDetails.upsert({
                    where: {
                        projectId_phase_key: {
                            projectId: data.projectId,
                            phase: data.phase,
                            key: data.key
                        }
                    },
                    update: {
                        value: data.value,
                        updated_at: new Date(),
                    },
                    create: {
                        projectId: data.projectId,
                        value: data.value,
                        phase: data.phase,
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

                if (documents && documents.length > 0) {
                    await this.handleDocuments(
                        documents,
                        result.id,
                        logs?.userId,
                        data.phase,
                        tx
                    );
                }

                const fullResult = await tx.projectDetails.findUnique({
                    where: { id: result.id },
                });

                return fullResult;
            } catch (error) {
                handleError(error, 'Error creating project detail');
            }
        });

        return transaction;
    }

    private async handleDocuments(
        documents: Express.Multer.File[],
        project_id: number,
        userId: number | undefined,
        phase: string,
        tx: Prisma.TransactionClient,
    ) {
        for (const document of documents) {
            try {
                const fileUrl = this.uploadService.getFileUrl(document);
                const fileName = document.originalname;

                const asset = await tx.asset.create({
                    data: {
                        name: fileName,
                        item_type: 'project_docs',
                    },
                });

                const uploadedDocument = await tx.documents.create({
                    data: {
                        name: fileName,
                        isPublic: true,
                        filename: fileName,
                        filepath: fileUrl,
                        assetId: asset.id,
                    },
                });

                const log = {
                    item_type: 'project_docs',
                    userId: userId,
                };

                await this.logService.createLog(
                    log.item_type,
                    uploadedDocument,
                    log.userId,
                    tx,
                );

                await tx.projectDetailsDocs.create({
                    data: {
                        projectId: project_id,
                        phase: phase,
                        documentId: uploadedDocument.id,
                    },
                });
            } catch (err) {
                throw err;
            }
        }
    }

    async findOne(id: number) {
        return this.prisma.projectDetails.findUnique({
            where: {
                id: id,
            }
        });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const docs_relateds = await tx.projectDetailsDocs.findMany({
                where: {
                    projectId: id,
                },
                include: {
                    document: true,
                }
            });

            for (const docs_related of docs_relateds) {
                const filePath = path.join(
                    process.cwd(),
                    'public',
                    'assets',
                    'documents',
                    docs_related.document.filepath,
                );

                try {
                    await fs.unlink(filePath);
                } catch (err) {
                    logger.error(err);
                }

                const doc = await tx.documents.delete({
                    where: {
                        id: docs_related.documentId,
                    },
                });

                if (doc.assetId) {
                    await tx.asset.delete({
                        where: {
                            id: doc.assetId,
                        },
                    });
                }
            }

            const result = await tx.projectDetails.delete({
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

    async update(id: number, data: any, documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;
        const exist = await prisma.projectDetails.findFirst({
            where: {
                phase: data.phase,
                key: data.key,
                NOT: {
                    id: id,
                },
            },
        });

        if (exist) {
            throw new BadRequestException('Project detail already exists');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.projectDetails.update({
                where: {
                    id,
                },
                data,
            });

            if (data.deletedDocIds?.length) {
                await tx.projectDetailsDocs.deleteMany({
                    where: {
                        id: { in: data.deletedDocIds },
                        projectId: id,
                    },
                });
            }

            if (data.deletedDocIds) {
                delete data.deletedDocIds
            }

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
