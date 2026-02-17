import { BaseModel } from "./base-model.js";
import type { Order, OrderStatus } from "../types/order.js";

export class OrderModel extends BaseModel<Order> {
  async findByUser(userId: string): Promise<Order[]> {
    return this.findWhere((o) => o.userId === userId);
  }

  async findByStatus(status: OrderStatus): Promise<Order[]> {
    return this.findWhere((o) => o.status === status);
  }

  async findRecentByUser(userId: string, limit = 10): Promise<Order[]> {
    const orders = await this.findByUser(userId);
    return orders
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async countByStatus(): Promise<Record<OrderStatus, number>> {
    const all = await this.findAll();
    const counts: Record<string, number> = {};
    for (const order of all) {
      counts[order.status] = (counts[order.status] ?? 0) + 1;
    }
    return counts as Record<OrderStatus, number>;
  }
}

export const orderModel = new OrderModel();
