import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EmailService } from 'src/utils';
import { createLogger, transports, format } from 'winston';
import { format as dateFormat } from 'date-fns';
import { LicensesService } from 'src/assets/licenses';
import { PrismaService } from 'src/prisma';
import { DomainService } from 'src/assets/domain/domain.service';
import { AtsService } from 'src/assets/ats/ats.service';
import { ComputersService } from 'src/assets/computers/computers.service';
import { ProjectsService } from 'src/projects/projects.service';
import * as fs from 'fs';
import { DataLogsService } from 'src/datalogs/logs.service';

const logger = createLogger({
  // format: format.combine(format.timestamp(), format.json()),
  format: format.combine(
    format.timestamp({
      format: () => dateFormat(new Date(), 'yyyy-MM-dd HH:mm:ss'),
    }),
    format.printf(({ timestamp, level, message }) => {
      return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    }),
  ),
  transports: [
    // new transports.Console(),
    new transports.File({ filename: 'cron.log' }),
  ],
});

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);
  constructor(
    private readonly emailService: EmailService,
    private readonly licenseService: LicensesService,
    private readonly domainService: DomainService,
    private readonly atsService: AtsService,
    private readonly computerService: ComputersService,
    private readonly projectService: ProjectsService,
    private prisma: PrismaService,
    private readonly datalogsService: DataLogsService
  ) { }

  // @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  @Cron('0 * * * *') // Cron job akan dijalankan setiap sejam
  async emailResend() {
    // const now = new Date();
    // logger.info({
    //   message: 'Cron job email resend executed',
    //   timestamp: now.toISOString(),
    // });

    try {
      await this.emailService.resendEmails();
      // logger.info({ message: 'Email processing completed successfully' });
    } catch (error) {
      logger.error({
        message: 'Unexpected error during cron job resend email execution',
        error: error.message,
      });
    }
  }

  @Cron('0 0 * * *') // Setiap hari pukul 00:00
  // @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  async reminderExpiringItems() {
    // const now = new Date();
    // logger.info({
    //   message: 'Cron job email reminder executed',
    //   timestamp: now.toISOString(),
    // });

    try {
      // LICENSE
      const licenseExpiring = await this.licenseService.getExpiringLicenses();
      await this.sendRemindersForExpiringItems(
        licenseExpiring.in7Days,
        'License',
        7,
      );
      await this.sendRemindersForExpiringItems(
        licenseExpiring.in14Days,
        'License',
        14,
      );
      await this.sendRemindersForExpiringItems(
        licenseExpiring.in30Days,
        'License',
        30,
      );

      // DOMAINS
      const domainExpiring = await this.domainService.getExpiringDomains();
      await this.sendRemindersForExpiringItems(
        domainExpiring.in7Days,
        'Domain',
        7,
      );
      await this.sendRemindersForExpiringItems(
        domainExpiring.in14Days,
        'Domain',
        14,
      );
      await this.sendRemindersForExpiringItems(
        domainExpiring.in30Days,
        'Domain',
        30,
      );

      // ATS
      const atsExpiring = await this.atsService.getExpiringATS();
      await this.sendRemindersForExpiringItems(atsExpiring.in7Days, 'ATS', 7);
      await this.sendRemindersForExpiringItems(atsExpiring.in14Days, 'ATS', 14);
      await this.sendRemindersForExpiringItems(atsExpiring.in30Days, 'ATS', 30);

      // COMPUTERS
      const computersExpiring =
        await this.computerService.getExpiringComputers();
      await this.sendRemindersForExpiringItems(
        computersExpiring.in7Days,
        'Computer',
        7,
      );
      await this.sendRemindersForExpiringItems(
        computersExpiring.in14Days,
        'Computer',
        14,
      );
      await this.sendRemindersForExpiringItems(
        computersExpiring.in30Days,
        'Computer',
        30,
      );

      // logger.info({
      //   message: 'Email reminder processing completed for all entities',
      // });
    } catch (error) {
      logger.error({
        message: 'Error during cron job email reminder execution',
        error: error.message,
      });
    }
  }

  private async sendRemindersForExpiringItems(
    items: any[],
    entityName: string,
    daysLeft: number,
  ) {
    for (const item of items) {
      const subject = `${entityName} expiring in ${daysLeft} days`;
      const body = `The ${entityName} with ID ${item.id} named "${item.name ? item.name : item.domain_name}" will expire in ${daysLeft} days. <br><br>Please take the necessary steps to renew or manage this ${entityName} to avoid interruptions.`;

      await this.emailService.sendReminderEmail(subject, body);
    }
  }

  @Cron('*/30 * * * *')
  async jwtTokenCheck() {
    // const now = new Date();
    // logger.info({
    //   message: 'Cron job jwt token executed',
    //   timestamp: now.toISOString(),
    // });

    try {
      const deleted = await this.prisma.jWTToken.deleteMany({
        where: {
          validUntil: { lt: new Date() },
        },
      });

      if (deleted.count > 0) {
        logger.info(`Deleted ${deleted.count} expired tokens.`);
      }
    } catch (error) {
      logger.error({
        message:
          'Unexpected error during cron job email reminder asset execution',
        error: error.message,
      });
    }
  }

  @Cron('*/30 * * * *')
  async statusExpiredAssets() {
    // const now = new Date();
    // logger.info({
    //   message: 'Cron job status expired assets executed',
    //   timestamp: now.toISOString(),
    // });

    try {
      await this.atsService.updateStatusExpired();
      await this.licenseService.updateStatusExpired();
      await this.computerService.updateStatusExpired();
      // await this.projectService.updateStatusExpired();
      await this.domainService.updateDomainExpired();
      await this.domainService.updateSSLDomainExpired();

      // logger.info({
      //   message:
      //     'Status expired status assets processing completed successfully',
      // });
    } catch (error) {
      logger.error({
        message:
          'Unexpected error during cron job status expired assets execution',
        error: error.message,
      });
    }
  }

  @Cron('0 0 * * *')
  // @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  async reminderAssetATSRAB() {
    await this.AssetATSRAB(7);
    await this.AssetATSRAB(14);
    await this.AssetATSRAB(30);
  }

  private async AssetATSRAB(days: number) {
    const expiringItems =
      await this.atsService.getRAbContentExpiringInDays(days);
    for (const item of expiringItems) {
      const subject = `ATS "${item.ats.name}" expiring in ${days} days`;
      const body = `The RAB associated with ATS "${item.ats.name}" is nearing expiration (in ${days} days). Please ensure all necessary measures are taken.`;

      await this.emailService.sendReminderEmail(subject, body);
    }
  }

  @Cron('0 0 1 1,4,7,10 *')
  // @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  async clearApplicationLog() {
    const appLogPath = 'application.log';
    const cronLogPath = 'cron.log';
    try {
      fs.writeFileSync(appLogPath, '');
      logger.info('application.log cleared by scheduler');
    } catch (error) {
      logger.error(`Failed to clear application.log: ${error?.message || error}`);
    }
    try {
      fs.writeFileSync(cronLogPath, '');
      logger.info('cron.log cleared by scheduler');
    } catch (error) {
      logger.error(`Failed to clear cron.log: ${error?.message || error}`);
    }
  }

  @Cron('0 2 * * *') // jalan tiap hari jam 02:00 (off-peak)
  // @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  // @Cron('0 * * * *') // setiap jam
  private async deleteLogs3MonthsAgo() {
    const now = new Date();
    const threeMonthsAgo = new Date(now);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    try {
      const { count } = await this.prisma.logs.deleteMany({
        where: { created_at: { lt: threeMonthsAgo } },
      });

      logger.info({ message: `Old logs purged count: ${count}` });
    } catch (err) {
      logger.error({ message: `Old logs purge failed: ${(err as Error).message}` });
    }
  }
}