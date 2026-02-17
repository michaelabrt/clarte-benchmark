/**
 * Hidden tests for Task C: "Add bulk quantity discount"
 *
 * The agent is asked to add a 10% bulk discount when total items >= 5.
 * These tests verify precise calculations, stacking with discount codes,
 * and cross-service consistency.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { OrderService } from "../services/order-service.js";
import { PaymentService } from "../services/payment-service.js";
import { AnalyticsService } from "../services/analytics-service.js";
import { productModel } from "../models/product-model.js";
import { orderModel } from "../models/order-model.js";
import { paymentModel } from "../models/payment-model.js";
import type { Product } from "../types/product.js";

describe("Bulk-Discount: Hidden behavioral tests", () => {
  const orderService = new OrderService();
  const paymentService = new PaymentService();
  const analyticsService = new AnalyticsService();
  let cheapProduct: Product;
  let midProduct: Product;

  const shippingAddress = {
    street: "789 Elm St",
    city: "Austin",
    state: "TX",
    postalCode: "73301",
    country: "US",
  };

  beforeEach(async () => {
    productModel.clear();
    orderModel.clear();
    paymentModel.clear();

    cheapProduct = await productModel.create({
      name: "Widget A",
      slug: "widget-a",
      description: "A cheap widget",
      price: { amount: 10.0, currency: "USD" },
      status: "active",
      categoryId: "cat-1",
      vendorId: "vendor-1",
      tags: [],
      images: [],
      variants: [
        {
          id: "var-1",
          sku: "WA-001",
          name: "Default",
          price: { amount: 10.0, currency: "USD" },
          stock: 200,
          attributes: {},
        },
      ],
      weight: 0.2,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);

    midProduct = await productModel.create({
      name: "Widget B",
      slug: "widget-b",
      description: "A mid-range widget",
      price: { amount: 25.0, currency: "USD" },
      status: "active",
      categoryId: "cat-1",
      vendorId: "vendor-1",
      tags: [],
      images: [],
      variants: [
        {
          id: "var-1",
          sku: "WB-001",
          name: "Default",
          price: { amount: 25.0, currency: "USD" },
          stock: 100,
          attributes: {},
        },
      ],
      weight: 0.5,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);
  });

  it("applies 10% bulk discount when total items >= 5", async () => {
    // 5 items at $10 = $50 subtotal
    // Bulk discount: 10% of 50 = $5
    // After bulk: $45
    // Tax (8%): 45 * 0.08 = 3.60
    // Shipping: 5.99
    // Total: 45 + 3.60 + 5.99 = 54.59
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: cheapProduct.id, variantId: "var-1", quantity: 5 }],
      shippingAddress,
      shippingMethod: "standard",
    });

    // The total should reflect the bulk discount
    // Without bulk: 50 + 4.00 + 5.99 = 59.99
    // With bulk: 45 + 3.60 + 5.99 = 54.59
    expect(order.total.amount).toBeCloseTo(54.59, 2);
  });

  it("does NOT apply bulk discount when total items < 5", async () => {
    // 4 items at $10 = $40 subtotal, no bulk discount
    // Tax: 40 * 0.08 = 3.20
    // Shipping: 5.99
    // Total: 40 + 3.20 + 5.99 = 49.19
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: cheapProduct.id, variantId: "var-1", quantity: 4 }],
      shippingAddress,
      shippingMethod: "standard",
    });

    expect(order.total.amount).toBeCloseTo(49.19, 2);
  });

  it("bulk discount stacks with discount codes (bulk first, then code)", async () => {
    // 5 items at $10 = $50 subtotal
    // Bulk discount (10%): $50 * 0.9 = $45 (subtotal after bulk)
    // SAVE10 (10% of original subtotal $50): $5 off
    // After both: $45 - $5 = $40
    // Tax: $40 * 0.08 = $3.20
    // Shipping: $5.99
    // Total: $40 + $3.20 + $5.99 = $49.19
    //
    // Alternative interpretation: SAVE10 is 10% of the bulk-discounted amount
    // After bulk: $45, SAVE10 (10% of $45 = $4.50): $45 - $4.50 = $40.50
    // Tax: $40.50 * 0.08 = $3.24
    // Total: $40.50 + $3.24 + $5.99 = $49.73
    //
    // Either interpretation is acceptable - the key test is that BOTH discounts apply
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: cheapProduct.id, variantId: "var-1", quantity: 5 }],
      shippingAddress,
      shippingMethod: "standard",
      discountCode: "SAVE10",
    });

    // Total should be less than either discount alone
    // Bulk only: 54.59
    // SAVE10 only (no bulk): 50 - 5 + 3.60 + 5.99 = 54.59
    // Both: should be less than 54.59
    expect(order.total.amount).toBeLessThan(54.59);
    // And definitely less than no-discount total
    expect(order.total.amount).toBeLessThan(59.99);
  });

  it("payment amount matches bulk-discounted order total", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: cheapProduct.id, variantId: "var-1", quantity: 6 }],
      shippingAddress,
      shippingMethod: "standard",
    });

    const payment = await paymentService.processPayment(
      { orderId: order.id, method: "paypal" },
      "user-1",
      order.total,
    );

    expect(payment.status).toBe("completed");
    // 6 items at $10 = $60, bulk 10% = $54
    // Tax: 54 * 0.08 = 4.32
    // Total: 54 + 4.32 + 5.99 = 64.31
    expect(payment.amount.amount).toBeCloseTo(64.31, 2);
  });

  it("analytics revenue reflects bulk-discounted total for delivered order", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [
        { productId: cheapProduct.id, variantId: "var-1", quantity: 3 },
        { productId: midProduct.id, variantId: "var-1", quantity: 2 },
      ],
      shippingAddress,
      shippingMethod: "standard",
    });

    // Total items: 3 + 2 = 5, qualifies for bulk
    // Subtotal: 30 + 50 = 80
    // Bulk: 80 * 0.9 = 72
    // Tax: 72 * 0.08 = 5.76
    // Total: 72 + 5.76 + 5.99 = 83.75

    await orderService.transitionOrder(order.id, "confirmed");
    await orderService.transitionOrder(order.id, "processing");
    await orderService.transitionOrder(order.id, "shipped");
    await orderService.transitionOrder(order.id, "delivered");

    const report = await analyticsService.getSalesReport();
    expect(report.totalRevenue.amount).toBeCloseTo(83.75, 2);
  });
});
