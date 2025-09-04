import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();
  }
  async onModuleInit() {
    await this.$connect(); // Koneksi ke database saat aplikasi diinisialisasi
  }

  async onModuleDestroy() {
    await this.$disconnect(); // Putuskan koneksi ke database saat modul dihancurkan
  }

  async cleanupOldLoginAttempts(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.loginAttempts.deleteMany({
      where: {
        attemptedAt: {
          lt: cutoffDate,
        },
      },
    });

    return result.count;
  }

  // Helper method untuk unlock users yang sudah lewat masa locknya
  async unlockExpiredUsers(): Promise<number> {
    const now = new Date();

    const result = await this.user.updateMany({
      where: {
        lockedUntil: {
          lt: now,
        },
      },
      data: {
        lockedUntil: null,
        failedAttempts: 0,
      },
    });

    return result.count;
  }
}
