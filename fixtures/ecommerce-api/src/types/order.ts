import type { ID, Timestamps, Money } from "./common.js";
import type { Address } from "./user.js";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface OrderItem {
  id: ID;
  productId: ID;
  variantId?: ID;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: Money;
  totalPrice: Money;
}

export interface ShippingInfo {
  address: Address;
  method: "standard" | "express" | "overnight";
  trackingNumber?: string;
  estimatedDelivery?: string;
  shippingCost: Money;
}

export interface OrderDiscount {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  appliedAmount: Money;
}

export interface Order extends Timestamps {
  id: ID;
  userId: ID;
  items: OrderItem[];
  subtotal: Money;
  discount?: OrderDiscount;
  tax: Money;
  shipping: ShippingInfo;
  total: Money;
  status: OrderStatus;
  notes?: string;
  paidAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
}

export interface CreateOrderInput {
  items: Array<{
    productId: ID;
    variantId?: ID;
    quantity: number;
  }>;
  shippingAddress: Address;
  shippingMethod: "standard" | "express" | "overnight";
  discountCode?: string;
  notes?: string;
}

export const VALID_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function canTransitionTo(currentStatus: OrderStatus, newStatus: OrderStatus): boolean {
  return VALID_STATUS_TRANSITIONS[currentStatus].includes(newStatus);
}

export function calculateItemTotal(item: Pick<OrderItem, "unitPrice" | "quantity">): Money {
  return {
    amount: Math.round(item.unitPrice.amount * item.quantity * 100) / 100,
    currency: item.unitPrice.currency,
  };
}
// updated: 2026-01-25T11:00:00
