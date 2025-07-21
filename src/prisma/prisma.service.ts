import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super();
  }
  async onModuleInit() {
    await this.$connect(); // Koneksi ke database saat aplikasi diinisialisasi
  }

  async onModuleDestroy() {
    await this.$disconnect(); // Putuskan koneksi ke database saat modul dihancurkan
  }
}
