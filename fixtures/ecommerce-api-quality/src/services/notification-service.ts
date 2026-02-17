import type { Notification, SendNotificationInput, NotificationType } from "../types/notification.js";
import type { ID } from "../types/common.js";
import { getNotificationTemplates, renderTemplate } from "../types/notification.js";
import { notificationModel } from "../models/notification-model.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("NotificationService");

export class NotificationService {
  async sendNotification(input: SendNotificationInput): Promise<Notification> {
    logger.info("Sending notification", { userId: input.userId, type: input.type });

    const notification = await notificationModel.create({
      userId: input.userId,
      type: input.type,
      channel: input.channel,
      status: "pending",
      subject: input.subject,
      body: input.body,
      metadata: input.metadata ?? {},
    } as Omit<Notification, "id" | "createdAt" | "updatedAt">);

    // Simulate sending
    const sent = await notificationModel.update(notification.id, {
      status: "sent",
      sentAt: new Date().toISOString(),
    });

    return sent!;
  }

  async sendFromTemplate(
    userId: ID,
    type: NotificationType,
    variables: Record<string, string>,
  ): Promise<Notification> {
    const templates = getNotificationTemplates();
    const template = templates.find((t) => t.type === type);
    if (!template) throw new Error(`No template found for type: ${type}`);

    const body = renderTemplate(template.bodyTemplate, variables);

    return this.sendNotification({
      userId,
      type,
      channel: template.defaultChannel,
      subject: template.subject,
      body,
      metadata: variables,
    });
  }

  async getUserNotifications(userId: ID): Promise<Notification[]> {
    return notificationModel.findByUser(userId);
  }

  async markAsRead(notificationId: ID): Promise<Notification> {
    const notification = await notificationModel.markAsRead(notificationId);
    if (!notification) throw new Error(`Notification not found: ${notificationId}`);
    return notification;
  }

  async getUnreadCount(userId: ID): Promise<number> {
    return notificationModel.countUnread(userId);
  }
}

export const notificationService = new NotificationService();
// updated: 2026-01-02T10:00:00
// commit-3: 2026-01-02
// commit-7: 2026-02-10
