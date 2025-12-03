import type {
  Notification,
  NotificationType,
  NotificationChannel,
  WebhookPayload,
  User,
  Task,
  Project,
} from "../types.js";
import { getConfig } from "../config.js";

/**
 * In-memory notification storage.
 */
const notifications: Map<string, Notification> = new Map();

let notificationIdCounter = 0;

function generateNotificationId(): string {
  notificationIdCounter++;
  return `notif-${notificationIdCounter.toString().padStart(6, "0")}`;
}

/**
 * Clear all notifications (useful in tests).
 */
export function clearNotifications(): void {
  notifications.clear();
  notificationIdCounter = 0;
}

/**
 * Get all notifications for a user.
 */
export function getNotificationsForUser(userId: string): Notification[] {
  return Array.from(notifications.values())
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime());
}

/**
 * Get unread notifications for a user.
 */
export function getUnreadNotifications(userId: string): Notification[] {
  return getNotificationsForUser(userId).filter((n) => n.readAt === null);
}

/**
 * Mark a notification as read.
 */
export function markAsRead(notificationId: string): boolean {
  const notification = notifications.get(notificationId);
  if (!notification) return false;

  notifications.set(notificationId, {
    ...notification,
    readAt: new Date(),
  });
  return true;
}

/**
 * Mark all notifications for a user as read.
 */
export function markAllAsRead(userId: string): number {
  let count = 0;
  for (const [id, notification] of notifications.entries()) {
    if (notification.userId === userId && notification.readAt === null) {
      notifications.set(id, { ...notification, readAt: new Date() });
      count++;
    }
  }
  return count;
}

/**
 * Send a task assignment notification.
 */
export async function notifyTaskAssigned(
  assignee: User,
  task: Task,
  assigner: User,
): Promise<Notification> {
  const notification = createNotification({
    userId: assignee.id,
    type: "task-assigned",
    channel: "email",
    title: `New task assigned: ${task.title}`,
    body: `${assigner.name} assigned you the task "${task.title}" with ${task.priority} priority.`,
    metadata: {
      taskId: task.id,
      assignerId: assigner.id,
      priority: task.priority,
    },
  });

  // Attempt to send via configured channels
  await sendViaEmail(assignee.email, notification);
  await sendViaWebhook("task-assigned", {
    taskId: task.id,
    assigneeId: assignee.id,
    assignerId: assigner.id,
  });

  return notification;
}

/**
 * Send a task update notification.
 */
export async function notifyTaskUpdated(
  watchers: User[],
  task: Task,
  updater: User,
  changes: string[],
): Promise<Notification[]> {
  const sent: Notification[] = [];

  for (const watcher of watchers) {
    // Don't notify the person who made the change
    if (watcher.id === updater.id) continue;

    const notification = createNotification({
      userId: watcher.id,
      type: "task-updated",
      channel: "email",
      title: `Task updated: ${task.title}`,
      body: `${updater.name} updated "${task.title}": ${changes.join(", ")}.`,
      metadata: {
        taskId: task.id,
        updaterId: updater.id,
        changes,
      },
    });

    await sendViaEmail(watcher.email, notification);
    sent.push(notification);
  }

  await sendViaWebhook("task-updated", {
    taskId: task.id,
    updaterId: updater.id,
    changes,
  });

  return sent;
}

/**
 * Send a project invitation notification.
 */
export async function notifyProjectInvite(
  invitee: User,
  project: Project,
  inviter: User,
): Promise<Notification> {
  const notification = createNotification({
    userId: invitee.id,
    type: "project-invite",
    channel: "email",
    title: `Invited to project: ${project.name}`,
    body: `${inviter.name} invited you to join the project "${project.name}".`,
    metadata: {
      projectId: project.id,
      inviterId: inviter.id,
    },
  });

  await sendViaEmail(invitee.email, notification);
  await sendViaWebhook("project-invite", {
    projectId: project.id,
    inviteeId: invitee.id,
    inviterId: inviter.id,
  });

  return notification;
}

/**
 * Send a mention notification.
 */
export async function notifyMention(
  mentionedUser: User,
  mentioner: User,
  context: string,
  contextId: string,
): Promise<Notification> {
  const notification = createNotification({
    userId: mentionedUser.id,
    type: "mention",
    channel: "email",
    title: `${mentioner.name} mentioned you`,
    body: `${mentioner.name} mentioned you in ${context}.`,
    metadata: {
      mentionerId: mentioner.id,
      context,
      contextId,
    },
  });

  await sendViaEmail(mentionedUser.email, notification);
  return notification;
}

/**
 * Get notification count summary for a user.
 */
export function getNotificationSummary(userId: string): {
  total: number;
  unread: number;
  byType: Record<NotificationType, number>;
} {
  const userNotifications = getNotificationsForUser(userId);
  const unread = userNotifications.filter((n) => n.readAt === null).length;

  const byType: Record<NotificationType, number> = {
    "task-assigned": 0,
    "task-updated": 0,
    "project-invite": 0,
    mention: 0,
  };

  for (const n of userNotifications) {
    byType[n.type]++;
  }

  return { total: userNotifications.length, unread, byType };
}

// --- Internal helpers ---

interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  channel: NotificationChannel;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
}

function createNotification(params: CreateNotificationParams): Notification {
  const notification: Notification = {
    id: generateNotificationId(),
    userId: params.userId,
    type: params.type,
    channel: params.channel,
    title: params.title,
    body: params.body,
    metadata: params.metadata,
    sentAt: new Date(),
    readAt: null,
  };

  notifications.set(notification.id, notification);
  return notification;
}

/**
 * Stub: send an email notification.
 * In a real implementation, this would connect to an SMTP server.
 */
async function sendViaEmail(
  _email: string,
  _notification: Notification,
): Promise<boolean> {
  const config = getConfig();
  if (!config.smtpHost) {
    // SMTP not configured, skip
    return false;
  }

  // Stub: would connect to SMTP server here
  return true;
}

/**
 * Stub: send a webhook notification.
 * In a real implementation, this would POST to the configured URL.
 */
async function sendViaWebhook(
  event: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  const config = getConfig();
  if (!config.webhookUrl) {
    return false;
  }

  const _payload: WebhookPayload = {
    event,
    timestamp: new Date().toISOString(),
    data,
  };

  // Stub: would HTTP POST to webhookUrl here
  return true;
}
