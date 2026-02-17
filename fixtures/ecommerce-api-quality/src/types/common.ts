export type ID = string;
export type ISODateString = string;
export type Currency = "USD" | "EUR" | "GBP";

export interface Timestamps {
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface SortParams {
  sortBy: string;
  sortOrder: "asc" | "desc";
}

export interface FilterParams {
  [key: string]: string | number | boolean | undefined;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string>;
}

export type EventType =
  | "order.created"
  | "order.paid"
  | "order.shipped"
  | "order.delivered"
  | "order.cancelled"
  | "payment.completed"
  | "payment.failed"
  | "user.registered"
  | "review.created";

export interface DomainEvent {
  type: EventType;
  payload: Record<string, unknown>;
  timestamp: ISODateString;
  correlationId: string;
}

export interface Money {
  amount: number;
  currency: Currency;
}

export function createMoney(amount: number, currency: Currency = "USD"): Money {
  return { amount: Math.round(amount * 100) / 100, currency };
}

export function addMoney(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new Error(`Currency mismatch: ${a.currency} vs ${b.currency}`);
  }
  return createMoney(a.amount + b.amount, a.currency);
}

export function multiplyMoney(money: Money, factor: number): Money {
  return createMoney(money.amount * factor, money.currency);
}

export function formatMoney(money: Money): string {
  const symbols: Record<Currency, string> = { USD: "$", EUR: "€", GBP: "£" };
  return `${symbols[money.currency]}${money.amount.toFixed(2)}`;
}
// updated: 2026-01-25T11:00:00
// commit-5: 2026-01-25
