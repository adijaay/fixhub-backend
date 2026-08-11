import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { EmailService } from './email.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';

@Controller('email')
@UseGuards(JwtAuthGuard)
export class EmailController {
  constructor(private readonly emailService: EmailService) { }

  @Post('send')
  @Permission('email', 'c')
  async sendEmail(
    @Body() body: { to: string; subject: string; text: string; html?: string },
  ) {
    const { to, subject, text } = body;
    return this.emailService.sendMail(to, subject, text);
  }

  @Post('notify-registered')
  @HttpCode(HttpStatus.OK)
  @Permission('email', 'c')
  async notifyRegistered(@Body() body: { email: string }) {
    const { email } = body;
    if (!email) {
      return {
        success: false,
        message: 'Alamat email wajib diisi.',
      };
    }

    const subject = 'Informasi Pendaftaran Email – FixHub PERURI';

    const bodyContent =
      `<p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Yth. Bapak/Ibu,
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Dengan hormat,
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Kami informasikan bahwa alamat email
        <strong style="color: #0a2a5e;">${email}</strong>
        telah terdaftar pada sistem <strong>FixHub PERURI</strong> untuk mendukung proses
        talent management di lingkungan <strong>Direktorat Digital Bisnis</strong>.
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Email ini akan digunakan sebagai media komunikasi resmi terkait penggunaan sistem
        FixHub PERURI, termasuk penyampaian notifikasi, informasi, dan pembaruan yang
        berkaitan dengan informasi dan kegiatan di lingkungan Direktorat Digital Bisnis.
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Untuk mengakses sistem FixHub PERURI, silakan kunjungi tautan berikut:
        <br />
        <a
          href="https://fixhub.peruri.co.id"
          target="_blank"
          style="color: #0a2a5e; font-weight: bold;"
        >
          https://fixhub.peruri.co.id
        </a>
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        <em>
          Catatan: Saat ini sistem FixHub PERURI hanya dapat diakses melalui jaringan internal PERURI.
        </em>
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Apabila terdapat pertanyaan atau kendala terkait akses maupun penggunaan sistem,
        silakan menghubungi tim kami melalui kontak yang tersedia.
      </p>

      <p style="margin: 0 0 16px 0; font-size: 15px; color: #333333;">
        Terima kasih atas perhatian dan kerja sama yang diberikan.
      </p>

      <p style="margin: 16px 0 0 0; font-size: 15px; color: #333333;">
        Hormat kami,
      </p>

      <p style="margin: 4px 0 0 0; font-size: 15px; color: #333333;">
        <strong>Governance & Policy Department</strong>
      </p>`;
    return this.emailService.sendMail(email, subject, bodyContent);
  }
}

