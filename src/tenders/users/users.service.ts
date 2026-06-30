import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService, UploadService } from 'src/utils';
import { TenderUsersDTO } from './dto/tenderusers.dto';
import { UpdateTenderUsersDTO } from './dto/updatetenderusers.dto';
import { Table } from 'src/constants';
import { Prisma } from '@prisma/client';
import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as ExcelJS from 'exceljs';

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

        if (data.np) {
            where.user = {
                np: data.np,
            };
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
                        np: true,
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
                        linkSk: entry.linkSk,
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

    async processTenderUsersXlsx(filePath: string, logs?: any) {
        try {
            const workbook = XLSX.readFile(filePath);
            const sheetName = workbook.SheetNames[0];

            if (!sheetName) {
                throw new BadRequestException('No sheets found in XLSX file');
            }

            const worksheet = workbook.Sheets[sheetName];
            const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, {
                defval: '',
                blankrows: false,
            });

            fs.unlinkSync(filePath);

            if (jsonData.length === 0) {
                throw new BadRequestException('XLSX file is empty');
            }

            const tenderUsers: any[] = [];
            const errors: string[] = [];
            let totalValidRows = 0;

            // Collect all NP values first for batch lookup
            const npList: string[] = [];
            jsonData.forEach((row, index) => {
                const np = this.getColumnValue(row, ['NP', 'np', 'Nomor Pegawai', 'nomor_pegawai']);
                if (np) npList.push(np);
            });

            // Batch lookup users by NP
            const users = await this.prisma.user.findMany({
                where: { np: { in: npList } },
                select: { id: true, np: true },
            });
            const npToUserId = new Map<string, number>();
            users.forEach(u => npToUserId.set(u.np!, u.id));

            jsonData.forEach((row, index) => {
                const rowNumber = index + 2;

                const hasAnyData = Object.values(row).some(value =>
                    value && String(value).trim() !== ''
                );

                if (!hasAnyData) {
                    return;
                }

                totalValidRows++;

                const tenderId = this.getColumnValue(row, ['Tender ID', 'tenderId', 'tender_id']);
                const np = this.getColumnValue(row, ['NP', 'np', 'Nomor Pegawai', 'nomor_pegawai']);
                const role = this.getColumnValue(row, ['Role', 'role']);
                const cvLink = this.getColumnValue(row, ['CV Link', 'cvLink', 'cv_link']);
                const linkIjazah = this.getColumnValue(row, ['Link Ijazah', 'linkIjazah', 'link_ijazah']);
                const linkSertifikat = this.getColumnValue(row, ['Link Sertifikat', 'linkSertifikat', 'link_sertifikat']);
                const linkSk = this.getColumnValue(row, ['Link SK', 'linkSk', 'link_sk']);

                if (!tenderId || !np || !role) {
                    errors.push(`Row ${rowNumber}: Tender ID, NP, and Role are required`);
                    return;
                }

                const userId = npToUserId.get(np);
                if (!userId) {
                    errors.push(`Row ${rowNumber}: User with NP ${np} not found`);
                    return;
                }

                tenderUsers.push({
                    tenderId: Number(tenderId),
                    userId,
                    role,
                    cvLink: cvLink || null,
                    linkIjazah: linkIjazah || null,
                    linkSertifikat: linkSertifikat || null,
                    linkSk: linkSk || null,
                });
            });

            if (tenderUsers.length === 0) {
                throw new BadRequestException('No valid tender users found in XLSX file');
            }

            const result = await this.bulkUpsertTenderUsers(tenderUsers, errors);

            if (logs) {
                await this.logService.createLog(
                    "upload xlsx tender users",
                    result,
                    logs.userId,
                );
            }

            return {
                totalRows: totalValidRows,
                skippedRows: errors.length,
                ...result,
                errors,
            };

        } catch (error) {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
            throw error;
        }
    }

    private async bulkUpsertTenderUsers(tenderUsers: any[], errors: string[]) {
        const prisma = this.prisma;
        let created = 0;
        let updated = 0;

        await prisma.$transaction(async (tx) => {
            for (const entry of tenderUsers) {
                const tender = await tx.tenders.findUnique({
                    where: { id: entry.tenderId }
                });
                if (!tender) {
                    errors.push(`Tender with ID ${entry.tenderId} not found`);
                    continue;
                }

                const existing = await tx.tenderUsers.findUnique({
                    where: {
                        tenderId_userId: {
                            tenderId: entry.tenderId,
                            userId: entry.userId
                        }
                    }
                });

                if (existing) {
                    await tx.tenderUsers.update({
                        where: {
                            tenderId_userId: {
                                tenderId: entry.tenderId,
                                userId: entry.userId
                            }
                        },
                        data: {
                            role: entry.role,
                            cvLink: entry.cvLink,
                            linkIjazah: entry.linkIjazah,
                            linkSertifikat: entry.linkSertifikat,
                            linkSk: entry.linkSk,
                            updated_at: new Date()
                        }
                    });
                    updated++;
                } else {
                    await tx.tenderUsers.create({
                        data: {
                            tenderId: entry.tenderId,
                            userId: entry.userId,
                            role: entry.role,
                            cvLink: entry.cvLink,
                            linkIjazah: entry.linkIjazah,
                            linkSertifikat: entry.linkSertifikat,
                            linkSk: entry.linkSk,
                        }
                    });
                    created++;
                }
            }
        });

        return {
            createdUsers: created,
            updatedUsers: updated,
        };
    }

    private getColumnValue(row: any, possibleKeys: string[]): string | null {
        for (const key of possibleKeys) {
            const value = row[key];
            if (value !== undefined && value !== null && value !== '') {
                const stringValue = String(value).trim();
                if (stringValue !== '' && stringValue !== '-' && stringValue !== 'N/A') {
                    return stringValue;
                }
            }
        }
        return null;
    }

    async generateTemplate(): Promise<Buffer> {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Template');

        worksheet.columns = [
            { header: 'Tender ID', key: 'tenderId', width: 12 },
            { header: 'NP', key: 'np', width: 15 },
            { header: 'Role', key: 'role', width: 20 },
            { header: 'CV Link', key: 'cvLink', width: 30 },
            { header: 'Link Ijazah', key: 'linkIjazah', width: 30 },
            { header: 'Link Sertifikat', key: 'linkSertifikat', width: 30 },
            { header: 'Link SK', key: 'linkSk', width: 30 },
        ];

        const headerRow = worksheet.getRow(1);
        headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '2563EB' },
        };

        worksheet.addRow({
            tenderId: 1,
            np: '12345',
            role: 'Project Manager',
            cvLink: 'https://drive.google.com/cv1',
            linkIjazah: 'https://drive.google.com/ijazah1',
            linkSertifikat: 'https://drive.google.com/sert1',
            linkSk: 'https://drive.google.com/sk1',
        });

        worksheet.addRow({
            tenderId: 1,
            np: '12346',
            role: 'Engineer',
            cvLink: 'https://drive.google.com/cv2',
            linkIjazah: 'https://drive.google.com/ijazah2',
            linkSertifikat: 'https://drive.google.com/sert2',
            linkSk: 'https://drive.google.com/sk2',
        });

        const buffer = await workbook.xlsx.writeBuffer();
        return Buffer.from(buffer);
    }

    async exportExcel(query: any, userId: number): Promise<Buffer> {
        const result = await this.findAll({ ...query, per_page: 10000 });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Tender Users');

        worksheet.columns = [
            { header: 'Tender ID', key: 'tenderId', width: 12 },
            { header: 'NP', key: 'np', width: 15 },
            { header: 'User Name', key: 'userName', width: 25 },
            { header: 'Role', key: 'role', width: 20 },
            { header: 'CV Link', key: 'cvLink', width: 30 },
            { header: 'Link Ijazah', key: 'linkIjazah', width: 30 },
            { header: 'Link Sertifikat', key: 'linkSertifikat', width: 30 },
            { header: 'Link SK', key: 'linkSk', width: 30 },
            { header: 'Created At', key: 'createdAt', width: 20 },
        ];

        const headerRow = worksheet.getRow(1);
        headerRow.font = { bold: true, color: { argb: 'FFFFFF' } };
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: '2563EB' },
        };

        result.data.forEach((item: any) => {
            worksheet.addRow({
                tenderId: item.tenderId,
                np: item.user?.np || '-',
                userName: item.user?.name || '-',
                role: item.role || '-',
                cvLink: item.cvLink || '-',
                linkIjazah: item.linkIjazah || '-',
                linkSertifikat: item.linkSertifikat || '-',
                linkSk: item.linkSk || '-',
                createdAt: item.created_at
                    ? new Date(item.created_at).toISOString()
                    : '-',
            });
        });

        const buffer = await workbook.xlsx.writeBuffer();
        return Buffer.from(buffer);
    }
}
