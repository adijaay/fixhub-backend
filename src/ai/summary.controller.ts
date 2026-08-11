import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ModuleConstantKey } from 'src/constants/modules.constant';
import { DashboardsService } from 'src/dashboards/dashboards.service';
import { Permission } from 'src/utils/permissions';
import { PdfParserService } from './pdfparse.service';
import { SummaryService } from './summary.service';
import * as path from 'path';

@Controller('summary')
export class SummaryController {
  constructor(
    private readonly summaryService: SummaryService,
    private readonly dashboardsService: DashboardsService,
    private readonly pdfParserService: PdfParserService,
  ) {}

  @Post()
  @HttpCode(200)
  async getSummary(@Body('text') text: string) {
    return this.summaryService.generateSummary(text);
  }

  @Post('/pdf')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  async parsePdf(@Body('filePath') filePath: string) {
    try {
      // Path traversal protection
      const baseDir = path.resolve(process.cwd(), 'public', 'assets', 'documents');
      const resolvedPath = path.resolve(baseDir, filePath);
      if (!resolvedPath.startsWith(baseDir)) {
        throw new BadRequestException('Invalid file path');
      }

      const text = await this.pdfParserService.parsePdf(resolvedPath);

      if (text === 'File tidak ditemukan') {
        throw new BadRequestException('File tidak ditemukan');
      }

      const prompt = `
        Buat ringkasan singkat dan informatif dari teks hasil dokumen berikut dalam format HTML sederhana, tanpa tag <html>, <head>, atau <body>. 
        Tolong buatkan ringkasan yang jelas dan terstruktur dari dokumen PDF yang saya unggah. Soroti poin-poin penting, seperti:

        Latar belakang atau tujuan dokumen

        Pokok-pokok kebijakan atau aturan utama

        Pihak yang terlibat atau terdampak

        Implikasi hukum atau administratif

        Tanggal berlaku atau masa berlaku

        Gunakan format poin-poin atau paragraf singkat yang mudah dipahami. Jika ada istilah hukum atau kebijakan yang penting, tolong beri penjelasan singkat.
        Gunakan tag HTML seperti <p>, <ul>, <li>, dan <strong> untuk memformat ringkasan agar mudah dibaca.
        Tidak perlu ada pertanyaan lagi.

        Teks: ${text}
      `;

      return this.summaryService.generateSummary(prompt);
    } catch (error) {
      return { error: error.message };
    }
  }

  @Post('/asset')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.dashboard_asset, 'r')
  async asset(@Body() data: any) {
    const assetData = await this.dashboardsService.assetData2(data);
    const prompt = `
    Buat ringkasan singkat dan informatif dari data aset berikut dalam format HTML sederhana, tanpa tag <html>, <head>, atau <body> tidak perlu ada judul ringkasan. 
    Gunakan tag HTML seperti <table> <p>, <ul>, <li>, dan <strong> untuk memformat ringkasan agar mudah dibaca. 
    Fokus pada poin-poin penting seperti jumlah total aset, nilai total, dan status aset yang perlu diperhatikan 
    (misalnya, aset yang akan kedaluwarsa atau sudah kedaluwarsa). Tidak perlu ada pertanyaan lagi.
    Bikinkan table juga untuk data expired, Tablenya akan ada kolom ID, Name, Type (domain, license, computer).
    Tidak perlu ada pertanyaan lagi.
    Data Aset: ${JSON.stringify(assetData.asset)}
  `;
    return this.summaryService.generateSummary(prompt);
  }

  @Post('/project')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @Permission(ModuleConstantKey.dashboard_project, 'r')
  async project(@Body() data: any) {
    const projectData = await this.dashboardsService.projectData(data);

    const prompt = `
      Buat ringkasan singkat dan informatif dari data proyek berikut dalam format HTML sederhana, tanpa tag <html>, <head>, atau <body>. 
      Gunakan tag HTML seperti <p>, <ul>, <li>, dan <strong> untuk memformat ringkasan agar mudah dibaca. 
      Fokus pada poin-poin penting seperti jumlah total proyek, nilai total proyek, nilai aset terkait, dan status proyek.
      Tidak perlu ada pertanyaan lagi.

      Data Proyek: ${JSON.stringify(projectData)}
    `;

    return this.summaryService.generateSummary(prompt);
  }
}
