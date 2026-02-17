import type { ID, Timestamps, Money } from "./common.js";

export type PaymentStatus = "pending" | "processing" | "completed" | "failed" | "refunded" | "cancelled";
export type PaymentMethod = "credit_card" | "debit_card" | "paypal" | "bank_transfer" | "crypto";

export interface PaymentCard {
  last4: string;
  brand: "visa" | "mastercard" | "amex" | "discover";
  expiryMonth: number;
  expiryYear: number;
}

export interface Payment extends Timestamps {
  id: ID;
  orderId: ID;
  userId: ID;
  amount: Money;
  method: PaymentMethod;
  status: PaymentStatus;
  card?: PaymentCard;
  transactionId?: string;
  failureReason?: string;
  refundedAmount?: Money;
  metadata: Record<string, string>;
}

export interface ProcessPaymentInput {
  orderId: ID;
  method: PaymentMethod;
  card?: {
    number: string;
    expiryMonth: number;
    expiryYear: number;
    cvv: string;
  };
  returnUrl?: string;
}

export interface RefundInput {
  paymentId: ID;
  amount?: Money;
  reason: string;
}

export function isPaymentComplete(payment: Payment): boolean {
  return payment.status === "completed";
}

export function canRefund(payment: Payment): boolean {
  return payment.status === "completed" && payment.refundedAmount === undefined;
}

export function getPaymentFee(amount: Money, method: PaymentMethod): Money {
  const feeRates: Record<PaymentMethod, number> = {
    credit_card: 0.029,
    debit_card: 0.015,
    paypal: 0.035,
    bank_transfer: 0.005,
    crypto: 0.01,
  };
  const rate = feeRates[method];
  return { amount: Math.round(amount.amount * rate * 100) / 100, currency: amount.currency };
}
// updated: 2026-01-25T11:00:00
