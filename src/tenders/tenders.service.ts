import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Table } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { logger, LogService, UploadService } from 'src/utils';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class TendersService {
    constructor(
        private logService: LogService,
        private prisma: PrismaService,
        private uploadService: UploadService,
    ) { }

    async findAll(data?: any) {
        const where: any = {};
        if (data.startDate && data.endDate) {
            where.created_at = {
                gte: new Date(data.startDate),
                lte: new Date(
                    new Date(data.endDate).setDate(new Date(data.endDate).getDate() + 1),
                ),
            };
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const sortBy = data.sortBy || 'created_at';
        const order = data.order === 'asc' ? 'asc' : 'desc';

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.tenders.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);


        const items = await this.prisma.tenders.findMany({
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

    async create(data: any, documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;
        const duplicateName = await prisma.tenders.findFirst({
            where: {
                name: data.name,
            },
            select: { id: true }
        });

        if (duplicateName) {
            throw new BadRequestException(`Tender name '${data.name}' already exists`);
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const productsInput = data.products || null;
            delete data.products;

            const result = await tx.tenders.create({
                data: {
                    ...data,
                },
            });

            if (documents && documents.length > 0) {
                await this.handleDocuments(
                    documents,
                    result.id,
                    logs?.userId,
                    tx
                );
            }

            if (productsInput && Array.isArray(productsInput) && productsInput.length > 0) {
                const products = await tx.products.findMany({
                    where: { id: { in: productsInput.map((id: number) => Number(id)) } },
                    select: { id: true, name: true },
                });

                const foundProductIds = products.map((product) => product.id);
                const missingProducts = productsInput.filter(
                    (id: number) => !foundProductIds.includes(id),
                );

                if (missingProducts.length > 0) {
                    throw new BadRequestException(
                        `Products not found: ${missingProducts.join(', ')}`,
                    );
                }

                const productMappings = products.map((product) => ({
                    tenderId: result.id,
                    productId: product.id,
                    status: 'on_going'
                }));

                await tx.tenderProduct.createMany({
                    data: productMappings,
                });
            }

            if (logs) {
                await this.logService.createLog(
                    logs.item_type,
                    result,
                    logs.userId,
                    tx,
                );
            }

            const tenderWithRelations = await tx.tenders.findUnique({
                where: { id: result.id },
                include: {
                    tenderDocs: {
                        include: {
                            document: true,
                        },
                    },
                    tenderProducts: {
                        include: {
                            product: true,
                        },
                    },
                },
            });

            return tenderWithRelations;
        });

        return transaction;
    }

    async findOne(id: number) {
        const prisma = this.prisma;

        const tender = await prisma.tenders.findUnique({
            where: { id },
            include: {
                tenderDocs: {
                    include: {
                        document: true,
                    },
                },
                tenderProducts: {
                    include: {
                        product: true,
                    },
                },
                tenderHistories: true,
                tenderUsers: {
                    select: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        role: true,
                        cvLink: true,
                        linkIjazah: true,
                        linkSertifikat: true,
                    }
                },
            },
        });

        if (!tender) {
            throw new NotFoundException(`Tender with ID ${id} not found`);
        }

        return tender;
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const docs_relateds = await tx.tenderDocs.findMany({
                where: {
                    tenderId: id,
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

            const result = await tx.tenders.delete({
                where: {
                    id,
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

        const exist = await prisma.tenders.findUnique({
            where: { id },
        });

        if (!exist) {
            throw new NotFoundException('Tender not found');
        }

        if (data.name && data.name !== exist.name) {
            const duplicateName = await this.prisma.tenders.findFirst({
                where: {
                    name: data.name,
                    id: { not: id }
                },
                select: { id: true }
            });

            if (duplicateName) {
                throw new BadRequestException(`Tender name '${data.name}' already exists`);
            }
        }

        let productsInput = null;
        if (data.products) {
            productsInput = data.products;
            delete data.products;
        }

        const transaction = await prisma.$transaction(async (tx) => {
            if (data.deletedDocIds?.length) {
                await tx.tenderDocs.deleteMany({
                    where: {
                        id: { in: data.deletedDocIds },
                        tenderId: id,
                    },
                });
            }

            if (data.deletedDocIds) {
                delete data.deletedDocIds
            }

            const result = await tx.tenders.update({
                where: { id },
                data: {
                    ...data,
                },
            })

            if (documents && documents.length > 0) {
                await this.handleDocuments(
                    documents,
                    result.id,
                    logs?.userId,
                    tx,
                );
            }

            if (productsInput !== null) {
                if (Array.isArray(productsInput) && productsInput.length > 0) {
                    const products = await tx.products.findMany({
                        where: { id: { in: productsInput.map((id: number) => Number(id)) } },
                        select: { id: true, name: true },
                    });

                    const foundProductIds = products.map((product) => product.id);
                    const missingProducts = productsInput.filter(
                        (id: number) => !foundProductIds.includes(id),
                    );

                    if (missingProducts.length > 0) {
                        throw new BadRequestException(
                            `Products not found: ${missingProducts.join(', ')}`,
                        );
                    }

                    const existingRelations = await tx.tenderProduct.findMany({
                        where: { tenderId: id },
                        select: { productId: true },
                    });

                    const existingProductIds = existingRelations.map((rel) => rel.productId);
                    const inputProductIds = productsInput.map((id: number) => Number(id));

                    // Determine what to create and what to delete
                    const toCreate = inputProductIds.filter(productId => !existingProductIds.includes(productId));
                    const toDelete = existingProductIds.filter(productId => !inputProductIds.includes(productId));

                    // Delete removed relationships
                    if (toDelete.length > 0) {
                        await tx.tenderProduct.deleteMany({
                            where: {
                                tenderId: id,
                                productId: { in: toDelete },
                            },
                        });
                    }

                    // Create new relationships
                    if (toCreate.length > 0) {
                        const productMappings = toCreate.map((productId) => ({
                            tenderId: id,
                            productId: productId,
                        }));

                        await tx.tenderProduct.createMany({
                            data: productMappings,
                        });
                    }
                } else {
                    // If productsInput is an empty array, remove all relationships
                    await tx.tenderProduct.deleteMany({
                        where: {
                            tenderId: id,
                        },
                    });
                }
            }

            if (exist.status !== data.status) {
                await tx.tenderHistory.create({
                    data: {
                        tenderId: result.id,
                        status: exist.status,
                        value: {
                            name: exist.name,
                            description: exist.desc,
                            value: exist.value,
                            start_date: exist.start_date,
                            end_date: exist.end_date,
                        } as Prisma.InputJsonValue
                    },
                })
            }

            if (logs) {
                await this.logService.updateLog(
                    logs.item_id,
                    logs.item_type,
                    exist,
                    result,
                    logs.userId,
                    tx,
                );
            }

            const tender = await tx.tenders.findUnique({
                where: { id: result.id },
                include: {
                    tenderProducts: {
                        include: {
                            product: true,
                        },
                    },
                    tenderDocs: {
                        include: {
                            document: true,
                        },
                    },
                    tenderHistories: true,
                    tenderUsers: true,
                },
            });
            return tender;
        });

        return transaction;
    }

    private async handleDocuments(
        documents: Express.Multer.File[],
        tender_id: number,
        userId: number | undefined,
        tx: Prisma.TransactionClient,
    ) {
        for (const document of documents) {
            try {
                const fileUrl = this.uploadService.getFileUrl(document);
                const fileName = document.originalname;

                const asset = await tx.asset.create({
                    data: {
                        name: fileName,
                        item_type: Table.tender,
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
                    item_type: Table.tender,
                    userId: userId,
                };

                await this.logService.createLog(
                    log.item_type,
                    uploadedDocument,
                    log.userId,
                    tx,
                );

                await tx.tenderDocs.create({
                    data: {
                        tenderId: tender_id,
                        documentId: uploadedDocument.id,
                    },
                });
            } catch (err) {
                throw err;
            }
        }
    }

    async suggestResources(data: any) {
        const { requiredSkills, requiredPositionIds, requiredLevel, limit = 10 } = data;

        const where: any = {
            isActive: true,
            deleted_at: null,
        };

        if (requiredLevel) {
            where.levels = requiredLevel;
        }

        const users = await this.prisma.user.findMany({
            where,
            select: {
                id: true,
                name: true,
                email: true,
                positionId: true,
                availability: true,
                Position: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                User_Skills: {
                    select: {
                        skillId: true,
                        proficiency: true,
                        skill: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },
        });

        const scoredUsers = users.map(user => {
            const userSkillIds = user.User_Skills.map(us => us.skillId);
            const matchedSkillIds = requiredSkills.filter(skillId =>
                userSkillIds.includes(skillId)
            );

            const skillScore = requiredSkills.length > 0
                ? (matchedSkillIds.length / requiredSkills.length) * 100
                : 0;

            const positionScore = requiredPositionIds && requiredPositionIds.length > 0
                ? (user.positionId && requiredPositionIds.includes(user.positionId) ? 100 : 0)
                : 0;

            const availability = user.availability || 0;
            const availabilityScore = 100 - availability;

            const totalScore = (skillScore * 0.5) + (positionScore * 0.3) + (availabilityScore * 0.2);

            return {
                userId: user.id,
                userName: user.name,
                email: user.email,
                positionId: user.positionId,
                positionName: user.Position?.name || null,
                availability: availability,
                skills: user.User_Skills.map(us => ({
                    id: us.skill.id,
                    name: us.skill.name,
                    proficiency: us.proficiency,
                })),
                score: {
                    skillScore: Math.round(skillScore * 100) / 100,
                    positionScore: Math.round(positionScore * 100) / 100,
                    availabilityScore: Math.round(availabilityScore * 100) / 100,
                    totalScore: Math.round(totalScore * 100) / 100,
                },
                matchedSkills: user.User_Skills
                    .filter(us => matchedSkillIds.includes(us.skillId))
                    .map(us => ({
                        id: us.skill.id,
                        name: us.skill.name,
                    })),
            };
        });

        const filtered = scoredUsers
            .filter(u => u.score.totalScore > 0)
            .sort((a, b) => {
                if (b.score.totalScore !== a.score.totalScore) {
                    return b.score.totalScore - a.score.totalScore;
                }
                if (a.availability !== b.availability) {
                    return a.availability - b.availability;
                }
                return a.userName.localeCompare(b.userName);
            })
            .slice(0, limit);

        return {
            suggestions: filtered,
            total: filtered.length,
        };
    }
}
