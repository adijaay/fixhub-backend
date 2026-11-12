import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private gateway: NotificationsGateway,
  ) {}

  /**
   * Create in-app notification and emit via WebSocket
   */
  async createInAppNotification(
    userId: number,
    changeRequestId: string,
    type: string,
    title: string,
    body?: string,
  ) {
    const notification = await this.prisma.cRMSv2_Notification.create({
      data: {
        changeRequestId,
        userId,
        type,
        title,
        body,
        channel: 'in-app',
        sentAt: new Date(),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // Emit real-time notification via WebSocket
    this.gateway.sendToUser(userId, notification);

    return notification;
  }

  /**
   * Broadcast event to all clients watching a request room
   */
  sendToRequestRoom(requestId: string, event: string, data: any) {
    this.gateway.server.to(`request_${requestId}`).emit(event, data);
  }

  /**
   * Send email notification using existing EmailService
   */
  async sendEmailNotification(
    toEmail: string,
    subject: string,
    htmlBody: string,
  ) {
    await this.emailService.sendMail(toEmail, subject, htmlBody);
  }

  /**
   * Orchestrate notification for workflow events
   * Checks user preferences before sending email
   */
  async notifyWorkflowEvent(event: {
    type: string;
    changeRequestId: string;
    actorId: number;
    recipientIds: number[];
    title: string;
    body?: string;
    sendEmail?: boolean; // deprecated, kept for backward compatibility
  }) {
    const { type, changeRequestId, actorId, recipientIds, title, body } = event;

    // Filter out actor from recipients (don't notify yourself)
    const filteredRecipients = recipientIds.filter(id => id !== actorId);

    if (filteredRecipients.length === 0) {
      return;
    }

    // Get change request details
    const changeRequest = await this.prisma.cRMSv2_ChangeRequest.findUnique({
      where: { id: changeRequestId },
      select: {
        id: true,
        title: true,
        createdById: true,
      },
    });

    if (!changeRequest) {
      throw new NotFoundException('Change request not found');
    }

    // Create in-app notifications for all recipients
    const notifications = await Promise.all(
      filteredRecipients.map(userId =>
        this.createInAppNotification(userId, changeRequestId, type, title, body),
      ),
    );

    // Check user preferences and send email only to those who opted in
    const recipientsWithEmail = await this.prisma.user.findMany({
      where: { id: { in: filteredRecipients } },
      select: { id: true, email: true, name: true },
    });

    // Get preferences for this notification type
    const preferences = await this.prisma.userNotificationPreference.findMany({
      where: {
        userId: { in: filteredRecipients },
        notificationType: type,
      },
    });

    // Create a map for quick lookup
    const prefMap = new Map(preferences.map(p => [p.userId, p]));

    // Filter recipients who want email for this notification type
    const emailRecipients = recipientsWithEmail.filter(r => {
      const pref = prefMap.get(r.id);
      // Default: email disabled unless user explicitly enabled it
      return pref?.channelEmail === true;
    });

    // Send email only to opted-in recipients
    if (emailRecipients.length > 0) {
      const emailHtml = this.buildEmailTemplate(title, body, changeRequest.id);

      await Promise.all(
        emailRecipients.map(recipient =>
          this.sendEmailNotification(recipient.email, title, emailHtml).catch(err =>
            console.error(`Failed to send email to ${recipient.email}:`, err),
          ),
        ),
      );
    }

    return notifications;
  }

  /**
   * Get user's notifications
   */
  async getUserNotifications(userId: number, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      this.prisma.cRMSv2_Notification.findMany({
        where: { userId },
        orderBy: { sentAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      this.prisma.cRMSv2_Notification.count({ where: { userId } }),
    ]);

    return {
      data: notifications,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(userId: number) {
    return this.prisma.cRMSv2_Notification.count({
      where: {
        userId,
        isRead: false,
      },
    });
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: number, userId: number) {
    const notification = await this.prisma.cRMSv2_Notification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return this.prisma.cRMSv2_Notification.update({
      where: { id: notificationId },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  /**
   * Mark all notifications as read for user
   */
  async markAllAsRead(userId: number) {
    return this.prisma.cRMSv2_Notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });
  }

  /**
   * Build HTML email template
   */
  private buildEmailTemplate(title: string, body: string | undefined, crId: string) {
    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const safeTitle = escapeHtml(title);
    const safeBody = body ? escapeHtml(body) : '';
    const safeCrId = escapeHtml(crId);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">CRMS Notification</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9;">
          <h2 style="color: #333;">${safeTitle}</h2>
          ${safeBody ? `<p style="color: #666; line-height: 1.6;">${safeBody}</p>` : ''}
          <div style="margin: 30px 0;">
            <a href="${frontendUrl}/requests/${safeCrId}"
               style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
              View Change Request
            </a>
          </div>
        </div>
        <div style="padding: 20px; text-align: center; color: #999; font-size: 12px;">
          <p>This is an automated notification from CRMS</p>
        </div>
      </div>
    `;
  }

  /**
   * Get user's notification preferences
   */
  async getNotificationPreferences(userId: number) {
    const preferences = await this.prisma.userNotificationPreference.findMany({
      where: { userId },
      orderBy: { notificationType: 'asc' },
    });

    // Return all notification types with defaults for missing ones
    const allTypes = ['CREATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'STATUS_CHANGE', 'COMMENT'];
    const prefMap = new Map(preferences.map(p => [p.notificationType, p]));

    return allTypes.map(type => ({
      notificationType: type,
      channelInApp: prefMap.get(type)?.channelInApp ?? true,
      channelEmail: prefMap.get(type)?.channelEmail ?? false,
    }));
  }

  /**
   * Update notification preference for a specific type
   */
  async updateNotificationPreference(
    userId: number,
    notificationType: string,
    channelInApp: boolean,
    channelEmail: boolean,
  ) {
    return this.prisma.userNotificationPreference.upsert({
      where: {
        userId_notificationType: {
          userId,
          notificationType,
        },
      },
      update: {
        channelInApp,
        channelEmail,
      },
      create: {
        userId,
        notificationType,
        channelInApp,
        channelEmail,
      },
    });
  }
}
