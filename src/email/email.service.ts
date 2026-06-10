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
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('EMAIL_HOST'),
      port: this.configService.get<number>('EMAIL_PORT'),
      secure: this.configService.get('EMAIL_SECURE'),
      auth: {
        user: this.configService.get<string>('EMAIL_USER'),
        pass: this.configService.get<string>('EMAIL_PASS'),
      },
    });

    // this.transporter = nodemailer.createTransport({
    //   sendmail: true,
    //   newline: 'unix',
    //   path: '/usr/sbin/sendmail',
    // });

    // this.transporter = nodemailer.createTransport({
    //   host: 'smtp.gmail.com',
    //   port: 587,
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('EMAIL_HOST'),
      port: this.configService.get<number>('EMAIL_PORT'),
      secure: this.configService.get('EMAIL_SECURE') === 'true',
      auth: {
        user: this.configService.get<string>('EMAIL_USER'),
        pass: this.configService.get<string>('EMAIL_PASS'),
      },
    });
    //   auth: {
    //     user: this.configService.get<string>('EMAIL_USER'),
    //     pass: this.configService.get<string>('EMAIL_PASS'),
    //   },
    // });
  }

  generateEmailHtmlTemplate(bodyContent: string): string {
    return `
      <html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
      <head>
        <title></title>
        <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>
          * { box-sizing: border-box }
          body { margin: 0; padding: 0 }
          a[x-apple-data-detectors] { color: inherit !important; text-decoration: inherit !important }
          p { line-height: inherit }
          .desktop_hide, .desktop_hide table { mso-hide: all; display: none; max-height: 0; overflow: hidden }
          .image_block img+div { display: none }
          sub, sup { font-size: 75%; line-height: 0 }
          @media (max-width: 725px) {
            .mobile_hide { display: none }
            .row-content { width: 100% !important }
            .stack .column { width: 100%; display: block }
            .mobile_hide { min-height: 0; max-height: 0; max-width: 0; overflow: hidden; font-size: 0 }
            .desktop_hide, .desktop_hide table { display: table !important; max-height: none !important }
          }
        </style>
      </head>
      <body class="body" style="background-color:#fff;margin:0;padding:0;-webkit-text-size-adjust:none;text-size-adjust:none">
        <table class="nl-container" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#fff">
          <tbody>
            <tr>
              <td>
                <table class="row row-1" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                  <tbody>
                    <tr>
                      <td>
                        <table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:705px;margin:0 auto">
                          <tbody>
                            <tr>
                              <td class="column column-1" width="100%" style="text-align:left;padding-bottom:20px;padding-top:30px;">
                                <table class="image_block" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                                  <tbody>
                                    <tr>
                                      <td class="pad" style="width:100%;padding-right:0;padding-left:0">
                                        <div class="alignment" align="center" style="line-height:10px">
                                          <div style="max-width:141px">
                                              <img src="https://d15k2d11r6t6rl.cloudfront.net/pub/r388/l239mmxz/6ws/532/rmj/LOGO_PERURI_BARU.png" style="display:block;height:auto;border:0;width:100%" width="141">
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                </table>
    
                <table class="row row-2" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                  <tbody>
                    <tr>
                      <td>
                        <table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:705px;margin:0 auto">
                          <tbody>
                            <tr>
                              <td class="column column-1" width="100%" style="padding-bottom:5px;padding-top:5px;">
                                <table class="paragraph_block" width="100%" border="0" cellpadding="10" cellspacing="0" role="presentation">
                                  <tbody>
                                    <tr>
                                      <td class="pad" style="background-color:#f6f6f6">
                                        <div style="color:#000;font-family:Arial,Helvetica Neue,Helvetica,sans-serif;font-size:14px;">
                                          <p style="margin:0">${bodyContent}</p> <!-- Body Content -->
                                        </div>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                </table>
    
                <table class="row row-3" align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
                  <tbody>
                    <tr>
                      <td>
                        <table class="row-content stack" align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:705px;margin:0 auto">
                          <tbody>
                            <tr>
                              <td class="column column-1" width="100%" style="text-align:left;padding-bottom:25px;padding-top:25px;">
                                <table class="text_block" width="100%" border="0" cellpadding="10" cellspacing="0" role="presentation">
                                  <tbody>
                                    <tr>
                                      <td class="pad">
                                        <div style="font-family:sans-serif;font-size:12px;color:#555;">
                                          <p style="margin:0"><strong>Warm regards,</strong><br><br><strong>Ops Team</strong></p>
                                          <p style="margin:0"><strong>Governance & Policy Department</strong></p>
                                          <p style="margin:0"><strong>Government Digital Planning & Architecture Division</strong></p>
                                        </div>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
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
