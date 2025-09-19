import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Param,
  Post,
  UseGuards
} from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { UsersProjectService } from 'src/projects/users/projectusers.service';
import { logger } from 'src/utils';
import { UserAvailabilityService } from './user-availability.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { Permission } from 'src/utils/permissions';

@Controller('user-availability')
export class UserAvailabilityController {
  constructor(
    private readonly userAvailabilityService: UserAvailabilityService,
    private prisma: PrismaService,
    private readonly usersProjectService: UsersProjectService
  ) { }

  @UseGuards(JwtAuthGuard)
  @Permission('users', 'u')
  @Post('update/bulk')
  @HttpCode(HttpStatus.OK)
  async updateBulkUserAvailability() {
    try {
      const startTime = Date.now();

      logger.info('Manual bulk user availability update triggered via API');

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

      if (users.length === 0) {
        return {
          success: true,
          message: 'No users found for availability update',
          data: {
            totalUsers: 0,
            updated: 0,
            skipped: 0,
            duration: 0
          }
        };
      }

      logger.info(`Found ${users.length} users to process for availability update`);

      let updatedCount = 0;
      let skippedCount = 0;

      // Process users in batches
      const batchSize = 50;
      for (let i = 0; i < users.length; i += batchSize) {
        const batch = users.slice(i, i + batchSize);
        const results = await this.processAvailabilityBatch(batch);
        updatedCount += results.updated;
        skippedCount += results.skipped;

        logger.info(`Processed batch ${Math.ceil((i + 1) / batchSize)} of ${Math.ceil(users.length / batchSize)}`);
      }

      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;

      logger.info(
        `Manual user availability update completed. Updated: ${updatedCount}, Skipped: ${skippedCount}, Duration: ${duration}s`
      );

      return {
        success: true,
        message: 'Bulk user availability update completed successfully',
        data: {
          totalUsers: users.length,
          updated: updatedCount,
          skipped: skippedCount,
          duration: duration
        }
      };

    } catch (error) {
      logger.error({
        message: 'Error during manual bulk user availability update',
        error: error.message,
      });

      throw new InternalServerErrorException({
        success: false,
        message: 'Failed to update user availability',
        error: error.message
      });
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('users', 'u')
  @Post('update/user/:userId')
  @HttpCode(HttpStatus.OK)
  async updateSingleUserAvailability(@Param('userId') userId: string) {
    try {
      const userIdNum = parseInt(userId);

      if (isNaN(userIdNum)) {
        throw new BadRequestException('Invalid user ID provided');
      }

      // Check if user exists and not manual avail
      const user = await this.prisma.user.findFirst({
        where: {
          id: userIdNum,
          isManualAvail: false,
        },
        select: {
          id: true,
          name: true,
          availability: true,
        },
      });

      if (!user) {
        throw new BadRequestException('User not found or has manual availability settings');
      }

      const results = await this.processAvailabilityBatch([user]);

      return {
        success: true,
        message: `User availability update completed for ${user.name}`,
        data: {
          userId: user.id,
          userName: user.name,
          updated: results.updated,
          skipped: results.skipped
        }
      };

    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      logger.error({
        message: `Error updating availability for user ${userId}`,
        error: error.message,
      });

      throw new InternalServerErrorException({
        success: false,
        message: 'Failed to update user availability',
        error: error.message
      });
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('users', 'u')
  @Post('update/recent')
  @HttpCode(HttpStatus.OK)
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

      if (uniqueUsers.length === 0) {
        return {
          success: true,
          message: 'No users with recent project changes found',
          data: {
            totalUsers: 0,
            updated: 0,
            skipped: 0
          }
        };
      }

      logger.info(`Processing ${uniqueUsers.length} users with recent project changes`);
      const results = await this.processAvailabilityBatch(uniqueUsers);

      return {
        success: true,
        message: 'Recent user availability update completed successfully',
        data: {
          totalUsers: uniqueUsers.length,
          updated: results.updated,
          skipped: results.skipped
        }
      };

    } catch (error) {
      logger.error({
        message: 'Error during recent user availability update',
        error: error.message,
      });

      throw new InternalServerErrorException({
        success: false,
        message: 'Failed to update recent user availability',
        error: error.message
      });
    }
  }

  @UseGuards(JwtAuthGuard)
  @Permission('users', 'r')
  @Get('status')
  async getAvailabilityStatus() {
    try {
      const totalUsers = await this.prisma.user.count();
      const autoAvailUsers = await this.prisma.user.count({
        where: { isManualAvail: false }
      });
      const manualAvailUsers = await this.prisma.user.count({
        where: { isManualAvail: true }
      });
      const nullAvailUsers = await this.prisma.user.count({
        where: {
          availability: null,
          isManualAvail: false
        }
      });

      return {
        success: true,
        data: {
          totalUsers,
          autoAvailabilityUsers: autoAvailUsers,
          manualAvailabilityUsers: manualAvailUsers,
          usersWithNullAvailability: nullAvailUsers,
          lastUpdated: new Date().toISOString()
        }
      };

    } catch (error) {
      throw new InternalServerErrorException({
        success: false,
        message: 'Failed to get availability status',
        error: error.message
      });
    }
  }

  private async processAvailabilityBatch(users: Array<{ id: number; name: string; availability: number }>) {
    let updated = 0;
    let skipped = 0;

    const updatePromises = users.map(async (user) => {
      try {
        logger.info(`Processing user: ${user.name} (ID: ${user.id}) - Current availability: ${user.availability}`);

        // GUNAKAN method yang sudah benar dari service
        const newAvailability = await this.usersProjectService.calculateTotalLoadUserPersentase(user.id);

        logger.info(`User ${user.name} (ID: ${user.id}) - Calculated availability: ${newAvailability}`);

        // Handle null values explicitly  
        const currentAvailability = user.availability ?? 0;

        // Debug project count
        const projectCount = await this.prisma.projectUser.count({
          where: { userId: user.id }
        });
        logger.info(`User ${user.name} (ID: ${user.id}) - Project assignments: ${projectCount}`);

        // Only update if availability changed
        if (newAvailability !== currentAvailability) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: { availability: newAvailability },
          });

          logger.info(
            `✅ UPDATED: ${user.name} (ID: ${user.id}) - ${currentAvailability} -> ${newAvailability} (Projects: ${projectCount})`
          );
          updated++;
        } else {
          logger.info(`❌ SKIPPED: ${user.name} (ID: ${user.id}) - No change needed (${currentAvailability})`);
          skipped++;
        }
      } catch (error) {
        logger.error({
          message: `Error updating availability for user ${user.id}`,
          error: error.message,
        });
      }
    });

    await Promise.all(updatePromises);
    return { updated, skipped };
  }

}
