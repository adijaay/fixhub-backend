import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { TenderUsersDTO } from './dto/tenderusers.dto';
import { UpdateTenderUsersDTO } from './dto/updatetenderusers.dto';
import { Table } from 'src/constants';
import { Prisma } from '@prisma/client';

type DataPerson = {
    tenderId: number;
    userId: number;
    role: string;
}

@Injectable()
export class UsersService {
    constructor(
        private logService: LogService,
        private prisma: PrismaService,
    ) { }

    async findAll(data?: any) {
        const where: any = {};

        if (data.tenderId) {
            where.tenderId = Number(data.tenderId);
        }

        if (data.userId) {
            where.userId = Number(data.userId);
        }

        if (data.role) {
            where.role = data.role;
        }

        const page = Number(data.page) || 1;
        const perPage = Number(data.per_page) || 10;

        const sortBy = data.sortBy || 'role';
        const order = data.order === 'asc' ? 'asc' : 'desc';

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.tenderUsers.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const include: any = {};
        if (data.tenderInclude === true || data.tenderInclude === 'true') {
            include.tender = true;
        }

        const items = await this.prisma.tenderUsers.findMany({
            where,
            skip: skip,
            take: perPage,
            orderBy: {
                [sortBy]: order,
            },
            include: {
                ...(Object.keys(include).length > 0 ? include : {}),
                user: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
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

    async create(data: TenderUsersDTO, documents?: Express.Multer.File[], logs?: any) {
        const prisma = this.prisma;

        const tender = await prisma.tenders.findUnique({
            where: {
                id: data.tenderId,
            },
        })

        if (!tender) {
            throw new NotFoundException('Tender not found');
        }

        const user = await prisma.user.findUnique({
            where: {
                id: data.userId,
            },
        })

        if (!user) {
            throw new NotFoundException('User not found');
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.tenderUsers.create({
                data,
            });

            // if (documents && documents.length > 0) {
            //     await this.handleDocuments(
            //         documents,
            //         result.id,
            //         logs?.userId,
            //         tx
            //     );
            // }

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
        const prisma = this.prisma;
        const result = await prisma.tenderUsers.findUnique({
            where: {
                id,
            },
        });

        if (!result) {
            throw new NotFoundException('Tender User not found');
        }
        return result;
    }

    async delete(id: number, logs?: any) {
        const prisma = this.prisma;
        const result = await prisma.tenderUsers.delete({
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
                prisma,
            );
        }
        return result;
    }

    async update(id: number, data: UpdateTenderUsersDTO, logs?: any) {
        const prisma = this.prisma;
        const exist = await prisma.tenderUsers.findUnique({
            where: {
                id,
            },
        });
        if (!exist) {
            throw new NotFoundException('Tender User not found');
        }

        const result = await prisma.tenderUsers.update({
            where: {
                id,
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
                prisma,
            );
        }
        return result;
    }

    async createMany(data: TenderUsersDTO[], logs?: any) {
        const prisma = this.prisma;
        const results = [];

        await prisma.$transaction(async (tx) => {
            for (const entry of data) {
                // Validasi tender
                const tender = await tx.tenders.findUnique({
                    where: { id: entry.tenderId }
                });
                if (!tender) {
                    throw new NotFoundException(`Tender with ID ${entry.tenderId} not found`);
                }

                // Validasi user
                const user = await tx.user.findUnique({
                    where: { id: entry.userId }
                });
                if (!user) {
                    throw new NotFoundException(`User with ID ${entry.userId} not found`);
                }

                // Buat record tenderUsers
                const result = await tx.tenderUsers.create({ data: entry });

                // Log jika ada (untuk setiap entry)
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
        });

        return results;
    }

    async smartUpdateProjectUsers(tenderId: number, newUserAssignments: TenderUsersDTO[], logs?: any) {
        const prisma = this.prisma;
        const results = [];

        await prisma.$transaction(async (tx) => {
            // 1. Get existing assignments
            const existingAssignments = await tx.tenderUsers.findMany({
                where: { tenderId: tenderId }
            });

            const newUserIds = newUserAssignments.map(a => a.userId);
            const existingUserIds = existingAssignments.map(a => a.userId);

            // 2. DELETE assignments yang tidak ada di input baru
            const usersToRemove = existingUserIds.filter(id => !newUserIds.includes(id));
            if (usersToRemove.length > 0) {
                await tx.tenderUsers.deleteMany({
                    where: {
                        tenderId: tenderId,
                        userId: { in: usersToRemove }
                    }
                });
            }

            // 3. UPSERT untuk semua assignments di input
            for (const entry of newUserAssignments) {
                const user = await tx.user.findUnique({
                    where: { id: entry.userId }
                });

                if (!user) {
                    throw new NotFoundException(`User with ID ${entry.userId} not found`);
                }

                // UPSERT: Create new atau update existing
                await tx.tenderUsers.upsert({
                    where: {
                        tenderId_userId: {
                            tenderId: entry.tenderId,
                            userId: entry.userId
                        }
                    },
                    create: entry,
                    update: {
                        role: entry.role,
                        cvLink: entry.cvLink,
                        linkIjazah: entry.linkIjazah,
                        linkSertifikat: entry.linkSertifikat,
                        updated_at: new Date()
                    }
                });

                // Re-fetch with user relation included
                const result = await tx.tenderUsers.findUnique({
                    where: {
                        tenderId_userId: {
                            tenderId: entry.tenderId,
                            userId: entry.userId
                        }
                    },
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                });

                if (logs) {
                    await this.logService.createLog(logs.item_type, result, logs.userId, tx);
                }

                results.push(result);
            }
        });

        return results;
    }

    // private async handleDocuments(
    //     documents: Express.Multer.File[],
    //     tenderUser_id: number,
    //     userId: number | undefined,
    //     tx: Prisma.TransactionClient,
    // ) {
    //     for (const document of documents) {
    //         try {
    //             const fileUrl = this.uploadService.getFileUrl(document);
    //             const fileName = document.originalname;

    //             const asset = await tx.asset.create({
    //                 data: {
    //                     name: fileName,
    //                     item_type: "tender_user_docs",
    //                 },
    //             });

    //             const uploadedDocument = await tx.documents.create({
    //                 data: {
    //                     name: fileName,
    //                     isPublic: true,
    //                     filename: fileName,
    //                     filepath: fileUrl,
    //                     assetId: asset.id,
    //                 },
    //             });

    //             const log = {
    //                 item_type: Table.tender,
    //                 userId: userId,
    //             };

    //             await this.logService.createLog(
    //                 log.item_type,
    //                 uploadedDocument,
    //                 log.userId,
    //                 tx,
    //             );

    //             await tx.tenderUsersDocs.create({
    //                 data: {
    //                     tenderUserId: tenderUser_id,
    //                     documentId: uploadedDocument.id,
    //                 },
    //             });

    //         } catch (err) {
    //             throw err;
    //         }
    //     }
    // }
}
