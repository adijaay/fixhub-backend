import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Table, TableAsset } from 'src/constants';
import { PrismaService } from 'src/prisma';
import { logger, LogService, UploadService } from 'src/utils';
import * as path from 'path';
import * as fs from 'fs/promises';
import { generate } from 'rxjs';

@Injectable()
export class NoDocumentGeneratorService {
    constructor(
        private prisma: PrismaService,
        private logService: LogService,
        private uploadService: UploadService,
    ) { }

    async findAll(data?: any) {
        const where: any = {};

        if (data.search) {
            where.OR = [
                { title: { contains: data.search } },
                { document_number: { contains: data.search } },
                { description: { contains: data.search } },
            ];
        }

        if (data.document_type) {
            where.document_type = data.document_type;
        }

        if (data.status) {
            where.status = data.status;
        }

        if (data.bulan) {
            const year = data.tahun || new Date().getFullYear();
            where.doc_created_at = {
                gte: new Date(year, data.bulan - 1, 1),
                lt: new Date(year, data.bulan, 1),
            };
        } else if (data.tahun) {
            const year = Number(data.tahun);
            if (!isNaN(year)) {
                where.doc_created_at = {
                    gte: new Date(year, 0, 1),
                    lt: new Date(year + 1, 0, 1),
                };
            }
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const sortBy = data.sortBy || 'created_at';
        const order = data.order === 'asc' ? 'asc' : 'desc';

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.document_Generated.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.document_Generated.findMany({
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

        const duplicateTitle = await prisma.document_Generated.findFirst({
            where: {
                title: data.title,
            },
            select: { id: true },
        });

        if (duplicateTitle) {
            throw new ConflictException('Title already exists');
        }

        if (!data.doc_created_at) {
            throw new BadRequestException('doc_created_at is required');
        }

        if (!data.status) {
            data.status = 'unsigned';
        }

        const docDate = new Date(data.doc_created_at);
        const year = docDate.getFullYear();
        const monthRoman = this.getRomanMonth(docDate);

        const transaction = await prisma.$transaction(async (tx) => {
            let counter = await tx.document_Counter.findUnique({
                where: {
                    document_type_year: {
                        document_type: data.document_type,
                        year,
                    },
                },
            });

            if (!counter) {
                counter = await tx.document_Counter.create({
                    data: {
                        document_type: data.document_type,
                        year,
                        last_sequence_number: 0,
                    },
                });
            }

            const updatedCounter = await tx.document_Counter.update({
                where: { id: counter.id },
                data: {
                    last_sequence_number: {
                        increment: 1,
                    },
                },
            });

            const seq = updatedCounter.last_sequence_number;
            const seqPadded = seq.toString().padStart(3, '0');

            let docType = null;
            if (data.document_type === 'surat_penugasan') {
                docType = 'SATGAS';
            } else if (data.document_type === 'document') {
                docType = 'DDB-D';
            } else {
                throw new BadRequestException('Invalid document_type');
            }

            let documentNumber = `${seqPadded}/${docType}/${monthRoman}/${year}`;
            if (data.document_number) {
                documentNumber = data.document_number;
            }

            const result = await tx.document_Generated.create({
                data: {
                    title: data.title,
                    document_type: data.document_type,
                    description: data.description,
                    status: data.status,
                    document_number: documentNumber,
                    doc_created_at: docDate,
                },
            });

            if (documents && documents.length > 0) {
                await this.handleDocuments(documents, result.id, logs?.userId, tx);
            }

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

    getRomanMonth(date: Date): string {
        const romanMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
        const month = date.getMonth(); // 0–11
        return romanMonths[month];
    }

    async findOne(id: number) {
        return this.prisma.document_Generated.findUnique({
            where: { id },
            include: {
                documentDocsRelateds: {
                    include: {
                        detail: {
                            select: {
                                name: true,
                                filename: true,
                                filepath: true,
                            }
                        },
                    }
                },
            }
        });
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const docs_relateds = await tx.document_DocsRelated.findMany({
                where: { doced_id: id },
                include: {
                    detail: true
                }
            });

            for (const docs_related of docs_relateds) {
                const filePath = path.join(
                    process.cwd(),
                    'public',
                    'assets',
                    'documents',
                    docs_related.detail.filepath,
                );

                try {
                    await fs.unlink(filePath);
                } catch (err) {
                    logger.error(err);
                }

                const doc = await tx.documents.delete({
                    where: { id: docs_related.documents_id },
                });
            }
            const result = await tx.document_Generated.delete({
                where: { id },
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

    async update(
        id: number,
        data: any,
        documents?: Express.Multer.File[],
        logs?: any,
    ) {
        const prisma = this.prisma;
        const transaction = await prisma.$transaction(async (tx) => {
            const exist = await tx.document_Generated.findUnique({
                where: { id },
            });

            if (!exist) {
                throw new NotFoundException('Data not found');
            }

            let documentNumber = exist.document_number;

            if (data.document_type && data.document_type != exist.document_type) {
                // generete new document number
                const docDate = data.doc_created_at ? new Date(data.doc_created_at) : exist.doc_created_at;
                const year = docDate.getFullYear();
                const monthRoman = this.getRomanMonth(docDate);

                let counter = await tx.document_Counter.findUnique({
                    where: {
                        document_type_year: {
                            document_type: data.document_type,
                            year,
                        },
                    },
                });

                if (!counter) {
                    counter = await tx.document_Counter.create({
                        data: {
                            document_type: data.document_type,
                            year,
                            last_sequence_number: 0,
                        },
                    });
                }

                const updatedCounter = await tx.document_Counter.update({
                    where: { id: counter.id },
                    data: {
                        last_sequence_number: {
                            increment: 1,
                        },
                    },
                })

                const seq = updatedCounter.last_sequence_number;
                const seqPadded = seq.toString().padStart(3, '0');

                let docType = null;
                if (data.document_type === 'surat_penugasan') {
                    docType = 'SATGAS';
                } else if (data.document_type === 'document') {
                    docType = 'DDB-D';
                } else {
                    throw new BadRequestException('Invalid document_type');
                }

                documentNumber = `${seqPadded}/${docType}/${monthRoman}/${year}`;
            }

            if (data.document_number && data.document_number != exist.document_number) {
                const duplicateDocNum = await tx.document_Generated.findFirst({
                    where: {
                        document_number: data.document_number,
                    },
                });

                if (duplicateDocNum) {
                    throw new ConflictException('Document number already exist');
                }

                documentNumber = data.document_number;
            }

            const result = await tx.document_Generated.update({
                where: { id },
                data: {
                    title: data.title || exist.title,
                    document_type: data.document_type || exist.document_type,
                    description: data.description || exist.description,
                    status: data.status || exist.status,
                    document_number: documentNumber,
                    doc_created_at: data.doc_created_at || exist.doc_created_at,
                },
            });

            if (data.deletedDocIds?.length) {
                const docsToDelete = await tx.document_DocsRelated.findMany({
                    where: {
                        id: { in: data.deletedDocIds },
                        doced_id: id,
                    },
                    include: {
                        detail: true,
                    },
                });

                for (const docRel of docsToDelete) {
                    const filePath = path.join(
                        process.cwd(),
                        'public',
                        'assets',
                        'documents',
                        docRel.detail.filepath,
                    );
                    try {
                        await fs.unlink(filePath);
                    } catch (err) {
                        logger.error(err);
                    }

                    const doc = await tx.documents.delete({
                        where: { id: docRel.documents_id },
                    });

                    if (doc.assetId) {
                        await tx.asset.delete({
                            where: { id: doc.assetId },
                        });
                    }
                }

                await tx.document_DocsRelated.deleteMany({
                    where: {
                        id: { in: data.deletedDocIds },
                        doced_id: id,
                    },
                });
            }

            if (documents && documents.length > 0) {
                await this.handleDocuments(documents, id, logs?.userId, tx);
            }

            if (logs) {
                await this.logService.updateLog(
                    id,
                    logs.item_type,
                    exist,
                    result,
                    logs.userId,
                    tx,
                );
            }

            const full_result = await tx.document_Generated.findUnique({
                where: { id },
                include: {
                    documentDocsRelateds: {
                        include: {
                            detail: {
                                select: {
                                    name: true,
                                    filename: true,
                                    filepath: true,
                                }
                            }
                        }
                    },
                }
            });
            return full_result;
        });

        return transaction;
    }

    private async handleDocuments(
        documents: Express.Multer.File[],
        docgen_id: number,
        userId: number | undefined,
        tx: Prisma.TransactionClient,
    ) {
        for (const document of documents) {
            try {
                const fileUrl = this.uploadService.getFileUrl(document);
                const fileName = document.originalname;

                // const asset = await tx.asset.create({
                //     data: {
                //         name: fileName,
                //         item_type: Table.documents,
                //     },
                // });

                const uploadedDocument = await tx.documents.create({
                    data: {
                        name: fileName,
                        isPublic: true,
                        filename: fileName,
                        filepath: fileUrl,
                        assetId: null,
                    },
                });

                const log = {
                    item_type: TableAsset.document,
                    userId: userId,
                };

                await this.logService.createLog(
                    log.item_type,
                    uploadedDocument,
                    log.userId,
                    tx,
                );

                await tx.document_DocsRelated.create({
                    data: {
                        doced_id: docgen_id,
                        documents_id: uploadedDocument.id,
                    },
                });
            } catch (err) {
                throw err;
            }
        }
    }

    async updateBulkNumber(year: number, logs?: any) {
        const prisma = this.prisma;

        // Ambil semua document_type unik untuk tahun tersebut
        const documentTypes = await prisma.document_Generated.findMany({
            where: {
                doc_created_at: {
                    gte: new Date(year, 0, 1),
                    lt: new Date(year + 1, 0, 1),
                },
            },
            distinct: ['document_type'],
            select: { document_type: true },
        });

        const getRomanMonth = (date: Date) => {
            const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
            return romans[date.getMonth()];
        };

        const getDocTypeString = (documentType: string) => {
            if (documentType === 'surat_penugasan') return 'SATGAS';
            if (documentType === 'document') return 'DDB-D';
            throw new BadRequestException(`Invalid document_type ${documentType}`);
        };

        let allUpdatedDocs: any[] = [];

        for (const { document_type } of documentTypes) {
            const docs = await prisma.document_Generated.findMany({
                where: {
                    document_type,
                    doc_created_at: {
                        gte: new Date(year, 0, 1),
                        lt: new Date(year + 1, 0, 1),
                    },
                },
                orderBy: { doc_created_at: 'asc' },
            });

            const docTypeStr = getDocTypeString(document_type);

            const updatePromises = docs.map((doc, index) => {
                const seqPadded = (index + 1).toString().padStart(3, '0');
                const monthRoman = getRomanMonth(doc.doc_created_at);
                const docNum = `${seqPadded}/${docTypeStr}/${monthRoman}/${year}`;
                return prisma.document_Generated.update({
                    where: { id: doc.id },
                    data: { document_number: docNum },
                });
            });

            const updatedDocs = await prisma.$transaction(updatePromises);

            allUpdatedDocs = allUpdatedDocs.concat(updatedDocs);
        }

        if (logs) {
            await this.logService.updateLog(
                null,
                logs.item_type,
                logs.old_value,
                allUpdatedDocs,
                logs.userId,
                prisma,
                true
            );
        }

        return { updated_count: allUpdatedDocs.length, updated_documents: allUpdatedDocs };
    }
}
