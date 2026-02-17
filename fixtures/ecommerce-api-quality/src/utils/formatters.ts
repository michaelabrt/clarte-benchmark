import type { Money, Currency } from "../types/common.js";
import type { Address } from "../types/user.js";
import type { Order, OrderItem } from "../types/order.js";

export function formatCurrency(amount: number, currency: Currency = "USD"): string {
  const symbols: Record<Currency, string> = { USD: "$", EUR: "€", GBP: "£" };
  const symbol = symbols[currency] ?? currency;
  return `${symbol}${amount.toFixed(2)}`;
}

export function formatMoneyAmount(money: Money): string {
  return formatCurrency(money.amount, money.currency);
}

export function formatAddress(address: Address): string {
  return [
    address.street,
    address.city,
    `${address.state} ${address.postalCode}`,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

export function formatOrderSummary(order: Order): string {
  const lines = [
    `Order #${order.id}`,
    `Status: ${order.status}`,
    `Items: ${order.items.length}`,
    ...order.items.map((item) => formatOrderItem(item)),
    `Subtotal: ${formatMoneyAmount(order.subtotal)}`,
  ];
  if (order.discount) {
    lines.push(`Discount (${order.discount.code}): -${formatMoneyAmount(order.discount.appliedAmount)}`);
  }
  lines.push(`Tax: ${formatMoneyAmount(order.tax)}`);
  lines.push(`Shipping: ${formatMoneyAmount(order.shipping.shippingCost)}`);
  lines.push(`Total: ${formatMoneyAmount(order.total)}`);
  return lines.join("\n");
}

export function formatOrderItem(item: OrderItem): string {
  return `  ${item.name} (${item.sku}) x${item.quantity} @ ${formatMoneyAmount(item.unitPrice)} = ${formatMoneyAmount(item.totalPrice)}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .substring(0, 100);
}

export function truncate(text: string, maxLength: number, suffix = "..."): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - suffix.length) + suffix;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(d);
}
// updated: 2026-01-15T15:00:00
// commit-5: 2026-01-25
