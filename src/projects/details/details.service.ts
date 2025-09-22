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

    async bulkCreate(dataArray: any[], documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;

        // Validate all projects exist first
        const projectIds = [...new Set(dataArray.map(item => item.projectId))];
        const existingProjects = await prisma.project.findMany({
            where: {
                id: {
                    in: projectIds
                }
            },
            select: { id: true }
        });

        const existingProjectIds = new Set(existingProjects.map(p => p.id));
        const missingProjects = projectIds.filter(id => !existingProjectIds.has(id));

        if (missingProjects.length > 0) {
            throw new BadRequestException(`Projects not found: ${missingProjects.join(', ')}`);
        }

        const transaction = await prisma.$transaction(async (tx) => {
            try {
                // Create upsert operations for all items
                const upsertOperations = dataArray.map(data =>
                    tx.projectDetails.upsert({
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
                    })
                );

                // Execute all upsert operations
                const results = await Promise.all(upsertOperations);

                // Handle logs for each created/updated record
                if (logs) {
                    const logOperations = results.map(result =>
                        this.logService.createLog(
                            logs.item_type,
                            result,
                            logs.userId,
                            tx,
                        )
                    );
                    await Promise.all(logOperations);
                }

                // Handle documents if provided
                if (documents && documents.length > 0) {
                    // Group documents by result index if needed, or handle globally
                    const documentOperations = results.map((result, index) => {
                        // Assuming documents are distributed evenly or handle based on your logic
                        const associatedData = dataArray[index];
                        return this.handleDocuments(
                            documents, // You might want to split documents per record
                            result.id,
                            logs?.userId,
                            associatedData.phase,
                            tx
                        );
                    });
                    await Promise.all(documentOperations);
                }

                // Fetch full results with relations
                const fullResults = await tx.projectDetails.findMany({
                    where: {
                        id: {
                            in: results.map(r => r.id)
                        }
                    }
                });

                return fullResults;
            } catch (error) {
                handleError(error, 'Error bulk creating project details');
            }
        });

        return transaction;
    }

    async bulkUpdate(updates: any[], documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;

        // Extract IDs for validation
        const updateIds = updates.map(item => item.id).filter(id => id);

        if (updateIds.length === 0) {
            throw new BadRequestException('At least one valid ID is required for bulk update');
        }

        // Validate all records exist
        const existingRecords = await prisma.projectDetails.findMany({
            where: {
                id: { in: updateIds }
            },
            select: { id: true, projectId: true }
        });

        const existingIds = new Set(existingRecords.map(r => r.id));
        const missingIds = updateIds.filter(id => !existingIds.has(id));

        if (missingIds.length > 0) {
            throw new BadRequestException(`Project Details not found: ${missingIds.join(', ')}`);
        }

        // Validate project IDs exist (untuk records yang mengubah projectId)
        const newProjectIds = [...new Set(
            updates
                .filter(item => item.projectId)
                .map(item => item.projectId)
        )];

        if (newProjectIds.length > 0) {
            const existingProjects = await prisma.project.findMany({
                where: { id: { in: newProjectIds } },
                select: { id: true }
            });

            const existingProjectIds = new Set(existingProjects.map(p => p.id));
            const missingProjects = newProjectIds.filter(id => !existingProjectIds.has(id));

            if (missingProjects.length > 0) {
                throw new BadRequestException(`Projects not found: ${missingProjects.join(', ')}`);
            }
        }

        const transaction = await prisma.$transaction(async (tx) => {
            try {
                // Create update operations for each item
                const updateOperations = updates.map(updateData => {
                    const { id, ...dataToUpdate } = updateData;

                    return tx.projectDetails.update({
                        where: { id },
                        data: {
                            ...dataToUpdate,
                            updated_at: new Date(),
                        }
                    });
                });

                // Execute all update operations
                const results = await Promise.all(updateOperations);

                // Handle logs for each updated record
                if (logs) {
                    const logOperations = results.map(result =>
                        this.logService.createLog(
                            logs.item_type,
                            result,
                            logs.userId,
                            tx,
                        )
                    );
                    await Promise.all(logOperations);
                }

                // Handle documents if provided
                if (documents && documents.length > 0) {
                    // Option 1: Add documents to all updated records
                    const documentOperations = results.map((result, index) => {
                        const associatedData = updates[index];
                        return this.handleDocuments(
                            documents,
                            result.id,
                            logs?.userId,
                            associatedData.phase || result.phase,
                            tx
                        );
                    });
                    await Promise.all(documentOperations);
                }

                // Fetch updated results with relations
                const fullResults = await tx.projectDetails.findMany({
                    where: {
                        id: { in: results.map(r => r.id) }
                    }
                });

                return fullResults;
            } catch (error) {
                handleError(error, 'Error bulk updating project details');
            }
        });

        return transaction;
    }

    async bulkUpdateOrCreate(updates: any[], documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            try {
                const results = [];

                // Process each item - update if ID exists, create if not
                for (const updateData of updates) {
                    let result;

                    if (updateData.id) {
                        // Try to update existing record
                        try {
                            result = await tx.projectDetails.update({
                                where: { id: updateData.id },
                                data: {
                                    projectId: updateData.projectId,
                                    value: updateData.value,
                                    phase: updateData.phase,
                                    key: updateData.key,
                                    updated_at: new Date(),
                                }
                            });
                        } catch (error) {
                            // If record not found, create new one
                            if (error.code === 'P2025') { // Record not found
                                result = await tx.projectDetails.create({
                                    data: {
                                        projectId: updateData.projectId,
                                        value: updateData.value,
                                        phase: updateData.phase,
                                        key: updateData.key,
                                    }
                                });
                            } else {
                                throw error;
                            }
                        }
                    } else {
                        // Create new record if no ID provided
                        result = await tx.projectDetails.create({
                            data: {
                                projectId: updateData.projectId,
                                value: updateData.value,
                                phase: updateData.phase,
                                key: updateData.key,
                            }
                        });
                    }

                    // Handle logs
                    if (logs) {
                        await this.logService.createLog(
                            logs.item_type,
                            result,
                            logs.userId,
                            tx,
                        );
                    }

                    results.push(result);
                }

                // Handle documents for all results
                if (documents && documents.length > 0) {
                    const documentOperations = results.map((result, index) => {
                        const associatedData = updates[index];
                        return this.handleDocuments(
                            documents,
                            result.id,
                            logs?.userId,
                            associatedData.phase,
                            tx
                        );
                    });
                    await Promise.all(documentOperations);
                }

                return results;
            } catch (error) {
                handleError(error, 'Error bulk updating/creating project details');
            }
        });

        return transaction;
    }
}
