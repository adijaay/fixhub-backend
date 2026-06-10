import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { PrismaService } from 'src/prisma';
import { logger } from '../utils/logger.utils';
import { SettingConstantKey } from 'src/constants/settings.constant';

@Injectable()
export class EmailService {
  private transporter;

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
        // Gunakan commented transport jika ingin pakai sendmail lokal
    // this.transporter = nodemailer.createTransport({
    //   sendmail: true,
    //   newline: 'unix',
    //   path: '/usr/sbin/sendmail',
    // });

    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('EMAIL_HOST'),
      port: this.configService.get<number>('EMAIL_PORT'),
      secure: this.configService.get('EMAIL_SECURE') === 'true',
      auth: {
        user: this.configService.get<string>('EMAIL_USER'),
        pass: this.configService.get<string>('EMAIL_PASS'),
      },
    });
  }

    generateEmailHtmlTemplate(bodyContent: string): string {
    return `
      <!DOCTYPE html>
      <html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
      <head>
        <title></title>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>
          /* Reset & Base */
          * { box-sizing: border-box }
          body { 
            margin: 0; 
            padding: 0; 
            -webkit-text-size-adjust: none;
            text-size-adjust: none;
            background-color: #f4f6f9;
            font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
          }
          a[x-apple-data-detectors] { color: inherit !important; text-decoration: inherit !important }

          /* Responsive */
          @media (max-width: 620px) {
            .email-container { width: 100% !important }
            .email-padding { padding: 20px 16px !important }
            .logo-img { width: 110px !important }
            .footer-text { font-size: 11px !important }
          }
        </style>
      </head>
      <body>
        <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#f4f6f9;padding:30px 10px;">
          <tr>
            <td align="center">
              <!-- Outer Container -->
              <table class="email-container" width="600" border="0" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.08);">

                <!-- HEADER: Logo & Brand Bar -->
                <tr>
                  <td style="background: linear-gradient(135deg, #0a2a5e 0%, #1a3f7a 100%); padding: 32px 32px 28px; text-align: center;">
                    <img src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgg1c-Jb8edVrn71SEEA3dxCDGIqFYcfC2hMhMN3oKvlgCMbqur2KPiZDRBaJXsYgBeer72O3hj52djbub8rtmJg1bRFWFfpanp5I0sHaDFtYJxKD3cs1p87p8XyWqbmHvqPBXJSiFPe7pkX3pfZSSEUKu9CiKPDppJtuyjoh4SVogde6u6kYHBBYs7Tqhz/s1600/peruriputih.png" alt="Peruri Logo" style="display:block;height:auto;border:0;width:130px;margin:0 auto;" width="130" class="logo-img">
                  </td>
                </tr>

                <!-- BODY: Content Area -->
                <tr>
                  <td class="email-padding" style="padding: 36px 32px 24px;">
                    <!-- Body Content -->
                    <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                      <tr>
                        <td style="color:#333333;font-size:15px;line-height:1.7;font-family:'Segoe UI',Arial,Helvetica,sans-serif;">
                          ${bodyContent}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- DIVIDER -->
                <tr>
                  <td style="padding: 0 32px;">
                    <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                      <tr>
                        <td style="border-top: 1px solid #e8eaed; height: 1px; line-height: 1px; font-size: 1px;">&nbsp;</td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- SYSTEM NOTIFICATION BANNER -->
                <tr>
                  <td style="padding: 20px 32px 28px;">
                    <table width="100%" border="0" cellpadding="14" cellspacing="0" role="presentation" style="background-color:#f0f4fa;border-radius:8px;">
                      <tr>
                        <td style="text-align:center;">
                          <span style="font-size:13px;color:#4a6a9a;font-family:'Segoe UI',Arial,Helvetica,sans-serif;line-height:1.5;">
                            Notifikasi ini dikirimkan secara otomatis melalui sistem
                            <br>
                            <strong style="color:#0a2a5e;">fixhub.peruri.co.id</strong>
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- FOOTER -->
                <tr>
                  <td style="background-color:#f8f9fb;padding: 18px 32px; text-align: center;">
                    <span style="font-size:12px;color:#888888;font-family:'Segoe UI',Arial,Helvetica,sans-serif;line-height:1.5;" class="footer-text">
                      <strong style="color:#555;">Governance & Policy Department</strong><br>
                      Digital Strategy, Planning, & Architecture Division<br>
                      Perum Peruri
                    </span>
                  </td>
                </tr>

              </table>
              <!-- End Outer Container -->
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
  }

  async verifyConnection() {
    try {
      await this.transporter.verify();
      logger.info('SMTP connection verified successfully');
      return true;
    } catch (error) {
      logger.error(`SMTP verification failed: ${error.message}`);
      return false;
    }
  }

  async sendMail(to: string, subject: string, bodyContent: string) {
    await this.verifyConnection();

    const name = this.configService.get<string>('EMAIL_NAME');
    const user = this.configService.get<string>('EMAIL_USER');
    const from = `${name} <${user}>`;
    // const htmlWithBody = emailHtmlTemplate.replace('{body}', bodyContent);
    const htmlWithBody = this.generateEmailHtmlTemplate(bodyContent);

    const mailOptions = {
      from,
      to,
      subject,
      text: bodyContent,
      html: htmlWithBody,
    };

    let emailRecord;

    try {
      emailRecord = await this.prisma.emailNotification.create({
        data: {
          recipientEmail: to,
          subject,
          body: bodyContent,
          status: 'PENDING',
        },
      });

      const info = await this.transporter.sendMail(mailOptions);

      if (info) {
        await this.prisma.emailNotification.update({
          where: { id: emailRecord.id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
          },
        });

        logger.info(`Sent email to ${to} with subject "${subject}"`);
      }
      return info;
    } catch (error) {
      if (emailRecord) {
        await this.prisma.emailNotification.update({
          where: { id: emailRecord.id },
          data: {
            status: 'FAILED',
            errorMessage: error.message,
          },
        });
      }
      logger.error(`Failed to send email to ${to}. Error: ${error.message}`);
      logger.error(error);
    }
  }

  async resendMail(to: string, subject: string, bodyContent: string) {
    const name = this.configService.get<string>('EMAIL_NAME');
    const user = this.configService.get<string>('EMAIL_USER');
    const from = `${name} <${user}>`;

    const htmlWithBody = this.generateEmailHtmlTemplate(bodyContent);
    // const htmlWithBody = emailHtmlTemplate.replace('{body}', bodyContent);

    const mailOptions = {
      from,
      to,
      subject,
      text: bodyContent,
      html: htmlWithBody,
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      logger.info(`Sent email to ${to} with subject "${subject}"`);
      return info;
    } catch (error) {
      logger.error(`Failed to send email to ${to}. Error: ${error.message}`);
      logger.error(error);
    }
  }

  async sendReminderEmail(subject: string, bodyContent: string): Promise<void> {
    const name = this.configService.get<string>('EMAIL_NAME');
    const user = this.configService.get<string>('EMAIL_USER');
    const from = `${name} <${user}>`;

    const htmlWithBody = this.generateEmailHtmlTemplate(bodyContent);

    const recipients = await this.prisma.settings.findMany({
      where: { key: SettingConstantKey.picReminderAsset },
    });

    const emailSenders =
      recipients.length > 0
        ? recipients.map((r) => r.value)
        : ['guntur.pramudya@inadigital.co.id'];

    let emailRecords: any[] = [];

    try {
      // simpan log ke DB
      emailRecords = await Promise.all(
        emailSenders.map((recipient) =>
          this.prisma.emailNotification.create({
            data: {
              recipientEmail: recipient,
              subject,
              body: bodyContent,
              status: 'PENDING',
            },
          })
        )
      );

      // kirim email ke semua penerima
      const info = await this.transporter.sendMail({
        from,
        to: emailSenders, // bisa array
        subject,
        text: bodyContent,
        html: htmlWithBody,
      });

      if (info) {
        await Promise.all(
          emailRecords.map((record) =>
            this.prisma.emailNotification.update({
              where: { id: record.id },
              data: {
                status: 'SENT',
                sentAt: new Date(),
              },
            })
          )
        );

        logger.info(`Sent email to ${emailSenders.join(', ')} with subject "${subject}"`);
      }

      return info;
    } catch (error) {
      if (emailRecords.length > 0) {
        await Promise.all(
          emailRecords.map((record) =>
            this.prisma.emailNotification.update({
              where: { id: record.id },
              data: {
                status: 'FAILED',
                errorMessage: error.message,
              },
            })
          )
        );
      }

      logger.error(`Failed to send email to ${emailSenders.join(', ')}. Error: ${error.message}`);
      logger.error(error);
    }
  }

  async getFailedEmails() {
    const emails = await this.prisma.emailNotification.findMany({
      where: { status: 'FAILED' },
    });
    return emails;
  }

  async getPendingAndFailedEmails() {
    const emails = await this.prisma.emailNotification.findMany({
      where: {
        status: { not: 'SENT' },
      },
    });
    return emails;
  }

  async resendEmails() {
    const emails = await this.getPendingAndFailedEmails();

    for (const email of emails) {
      const { id, recipientEmail, subject, body } = email;

      try {
        await this.prisma.emailNotification.update({
          where: { id },
          data: {
            status: 'PROCESSING',
          },
        });

        const result = await this.resendMail(recipientEmail, subject, body);
        if (result) {
          await this.prisma.emailNotification.update({
            where: { id },
            data: {
              status: 'SENT',
              sentAt: new Date(),
            },
          });
        } else {
          await this.prisma.emailNotification.update({
            where: { id },
            data: {
              status: 'FAILED',
            },
          });
        }

        logger.info(
          `Successfully resent email to ${recipientEmail} with subject "${subject}"`,
        );
      } catch (error) {
        // Update status back to FAILED if resend fails
        await this.prisma.emailNotification.update({
          where: { id },
          data: {
            status: 'FAILED',
            errorMessage: error.message,
          },
        });

        logger.error(
          `Failed to resend email to ${recipientEmail}. Error: ${error.message}`,
        );
      }
    }
  }
}
