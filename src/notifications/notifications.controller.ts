import { Controller, Get, Patch, Put, Param, Query, Body, UseGuards, Request, ParseIntPipe } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async getUserNotifications(
    @Request() req,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const userId = req.user.user_id;
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 20;

    return this.notificationsService.getUserNotifications(userId, pageNum, limitNum);
  }

  @Get('unread-count')
  async getUnreadCount(@Request() req) {
    const userId = req.user.user_id;
    const count = await this.notificationsService.getUnreadCount(userId);

    return { count };
  }

  @Patch(':id/read')
  async markAsRead(@Param('id', ParseIntPipe) id: number, @Request() req) {
    const userId = req.user.user_id;
    return this.notificationsService.markAsRead(id, userId);
  }

  @Patch('read-all')
  async markAllAsRead(@Request() req) {
    const userId = req.user.user_id;
    return this.notificationsService.markAllAsRead(userId);
  }

  @Get('preferences')
  async getNotificationPreferences(@Request() req) {
    const userId = req.user.user_id;
    return this.notificationsService.getNotificationPreferences(userId);
  }

  @Put('preferences')
  async updateNotificationPreference(
    @Request() req,
    @Body() body: {
      notificationType: string;
      channelInApp: boolean;
      channelEmail: boolean;
    },
  ) {
    const userId = req.user.user_id;
    const { notificationType, channelInApp, channelEmail } = body;

    return this.notificationsService.updateNotificationPreference(
      userId,
      notificationType,
      channelInApp,
      channelEmail,
    );
  }
}
