import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils/logs.service';
import * as sanitizeHtml from 'sanitize-html';
import { Table } from 'src/constants';
import { logger, UploadService } from 'src/utils';
import { Prisma } from '@prisma/client';
import * as path from 'path';
import * as fs from 'fs/promises';

@Injectable()
export class BoosterService {
    constructor(
        private prisma: PrismaService,
        private logService: LogService,
        private uploadService: UploadService,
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
        return await this.prisma.users_Booster.findUnique({
            where: { id }, include: {
                boosterDocs: {
                    include: {
                        document: true,
                    }
                }
            }
        });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const docs_relateds = await tx.boosterDocs.findMany({
                where: {
                    BoosterId: id,
                },
                include: {
                    document: true,
                },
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

    async create(data: any, documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;

        if (data.desc) {
            data.desc = sanitizeHtml(data.desc, {
                allowedTags: [
                    'b',
                    'i',
                    'em',
                    'strong',
                    'a',
                    'ul',
                    'ol',
                    'li',
                    'p',
                    'br',
                    'blockquote',
                    'h1',
                    'h2',
                    'h3',
                ],
                allowedAttributes: {
                    a: ['href', 'target'],
                },
                disallowedTagsMode: 'discard',
            });
        }

        const transaction = await prisma.$transaction(async (tx) => {
            // Only keep valid Prisma fields for the model
            const { deletedDocIds, documents: docField, ...createData } = data;

            const result = await tx.users_Booster.create({
                data: createData,
            });

            if (documents && documents.length > 0) {
                await this.handleDocuments(
                    documents,
                    result.id,
                    logs?.userId,
                    tx,
                );
            }
            if (logs) {
                await this.logService.createLog(
                    logs.item_type,
                    result,
                    logs.userId,
                    tx,
                );
            }
            const createdBooster = await tx.users_Booster.findUnique({
                where: { id: result.id },
                include: {
                    boosterDocs: {
                        include: {
                            document: true,
                        },
                    }
                }
            });
            return createdBooster;
        });

        return transaction;
    }

    async update(
        id: number,
        data: any,
        documents?: Express.Multer.File[],
        logs?: any,
    ) {
        data.desc = sanitizeHtml(data.desc, {
            allowedTags: [
                'b',
                'i',
                'em',
                'strong',
                'a',
                'ul',
                'ol',
                'li',
                'p',
                'br',
                'blockquote',
                'h1',
                'h2',
                'h3',
            ],
            allowedAttributes: {
                a: ['href', 'target'],
            },
            disallowedTagsMode: 'discard',
        });

        const transaction = await this.prisma.$transaction(async (tx) => {
            const existing = await tx.users_Booster.findUnique({
                where: { id },
            });

            // Remove non-model fields before passing to Prisma
            const { deletedDocIds, documents: docField, ...updateData } = data;

            const result = await tx.users_Booster.update({
                where: {
                    id: id,
                },
                data: updateData,
            });

            if (deletedDocIds?.length) {
                const docs_relateds = await tx.boosterDocs.findMany({
                    where: {
                        id: { in: deletedDocIds },
                        BoosterId: id,
                    },
                    include: {
                        document: true,
                    },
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
            }

            if (documents && documents.length > 0) {
                await this.handleDocuments(
                    documents,
                    result.id,
                    logs?.userId,
                    tx,
                );
            }

            if (logs) {
                await this.logService.updateLog(
                    result.id,
                    logs.item_type,
                    existing,
                    result,
                    logs.userId,
                    tx,
                );
            }

            const updatedBooster = await tx.users_Booster.findUnique({
                where: { id: result.id },
                include: {
                    boosterDocs: {
                        include: {
                            document: true,
                        },
                    }
                }
            });
            return updatedBooster;
        });

        return transaction;
    }
    private async handleDocuments(
        documents: Express.Multer.File[],
        booster_id: number,
        userId: number | undefined,
        tx: Prisma.TransactionClient,
        owner?: any,
    ) {
        for (const document of documents) {
            try {
                const fileUrl = this.uploadService.getFileUrl(document);
                const fileName = document.originalname;

                const asset = await tx.asset.create({
                    data: {
                        name: fileName,
                        item_type: Table.userBoosters,
                        owner_id: owner?.id || null,
                        owner_name: owner?.name || null,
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
                    item_type: Table.userBoosters,
                    userId: userId,
                };

                await this.logService.createLog(
                    log.item_type,
                    uploadedDocument,
                    log.userId,
                    tx,
                );

                await tx.boosterDocs.create({
                    data: {
                        BoosterId: booster_id,
                        documentId: uploadedDocument.id,
                    },
                });
            } catch (err) {
                throw err;
            }
        }
    }
}
