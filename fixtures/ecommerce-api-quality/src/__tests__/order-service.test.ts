import { describe, it, expect, beforeEach } from "vitest";
import { OrderService } from "../services/order-service.js";
import { ProductService } from "../services/product-service.js";
import { productModel } from "../models/product-model.js";
import { orderModel } from "../models/order-model.js";
import type { Product } from "../types/product.js";

describe("OrderService", () => {
  const orderService = new OrderService();
  const productService = new ProductService();
  let testProduct: Product;

  beforeEach(async () => {
    productModel.clear();
    orderModel.clear();

    testProduct = await productModel.create({
      name: "Test Product",
      slug: "test-product",
      description: "A test product",
      price: { amount: 29.99, currency: "USD" },
      status: "active",
      categoryId: "cat-1",
      vendorId: "vendor-1",
      tags: ["test"],
      images: [],
      variants: [
        { id: "var-1", sku: "TP-001", name: "Default", price: { amount: 29.99, currency: "USD" }, stock: 100, attributes: {} },
      ],
      weight: 1,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);
  });

  it("creates an order with correct totals", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 2 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "standard",
    });

    expect(order.items).toHaveLength(1);
    expect(order.items[0]!.quantity).toBe(2);
    expect(order.items[0]!.totalPrice.amount).toBe(59.98);
    expect(order.subtotal.amount).toBe(59.98);
    expect(order.status).toBe("pending");
    expect(order.shipping.shippingCost.amount).toBe(5.99);
  });

  it("applies percentage discount", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "standard",
      discountCode: "SAVE10",
    });

    expect(order.discount).toBeDefined();
    expect(order.discount!.code).toBe("SAVE10");
    expect(order.discount!.appliedAmount.amount).toBeCloseTo(3.0, 1);
  });

  it("rejects invalid discount codes", async () => {
    await expect(
      orderService.createOrder("user-1", {
        items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
        shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
        shippingMethod: "standard",
        discountCode: "INVALID",
      }),
    ).rejects.toThrow("Invalid discount code");
  });

  it("transitions order status correctly", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "standard",
    });

    const confirmed = await orderService.transitionOrder(order.id, "confirmed");
    expect(confirmed.status).toBe("confirmed");

    const processing = await orderService.transitionOrder(order.id, "processing");
    expect(processing.status).toBe("processing");
  });

  it("rejects invalid status transitions", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "standard",
    });

    await expect(
      orderService.transitionOrder(order.id, "delivered"),
    ).rejects.toThrow("Cannot transition order from pending to delivered");
  });

  it("cancels a pending order", async () => {
    const order = await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "standard",
    });

    const cancelled = await orderService.cancelOrder(order.id);
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelledAt).toBeDefined();
  });

  it("gets user orders", async () => {
    await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 1 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "standard",
    });
    await orderService.createOrder("user-1", {
      items: [{ productId: testProduct.id, variantId: "var-1", quantity: 2 }],
      shippingAddress: { street: "123 Main", city: "Springfield", state: "IL", postalCode: "62701", country: "US" },
      shippingMethod: "express",
    });

    const orders = await orderService.getUserOrders("user-1");
    expect(orders).toHaveLength(2);
  });
});
// updated: 2026-02-15T16:00:00
// commit-8: 2026-02-15
