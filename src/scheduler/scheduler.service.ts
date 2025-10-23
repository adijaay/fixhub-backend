import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { format as dateFormat } from 'date-fns';
import * as fs from 'fs';
import * as path from 'path';
import { AtsService } from 'src/assets/ats/ats.service';
import { ComputersService } from 'src/assets/computers/computers.service';
import { DomainService } from 'src/assets/domain/domain.service';
import { LicensesService } from 'src/assets/licenses';
import { DataLogsService } from 'src/datalogs/logs.service';
import { PrismaService } from 'src/prisma';
import { ProjectsService } from 'src/projects/projects.service';
import { UsersProjectService } from 'src/projects/users/projectusers.service';
import { WeightService } from 'src/projects/weights/weights.service';
import { EmailService } from 'src/utils';
import { createLogger, format, transports } from 'winston';
import 'winston-daily-rotate-file';

const dir = path.join(process.cwd(), 'logs', 'cron');
fs.mkdirSync(dir, { recursive: true }); // pastikan folder ada

const fileRotate = new transports.DailyRotateFile({
  dirname: dir,
  filename: 'cron-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  zippedArchive: true,
  maxSize: '20m',
  maxFiles: '30d',
});

export const loggerRotate = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  // Produksi (disarankan JSON di file):
  // format: format.combine(format.timestamp(), format.json()),
  format: format.combine(
    format.timestamp({ format: () => dateFormat(new Date(), 'yyyy-MM-dd HH:mm:ss') }),
    format.printf(({ timestamp, level, message }) => `${timestamp} [${level.toUpperCase()}]: ${message}`)
  ),
  transports: [fileRotate],
});

// Observability (opsional)
fileRotate.on('error', (err) => {
  // kirim alert/metric
});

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

