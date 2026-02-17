import type { Payment, ProcessPaymentInput, RefundInput, PaymentStatus } from "../types/payment.js";
import type { ID, Money } from "../types/common.js";
import { canRefund, getPaymentFee } from "../types/payment.js";
import { createMoney } from "../types/common.js";
import { paymentModel } from "../models/payment-model.js";
import { validatePaymentInput } from "../utils/validators.js";
import { maskCardNumber } from "../utils/crypto.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("PaymentService");

export class PaymentService {
  async processPayment(input: ProcessPaymentInput, userId: ID, amount: Money): Promise<Payment> {
    const validation = validatePaymentInput(input);
    if (!validation.valid) {
      throw new Error(`Payment validation failed: ${validation.errors.join(", ")}`);
    }

    const fee = getPaymentFee(amount, input.method);
    logger.info("Processing payment", { orderId: input.orderId, method: input.method, amount: amount.amount });

    const payment = await paymentModel.create({
      orderId: input.orderId,
      userId,
      amount,
      method: input.method,
      status: "processing" as PaymentStatus,
      card: input.card
        ? {
            last4: input.card.number.slice(-4),
            brand: detectCardBrand(input.card.number),
            expiryMonth: input.card.expiryMonth,
            expiryYear: input.card.expiryYear,
          }
        : undefined,
      metadata: {
        fee: fee.amount.toString(),
        maskedCard: input.card ? maskCardNumber(input.card.number) : "",
      },
    } as Omit<Payment, "id" | "createdAt" | "updatedAt">);

    // Simulate async payment processing
    const success = simulatePaymentGateway(input.method, amount);

    if (success) {
      const completed = await paymentModel.update(payment.id, {
        status: "completed" as PaymentStatus,
        transactionId: `txn_${Date.now()}`,
      });
      logger.info("Payment completed", { paymentId: payment.id });
      return completed!;
    } else {
      const failed = await paymentModel.update(payment.id, {
        status: "failed" as PaymentStatus,
        failureReason: "Payment gateway declined",
      });
      logger.warn("Payment failed", { paymentId: payment.id });
      return failed!;
    }
  }

  async refundPayment(input: RefundInput): Promise<Payment> {
    const payment = await paymentModel.findById(input.paymentId);
    if (!payment) throw new Error(`Payment not found: ${input.paymentId}`);
    if (!canRefund(payment)) throw new Error("Payment cannot be refunded");

    const refundAmount = input.amount ?? payment.amount;
    if (refundAmount.amount > payment.amount.amount) {
      throw new Error("Refund amount exceeds payment amount");
    }

    const updated = await paymentModel.update(payment.id, {
      status: "refunded" as PaymentStatus,
      refundedAmount: refundAmount,
    });

    logger.info("Payment refunded", { paymentId: payment.id, amount: refundAmount.amount });
    return updated!;
  }

  async getPayment(id: ID): Promise<Payment> {
    const payment = await paymentModel.findById(id);
    if (!payment) throw new Error(`Payment not found: ${id}`);
    return payment;
  }

  async getOrderPayments(orderId: ID): Promise<Payment[]> {
    return paymentModel.findByOrder(orderId);
  }
}

function detectCardBrand(number: string): "visa" | "mastercard" | "amex" | "discover" {
  const d = number.replace(/\s/g, "");
  if (d.startsWith("4")) return "visa";
  if (d.startsWith("5")) return "mastercard";
  if (d.startsWith("3")) return "amex";
  return "discover";
}

function simulatePaymentGateway(_method: string, amount: Money): boolean {
  // Simulate: fail payments over $10,000
  return amount.amount <= 10_000;
}

export const paymentService = new PaymentService();
// updated: 2025-12-05T14:00:00
// updated: 2026-01-02T10:00:00
// commit-1: 2025-12-05
// commit-3: 2026-01-02
// commit-7: 2026-02-10
// commit-8: 2026-02-15
