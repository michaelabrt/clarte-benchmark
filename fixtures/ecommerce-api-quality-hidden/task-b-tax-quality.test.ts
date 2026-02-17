/**
 * Hidden tests for Task B: "Fix tax calculation on discounted orders"
 *
 * The agent is asked to fix the tax bug. These tests verify precise numeric
 * correctness and cross-service consistency (payment amounts, analytics revenue).
 */
import { describe, it, expect, beforeEach } from "vitest";
import { OrderService } from "../services/order-service.js";
import { PaymentService } from "../services/payment-service.js";
import { AnalyticsService } from "../services/analytics-service.js";
import { productModel } from "../models/product-model.js";
import { orderModel } from "../models/order-model.js";
import { paymentModel } from "../models/payment-model.js";
import type { Product } from "../types/product.js";

describe("Tax-Quality: Hidden behavioral tests", () => {
  const orderService = new OrderService();
  const paymentService = new PaymentService();
  const analyticsService = new AnalyticsService();
  let testProduct: Product;
  let expensiveProduct: Product;

  const shippingAddress = {
    street: "456 Oak Ave",
    city: "Portland",
    state: "OR",
    postalCode: "97201",
    country: "US",
  };

  beforeEach(async () => {
    productModel.clear();
    orderModel.clear();
    paymentModel.clear();

    testProduct = await productModel.create({
      name: "Basic Item",
      slug: "basic-item",
      description: "A basic test item",
      price: { amount: 29.99, currency: "USD" },
      status: "active",
      categoryId: "cat-1",
      vendorId: "vendor-1",
      tags: [],
      images: [],
      variants: [
        {
          id: "var-1",
          sku: "BI-001",
          name: "Default",
          price: { amount: 29.99, currency: "USD" },
          stock: 100,
          attributes: {},
        },
      ],
      weight: 0.5,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);

    expensiveProduct = await productModel.create({
      name: "Luxury Item",
      slug: "luxury-item",
      description: "An expensive test item",
      price: { amount: 100.0, currency: "USD" },
      status: "active",
      categoryId: "cat-2",
      vendorId: "vendor-1",
      tags: [],
      images: [],
      variants: [
        {
          id: "var-1",
          sku: "LI-001",
          name: "Default",
          price: { amount: 100.0, currency: "USD" },
          stock: 50,
          attributes: {},
        },
      ],
      weight: 2,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);
  });

  it("FLAT20 discount: tax is calculated on discounted amount", async () => {
    // $29.99 item with FLAT20 ($20 off)
    // Discounted subtotal: 29.99 - 20 = 9.99
    // Correct tax: 9.99 * 0.08 = 0.7992 -> rounded to 0.80
    // Bug tax: 29.99 * 0.08 = 2.3992 -> rounded to 2.40
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress,
      shippingMethod: "standard",
      discountCode: "FLAT20",
    });

    expect(order.tax.amount).toBeCloseTo(0.80, 2);
    // Total should be: subtotal(29.99) - discount(20) + tax(0.80) + shipping(5.99) = 16.78
    expect(order.total.amount).toBeCloseTo(16.78, 2);
  });

  it("SAVE10 discount: tax is calculated on discounted amount", async () => {
    // $100 item with SAVE10 (10% off)
    // Discounted subtotal: 100 - 10 = 90
    // Correct tax: 90 * 0.08 = 7.20
    // Bug tax: 100 * 0.08 = 8.00
    const order = await orderService.createOrder("user-1", {
      items: [
        { productId: expensiveProduct.id, variantId: "var-1", quantity: 1 },
      ],
      shippingAddress,
      shippingMethod: "standard",
      discountCode: "SAVE10",
    });

    expect(order.tax.amount).toBeCloseTo(7.20, 2);
    // Total: 100 - 10 + 7.20 + 5.99 = 103.19
    expect(order.total.amount).toBeCloseTo(103.19, 2);
  });

  it("payment amount matches corrected order total on discounted order", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress,
      shippingMethod: "standard",
      discountCode: "FLAT20",
    });

    // Process payment using the order total
    const payment = await paymentService.processPayment(
      { orderId: order.id, method: "paypal" },
      "user-1",
      order.total,
    );

    expect(payment.status).toBe("completed");
    // Payment amount should match the corrected total (not the buggy inflated total)
    expect(payment.amount.amount).toBeCloseTo(16.78, 2);
  });

  it("analytics revenue reflects corrected totals for delivered discounted orders", async () => {
    // Create and deliver a discounted order
    const order = await orderService.createOrder("user-1", {
      items: [
        { productId: expensiveProduct.id, variantId: "var-1", quantity: 1 },
      ],
      shippingAddress,
      shippingMethod: "standard",
      discountCode: "SAVE10",
    });

    await orderService.transitionOrder(order.id, "confirmed");
    await orderService.transitionOrder(order.id, "processing");
    await orderService.transitionOrder(order.id, "shipped");
    await orderService.transitionOrder(order.id, "delivered");

    const report = await analyticsService.getSalesReport();
    // Revenue should use the corrected total: 103.19
    expect(report.totalRevenue.amount).toBeCloseTo(103.19, 2);
  });

  it("no discount: tax calculation is unchanged", async () => {
    // Verify the fix doesn't break non-discounted orders
    // $29.99 * 0.08 = 2.3992 -> 2.40
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress,
      shippingMethod: "standard",
    });

    expect(order.tax.amount).toBeCloseTo(2.40, 2);
    // Total: 29.99 + 2.40 + 5.99 = 38.38
    expect(order.total.amount).toBeCloseTo(38.38, 2);
  });
});
