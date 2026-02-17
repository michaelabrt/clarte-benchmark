import { BaseModel } from "./base-model.js";
import type { Payment, PaymentStatus } from "../types/payment.js";

export class PaymentModel extends BaseModel<Payment> {
  async findByOrder(orderId: string): Promise<Payment[]> {
    return this.findWhere((p) => p.orderId === orderId);
  }

  async findByUser(userId: string): Promise<Payment[]> {
    return this.findWhere((p) => p.userId === userId);
  }

  async findByStatus(status: PaymentStatus): Promise<Payment[]> {
    return this.findWhere((p) => p.status === status);
  }

  async findCompletedByOrder(orderId: string): Promise<Payment | null> {
    const payments = await this.findWhere(
      (p) => p.orderId === orderId && p.status === "completed",
    );
    return payments[0] ?? null;
  }
}

export const paymentModel = new PaymentModel();
