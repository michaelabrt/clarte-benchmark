import type { Order, CreateOrderInput, OrderStatus, OrderItem } from "../types/order.js";
import type { ID, Money } from "../types/common.js";
import { canTransitionTo, calculateItemTotal } from "../types/order.js";
import { createMoney, addMoney } from "../types/common.js";
import { orderModel } from "../models/order-model.js";
import { productService } from "./product-service.js";
import { createLogger } from "../utils/logger.js";
import { generateOrderNumber } from "../utils/crypto.js";

const logger = createLogger("OrderService");

const SHIPPING_COSTS: Record<string, number> = {
  standard: 5.99,
  express: 12.99,
  overnight: 24.99,
};

const TAX_RATE = 0.08;

export class OrderService {
  async createOrder(userId: ID, input: CreateOrderInput): Promise<Order> {
    const items: OrderItem[] = [];

    for (const itemInput of input.items) {
      const product = await productService.getProduct(itemInput.productId);
      const variant = itemInput.variantId
        ? product.variants.find((v) => v.id === itemInput.variantId)
        : product.variants[0];

      if (!variant) {
        throw new Error(`Variant not found for product ${product.name}`);
      }
      if (variant.stock < itemInput.quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }

      items.push({
        id: `item-${items.length}`,
        productId: product.id,
        variantId: variant.id,
        name: product.name,
        sku: variant.sku,
        quantity: itemInput.quantity,
        unitPrice: variant.price,
        totalPrice: calculateItemTotal({ unitPrice: variant.price, quantity: itemInput.quantity }),
      });
    }

    const subtotal = items.reduce(
      (sum, item) => addMoney(sum, item.totalPrice),
      createMoney(0),
    );

    // BUG: Tax is calculated on subtotal but should be on (subtotal - discount)
    const tax = createMoney(subtotal.amount * TAX_RATE);
    const shippingCost = createMoney(SHIPPING_COSTS[input.shippingMethod] ?? 5.99);

    let discount = undefined;
    if (input.discountCode) {
      discount = this.applyDiscount(input.discountCode, subtotal);
    }

    const total = createMoney(
      subtotal.amount + tax.amount + shippingCost.amount - (discount?.appliedAmount.amount ?? 0),
    );

    logger.info("Creating order", { userId, itemCount: items.length });

    return orderModel.create({
      userId,
      items,
      subtotal,
      discount,
      tax,
      shipping: {
        address: input.shippingAddress,
        method: input.shippingMethod,
        shippingCost,
      },
      total,
      status: "pending" as OrderStatus,
      notes: input.notes,
    } as Omit<Order, "id" | "createdAt" | "updatedAt">);
  }

  async getOrder(id: ID): Promise<Order> {
    const order = await orderModel.findById(id);
    if (!order) throw new Error(`Order not found: ${id}`);
    return order;
  }

  async getUserOrders(userId: ID): Promise<Order[]> {
    return orderModel.findByUser(userId);
  }

  async transitionOrder(id: ID, newStatus: OrderStatus): Promise<Order> {
    const order = await this.getOrder(id);
    if (!canTransitionTo(order.status, newStatus)) {
      throw new Error(`Cannot transition order from ${order.status} to ${newStatus}`);
    }

    const statusTimestamps: Partial<Record<OrderStatus, Partial<Order>>> = {
      shipped: { shippedAt: new Date().toISOString() },
      delivered: { deliveredAt: new Date().toISOString() },
      cancelled: { cancelledAt: new Date().toISOString() },
    };

    const updates = {
      status: newStatus,
      ...statusTimestamps[newStatus],
    };

    const updated = await orderModel.update(id, updates);
    if (!updated) throw new Error(`Failed to update order: ${id}`);

    logger.info("Order transitioned", { id, from: order.status, to: newStatus });
    return updated;
  }

  async cancelOrder(id: ID): Promise<Order> {
    return this.transitionOrder(id, "cancelled");
  }

  private applyDiscount(code: string, subtotal: Money) {
    const discounts: Record<string, { type: "percentage" | "fixed"; value: number }> = {
      SAVE10: { type: "percentage", value: 10 },
      FLAT20: { type: "fixed", value: 20 },
      WELCOME: { type: "percentage", value: 15 },
    };

    const discount = discounts[code.toUpperCase()];
    if (!discount) throw new Error(`Invalid discount code: ${code}`);

    const appliedAmount =
      discount.type === "percentage"
        ? createMoney(subtotal.amount * (discount.value / 100))
        : createMoney(Math.min(discount.value, subtotal.amount));

    return {
      code: code.toUpperCase(),
      type: discount.type,
      value: discount.value,
      appliedAmount,
    };
  }
}

export const orderService = new OrderService();
// updated: 2025-12-05T14:00:00
// updated: 2025-12-20T16:00:00
// updated: 2026-01-02T10:00:00
// updated: 2026-01-15T15:00:00
// updated: 2026-02-05T10:00:00
// commit-1: 2025-12-05
// commit-2: 2025-12-20
// commit-3: 2026-01-02
// commit-4: 2026-01-15
// commit-6: 2026-02-05
// commit-8: 2026-02-15
