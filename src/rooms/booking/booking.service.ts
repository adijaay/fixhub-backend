import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { logger, LogService } from 'src/utils';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { WhatsappService } from 'src/whatsapp/whatsapp.service';

@Injectable()
export class BookingService {
    constructor(private prisma: PrismaService, private logService: LogService,
        private whatsappService: WhatsappService, // tambahkan dependency ini
    ) { }

    async findAll(data?: any) {
        const where: any = {};

        if (data.search) {
            where.OR = [{ name: { contains: data.search } }];
        }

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

        const sortBy = data.sortBy || 'startTime';
        const order = data.order === 'desc' ? 'desc' : 'asc';

        const skip = (page - 1) * perPage;

        const totalItems = await this.prisma.roomBooking.count({
            where,
        });

        const totalPages = Math.ceil(totalItems / perPage);

        const items = await this.prisma.roomBooking.findMany({
            where,
            include: {
                room: {
                    select: {
                        name: true,
                        capacity: true,
                        location: true
                    }
                },
                user: {
                    select: {
                        name: true,
                        email: true,
                    },
                },
            },
            skip: skip,
            take: perPage, orderBy: {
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

    async findOne(id: number) {
        return this.prisma.roomBooking.findUnique({
            where: { id },
            include: {
                room: {
                    select: {
                        name: true,
                        capacity: true,
                        location: true
                    }
                },
                user: {
                    select: {
                        name: true,
                        email: true,
                    },
                },
            },
        });
    }

    async create(dto: CreateBookingDto, userId: number, logs?: any) {
        const prisma = this.prisma;

        const { roomId, startTime, endTime, title, description } = dto;

        const start = new Date(startTime);
        const end = new Date(endTime);

        if (start >= end) {
            throw new BadRequestException('End time must be after start time');
        }

        // Cek apakah ruang tersedia
        const conflict = await this.prisma.roomBooking.findFirst({
            where: {
                roomId,
                status: 'booked',
                startTime: { lt: end },
                endTime: { gt: start },
            },
        });

        if (conflict) {
            throw new ConflictException('Waktu booking tabrakan dengan booking lain');
        }

        const room = await this.prisma.room.findUnique({ where: { id: roomId } });

        if (!room) {
            throw new NotFoundException(`Room #${roomId} not found`);
        }

        const status = room.requiresApproval ? 'pending' : 'booked';

        const user = await this.prisma.user.findUnique({ where: { id: userId } });

        if (!user) {
            throw new NotFoundException(`User #${userId} not found`);
        }

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await this.prisma.roomBooking.create({
                data: {
                    roomId,
                    userId,
                    startTime,
                    endTime,
                    title,
                    description,
                    status,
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

            // if (user.phone) {
            //     const message = `Booking ruang ${room.name} pada ${startTime} - ${endTime} berhasil dibuat.`;
            //     await this.whatsappService.sendMessage(user.phone, message);
            // }

            return result;
        });

        if (user.phone && status === 'booked') {
            const startDate = new Date(startTime);
            const endDate = new Date(endTime);
            const formattedRange = `${startDate.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} - ${endDate.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`;

            const message = `Booking ruang ${room.name} pada ${formattedRange} berhasil dibuat.`;
            try {
                await this.whatsappService.sendMessage(user.phone, message);
            } catch (error) {
                logger.error(`Gagal kirim WhatsApp: ${error?.message || error}`);
            }
        }

        return transaction;
    }

    async update(id: number, dto: UpdateBookingDto, logs: any) {
        const exist = await this.prisma.roomBooking.findUnique({ where: { id } });
        if (!exist) {
            throw new NotFoundException(`Room booking #${id} not found`);
        }

        const { startTime, endTime, roomId } = dto;

        if (startTime && endTime) {
            const start = new Date(startTime);
            const end = new Date(endTime);
            if (start >= end) {
                throw new BadRequestException('End time must be after start time');
            }

            const conflict = await this.prisma.roomBooking.findFirst({
                where: {
                    id: { not: id },
                    roomId: roomId || exist.roomId,
                    status: 'booked',
                    startTime: { lt: end },
                    endTime: { gt: start },
                },
            });

            if (conflict) {
                throw new ConflictException('Waktu booking tabrakan dengan booking lain');
            }
        }

        const room = await this.prisma.room.findUnique({ where: { id: roomId } });

        if (!room) {
            throw new NotFoundException(`Room #${roomId} not found`);
        }

        const status = room.requiresApproval ? 'pending' : 'booked';

        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await this.prisma.roomBooking.update({
                where: { id },
                data: {
                    ...dto,
                },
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

    async delete(id: number, logs: any, userId?: number) {
        const prisma = this.prisma;

        const transaction = await prisma.$transaction(async (tx) => {
            const result = await tx.roomBooking.delete({
                where: {
                    id: id,
                    userId: userId,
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
}
