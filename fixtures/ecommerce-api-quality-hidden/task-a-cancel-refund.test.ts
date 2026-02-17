/**
 * Hidden tests for Task A: "Add payment refund on order cancellation"
 *
 * These test cross-service behavioral correctness that a naive implementation
 * might miss. The agent is asked to refund payments on cancellation, but these
 * tests verify the full workflow including edge cases.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { OrderService } from "../services/order-service.js";
import { PaymentService } from "../services/payment-service.js";
import { AnalyticsService } from "../services/analytics-service.js";
import { productModel } from "../models/product-model.js";
import { orderModel } from "../models/order-model.js";
import { paymentModel } from "../models/payment-model.js";
import type { Product } from "../types/product.js";

describe("Cancel-Refund: Hidden behavioral tests", () => {
  const orderService = new OrderService();
  const paymentService = new PaymentService();
  const analyticsService = new AnalyticsService();
  let testProduct: Product;

  const shippingAddress = {
    street: "123 Main St",
    city: "Springfield",
    state: "IL",
    postalCode: "62701",
    country: "US",
  };

  beforeEach(async () => {
    productModel.clear();
    orderModel.clear();
    paymentModel.clear();

    testProduct = await productModel.create({
      name: "Premium Widget",
      slug: "premium-widget",
      description: "A premium test widget",
      price: { amount: 49.99, currency: "USD" },
      status: "active",
      categoryId: "cat-1",
      vendorId: "vendor-1",
      tags: ["test"],
      images: [],
      variants: [
        {
          id: "var-1",
          sku: "PW-001",
          name: "Default",
          price: { amount: 49.99, currency: "USD" },
          stock: 50,
          attributes: {},
        },
      ],
      weight: 1,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);
  });

  it("refunds payment when a confirmed order with payment is cancelled", async () => {
    // Create order, confirm it, process payment, then cancel
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 2 }],
      shippingAddress,
      shippingMethod: "standard",
    });

    await orderService.transitionOrder(order.id, "confirmed");

    // Process payment for this order
    await paymentService.processPayment(
      { orderId: order.id, method: "paypal" },
      "user-1",
      order.total,
    );

    // Cancel the order - should trigger refund
    await orderService.cancelOrder(order.id);

    // Verify payment was refunded
    const payments = await paymentService.getOrderPayments(order.id);
    const payment = payments[0];
    expect(payment).toBeDefined();
    expect(payment!.status).toBe("refunded");
  });

  it("handles cancellation of order with no payment gracefully", async () => {
    // Create order and immediately cancel (no payment ever processed)
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress,
      shippingMethod: "standard",
    });

    // Should not throw even though there's no payment to refund
    const cancelled = await orderService.cancelOrder(order.id);
    expect(cancelled.status).toBe("cancelled");

    // Verify no payments exist for this order
    const payments = await paymentService.getOrderPayments(order.id);
    expect(payments).toHaveLength(0);
  });

  it("refund amount matches the original payment amount", async () => {
    // Create a discounted order to make the amount non-trivial
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 3 }],
      shippingAddress,
      shippingMethod: "express",
      discountCode: "SAVE10",
    });

    await orderService.transitionOrder(order.id, "confirmed");

    await paymentService.processPayment(
      { orderId: order.id, method: "paypal" },
      "user-1",
      order.total,
    );

    await orderService.cancelOrder(order.id);

    const payments = await paymentService.getOrderPayments(order.id);
    const payment = payments[0];
    expect(payment).toBeDefined();
    expect(payment!.status).toBe("refunded");
    // Refunded amount should match the original payment
    expect(payment!.refundedAmount).toBeDefined();
    expect(payment!.refundedAmount!.amount).toBe(payment!.amount.amount);
  });
});
