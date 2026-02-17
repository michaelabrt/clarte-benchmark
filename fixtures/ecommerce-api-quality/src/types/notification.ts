import type { ID, Timestamps } from "./common.js";

export type NotificationChannel = "email" | "push" | "sms";
export type NotificationStatus = "pending" | "sent" | "failed" | "read";
export type NotificationType =
  | "order_confirmation"
  | "shipping_update"
  | "payment_receipt"
  | "review_request"
  | "price_drop"
  | "back_in_stock"
  | "welcome"
  | "password_reset";

export interface Notification extends Timestamps {
  id: ID;
  userId: ID;
  type: NotificationType;
  channel: NotificationChannel;
  status: NotificationStatus;
  subject: string;
  body: string;
  metadata: Record<string, string>;
  sentAt?: string;
  readAt?: string;
}

export interface SendNotificationInput {
  userId: ID;
  type: NotificationType;
  channel: NotificationChannel;
  subject: string;
  body: string;
  metadata?: Record<string, string>;
}

export interface NotificationTemplate {
  type: NotificationType;
  subject: string;
  bodyTemplate: string;
  defaultChannel: NotificationChannel;
}

export function getNotificationTemplates(): NotificationTemplate[] {
  return [
    { type: "order_confirmation", subject: "Order Confirmed", bodyTemplate: "Your order {{orderId}} has been confirmed.", defaultChannel: "email" },
    { type: "shipping_update", subject: "Shipping Update", bodyTemplate: "Your order {{orderId}} has been shipped. Tracking: {{trackingNumber}}", defaultChannel: "email" },
    { type: "payment_receipt", subject: "Payment Receipt", bodyTemplate: "Payment of {{amount}} received for order {{orderId}}.", defaultChannel: "email" },
    { type: "review_request", subject: "Review Your Purchase", bodyTemplate: "How was your experience with {{productName}}?", defaultChannel: "email" },
    { type: "price_drop", subject: "Price Drop Alert", bodyTemplate: "{{productName}} is now {{newPrice}} (was {{oldPrice}}).", defaultChannel: "push" },
    { type: "back_in_stock", subject: "Back in Stock", bodyTemplate: "{{productName}} is back in stock!", defaultChannel: "push" },
    { type: "welcome", subject: "Welcome!", bodyTemplate: "Welcome to our store, {{name}}!", defaultChannel: "email" },
    { type: "password_reset", subject: "Password Reset", bodyTemplate: "Click here to reset your password: {{resetUrl}}", defaultChannel: "email" },
  ];
}

export function renderTemplate(template: string, variables: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value);
  }
  return result;
}
