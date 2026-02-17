import { BaseModel } from "./base-model.js";
import type { Notification, NotificationStatus, NotificationType } from "../types/notification.js";

export class NotificationModel extends BaseModel<Notification> {
  async findByUser(userId: string): Promise<Notification[]> {
    return this.findWhere((n) => n.userId === userId);
  }

  async findUnread(userId: string): Promise<Notification[]> {
    return this.findWhere((n) => n.userId === userId && n.status !== "read");
  }

  async findByType(type: NotificationType): Promise<Notification[]> {
    return this.findWhere((n) => n.type === type);
  }

  async markAsRead(id: string): Promise<Notification | null> {
    return this.update(id, { status: "read" as NotificationStatus, readAt: new Date().toISOString() });
  }

  async countUnread(userId: string): Promise<number> {
    const unread = await this.findUnread(userId);
    return unread.length;
  }
}

export const notificationModel = new NotificationModel();