type ProjectRow = {
  id: number;
  value: number | null;
  load: number | null;
  account_type: string | null;
  type_output: string | null;
  phase: string | null;
  risk: string | null;
  frequency: string | null;
  start_date: Date | null;
  end_date: Date | null;
  project_status: string | null;
};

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
    private readonly projectUsersService: UsersProjectService,
    private readonly datalogsService: DataLogsService,
    private readonly weightService: WeightService,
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
      loggerRotate.error({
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

      loggerRotate.info({
        message: 'Email reminder processing completed for all entities',
      });
    } catch (error) {
      loggerRotate.error({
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
        loggerRotate.info(`Deleted ${deleted.count} expired tokens.`);
      }
    } catch (error) {
      loggerRotate.error({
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
      loggerRotate.error({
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

  // @Cron('0 0 1 1,4,7,10 *')
  // // @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  // async clearApplicationLog() {
  //   const appLogPath = 'application.log';
  //   const cronLogPath = 'cron.log';
  //   try {
  //     fs.writeFileSync(appLogPath, '');
  //     loggerRotate.info('application.log cleared by scheduler');
  //   } catch (error) {
  //     loggerRotate.error(`Failed to clear application.log: ${error?.message || error}`);
  //   }
  //   try {
  //     fs.writeFileSync(cronLogPath, '');
  //     loggerRotate.info('cron.log cleared by scheduler');
  //   } catch (error) {
  //     loggerRotate.error(`Failed to clear cron.log: ${error?.message || error}`);
  //   }
  // }

  // @Cron('0 2 * * *') // jalan tiap hari jam 02:00 (off-peak)
  @Cron('*/2 * * * *') // Berjalan setiap 2 menit
  // @Cron('0 * * * *') // setiap jam
  private async deleteLogs3MonthsAgo() {
    const now = new Date();
    const threeMonthsAgo = new Date(now);
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    try {
      const { count } = await this.prisma.logs.deleteMany({
        where: { created_at: { lt: threeMonthsAgo } },
      });

      loggerRotate.info({ message: `Old logs purged count: ${count}` });
    } catch (err) {
      loggerRotate.error({ message: `Old logs purge failed: ${(err as Error).message}` });
    }
  }

  // Jalankan setiap hari jam 2 pagi
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async cleanupOldData() {
    loggerRotate.info('Starting rate limit cleanup...');
    // Cleanup old login attempts (older than 30 days)
    const cleanedAttempts = await this.prisma.cleanupOldLoginAttempts(30);

    // Unlock expired users
    const unlockedUsers = await this.prisma.unlockExpiredUsers();

    // console.log(`Cleaned up ${cleanedAttempts} old login attempts and unlocked ${unlockedUsers} users`);
    // loggerRotate.info('Rate limit cleanup completed.');
    loggerRotate.info(`Cleaned up ${cleanedAttempts} old login attempts and unlocked ${unlockedUsers} users`);
  }

  // Update availability user setiap hari jam 3 pagi (setelah cleanup data)
  @Cron('0 3 * * *')
  async updateUserAvailability() {
    loggerRotate.info('Starting bulk user availability update...');

    try {
      const startTime = Date.now();

      // Get all users yang perlu di-update
      const users = await this.prisma.user.findMany({
        where: {
          isManualAvail: false,
        },
        select: {
          id: true,
          name: true,
          availability: true,
        },
      });

      loggerRotate.info(`Found ${users.length} users to process for availability update`);

      let updatedCount = 0;
      let skippedCount = 0;

      // Process users in batches
      const batchSize = 50;
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        const results = await this.processAvailabilityBatch(batch);
        updatedCount += results.updated;
        skippedCount += results.skipped;

        loggerRotate.info(`Processed batch ${Math.ceil((i + 1) / batchSize)} of ${Math.ceil(users.length / batchSize)}`);
      }

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;

      loggerRotate.info(
        `User availability update completed. Updated: ${updatedCount}, Skipped: ${skippedCount}, Duration: ${duration}s`
      );

    } catch (error) {
      loggerRotate.error({
        message: 'Error during bulk user availability update',
        error: error.message,
      });
    }
  }


  private async processAvailabilityBatch(users: Array<{ id: number; name: string; availability: number }>) {
    let updated = 0;
    let skipped = 0;

    const updatePromises = users.map(async (user) => {
      try {
        // GUNAKAN method service yang sudah benar, bukan calculateTotalLoadUser + calculateAvailabilityFromLoad
        const newAvailability = await this.projectUsersService.calculateTotalLoadUserPersentase(user.id);

        // Handle null values explicitly
        const currentAvailability = user.availability ?? 0;

        // Only update if availability changed
        if (newAvailability !== currentAvailability) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: { availability: newAvailability },
          });

          loggerRotate.info(
            `Updated user availability: ${user.name} (ID: ${user.id}) - Availability: ${currentAvailability} -> ${newAvailability}`
          );
          updated++;
        } else {
          skipped++;
        }
      } catch (error) {
        loggerRotate.error({
          message: `Error updating availability for user ${user.id}`,
          error: error.message,
        });
      }
    });

    await Promise.all(updatePromises);
    return { updated, skipped };
  }

  // Optional: Hourly check untuk user dengan perubahan recent
  @Cron('0 * * * *')
  async updateRecentUserAvailability() {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      // Get users dengan project changes dalam 1 jam terakhir
      const recentChanges = await this.prisma.projectUser.findMany({
        where: {
          OR: [
            { createdAt: { gte: oneHourAgo } },
            { updatedAt: { gte: oneHourAgo } },
          ],
          user: { isManualAvail: false },
        },
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              availability: true,
            },
          },
        },
        distinct: ['userId'],
      });

      const uniqueUsers = recentChanges.map(item => item.user);

      if (uniqueUsers.length > 0) {
        loggerRotate.info(`Processing ${uniqueUsers.length} users with recent project changes`);
        await this.processAvailabilityBatch(uniqueUsers);
      }

    } catch (error) {
      loggerRotate.error({
        message: 'Error during hourly user availability update',
        error: error.message,
      });
    }
  }

  // Optional: Hourly check untuk project product status sync
  // @Cron('0 * * * *')
  // async syncProjectProductStatus() {
  //   try {
  //     const startTime = new Date();

  //     // Find projects with status "done" that have product entries with non-done status
  //     const projectsWithInconsistentProducts = await this.prisma.project.findMany({
  //       where: {
  //         project_status: 'done',
  //         ProjectProduct: {
  //           some: {
  //             status: {
  //               not: 'done'
  //             }
  //           }
  //         }
  //       },
  //       select: {
  //         id: true,
  //         project_number: true,
  //         name: true,
  //         ProjectProduct: {
  //           where: {
  //             status: {
  //               not: 'done'
  //             }
  //           },
  //           select: {
  //             id: true,
  //             status: true,
  //             product: {
  //               select: {
  //                 id: true,
  //                 name: true
  //               }
  //             }
  //           }
  //         }
  //       }
  //     });

  //     if (projectsWithInconsistentProducts.length > 0) {
  //       loggerRotate.info(`Found ${projectsWithInconsistentProducts.length} projects with inconsistent product status`);

  //       // Extract all ProjectProduct IDs that need to be updated
  //       const productIdsToUpdate = projectsWithInconsistentProducts.flatMap(
  //         project => project.ProjectProduct.map(pp => pp.id)
  //       );

  //       // Batch update all ProjectProduct entries to "done" status
  //       const updateResult = await this.prisma.projectProduct.updateMany({
  //         where: {
  //           id: {
  //             in: productIdsToUpdate
  //           }
  //         },
  //         data: {
  //           status: 'done',
  //           updated_at: new Date()
  //         }
  //       });

  //       loggerRotate.info({
  //         message: 'Project product status sync completed',
  //         projectsProcessed: projectsWithInconsistentProducts.length,
  //         productEntriesUpdated: updateResult.count,
  //         executionTime: `${Date.now() - startTime.getTime()}ms`,
  //         details: projectsWithInconsistentProducts.map(p => ({
  //           projectId: p.id,
  //           projectNumber: p.project_number,
  //           projectName: p.name,
  //           updatedProducts: p.ProjectProduct.map(pp => ({
  //             productId: pp.product.id,
  //             productName: pp.product.name,
  //             oldStatus: pp.status
  //           }))
  //         }))
  //       });

  //     } else {
  //       loggerRotate.info('No projects with inconsistent product status found');
  //     }

  //   } catch (error) {
  //     loggerRotate.error({
  //       message: 'Error during project product status sync',
  //       error: error.message,
  //       stack: error.stack
  //     });
  //   }
  // }

  // Alternative: Daily comprehensive check (runs at 2 AM)
  @Cron('0 2 * * *')
  async dailyProjectProductStatusSync() {
    try {
      const startTime = new Date();

      // More comprehensive check - get all projects with "done" status
      const doneProjects = await this.prisma.project.findMany({
        where: {
          project_status: 'done'
        },
        select: {
          id: true,
          project_number: true,
          name: true,
          _count: {
            select: {
              ProjectProduct: {
                where: {
                  status: {
                    not: 'done'
                  }
                }
              }
            }
          }
        }
      });

      const projectsNeedingUpdate = doneProjects.filter(p => p._count.ProjectProduct > 0);

      if (projectsNeedingUpdate.length > 0) {
        // Update all project products for these projects
        const updateResult = await this.prisma.projectProduct.updateMany({
          where: {
            projectId: {
              in: projectsNeedingUpdate.map(p => p.id)
            },
            status: {
              not: 'done'
            }
          },
          data: {
            status: 'done',
            updated_at: new Date()
          }
        });

        loggerRotate.info({
          message: 'Daily project product status sync completed',
          projectsAffected: projectsNeedingUpdate.length,
          totalDoneProjects: doneProjects.length,
          productEntriesUpdated: updateResult.count,
          executionTime: `${Date.now() - startTime.getTime()}ms`
        });

      } else {
        loggerRotate.info({
          message: 'Daily sync: All project products are already in sync',
          totalDoneProjects: doneProjects.length
        });
      }

    } catch (error) {
      loggerRotate.error({
        message: 'Error during daily project product status sync',
        error: error.message,
        stack: error.stack
      });
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async recomputeProjectLoads() {
    loggerRotate.info('Recompute Project.load started');
    const BATCH = 200;
    let cursor: number | null = null;
    let processed = 0;
    let skipped = 0;
    let updated = 0;

    for (; ;) {
      const projects: ProjectRow[] = await this.prisma.project.findMany({
        where: { project_status: { in: ['on_going', 'suspend'] } },
        select: {
          id: true,
          value: true,
          load: true,
          account_type: true,
          type_output: true,
          phase: true,
          risk: true,
          frequency: true,
          start_date: true,
          end_date: true,
          project_status: true,
        },
        orderBy: { id: 'asc' },
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        take: BATCH,
      });
      if (projects.length === 0) break;
      cursor = projects[projects.length - 1].id;

      const tx = [];
      for (const p of projects) {
        const totalPerProject = await this.computeTotalPerProject(p); // domain logic
        const newLoad = Number(totalPerProject.toFixed(2));
        // Skip update jika tidak ada perubahan
        if (p.load === newLoad) {
          skipped += 1;
          continue;
        }
        tx.push(
          this.prisma.project.update({
            where: { id: p.id },
            data: { load: newLoad },
            // optional: select minimal field untuk mengurangi payload
            select: { id: true },
          }),
        );
      }

      if (tx.length > 0) {
        await this.prisma.$transaction(tx);
        updated += tx.length;
      }

      processed += projects.length;
      loggerRotate.info(`Processed ${processed}, updated ${updated}, skipped ${skipped}`);
    }

    loggerRotate.info('Recompute Project.load finished');
  }


  private async computeTotalPerProject(p: ProjectRow): Promise<number> {
    const account_type = p.account_type ?? 'Enterprise';
    const type_output = p.type_output ?? 'COTS';
    const phase = p.phase ?? 'PoC';
    const risk = p.risk ?? 'LOW';
    const frequency = p.frequency ?? 'lte10';

    const months = this.diffMonthsSafe(p.start_date, p.end_date);
    const valuePerMonth = p.value ? p.value / Math.max(1, months) : 0;

    const accountWeight = await this.weightService.getWeight('account_type', account_type, 0);
    const typeOutputWeight = await this.weightService.getWeight('type_output', type_output, 0);
    const phaseWeight = await this.weightService.getWeight('phase', phase, 0);
    const valueWeight = await this.weightService.getValueWeight(valuePerMonth);
    const riskWeight = await this.weightService.getWeight('risk', risk, 0);
    const frequencyWeight = await this.weightService.getWeight('frequency', frequency, 0);

    const total = accountWeight + typeOutputWeight + phaseWeight + valueWeight + riskWeight + frequencyWeight;
    const divider = await this.weightService.getWeight('settings', 'divider', 12); // default 12 jika belum ada
    const totalPerProject = total / (divider || 1);

    return totalPerProject;
  }

  private diffMonthsSafe(start?: Date | null, end?: Date | null): number {
    if (!start || !end) return 1;
    let months =
      (end.getFullYear() - start.getFullYear()) * 12 +
      (end.getMonth() - start.getMonth());
    if (end.getDate() >= start.getDate()) months += 1;
    return Math.max(1, months);
  }
}