import { describe, it, expect, beforeEach } from "vitest";
import { CartService } from "../services/cart-service.js";
import { productModel } from "../models/product-model.js";
import { cartModel } from "../models/cart-model.js";
import type { Product } from "../types/product.js";

describe("CartService", () => {
  const cartService = new CartService();
  let testProduct: Product;

  beforeEach(async () => {
    productModel.clear();
    cartModel.clear();

    testProduct = await productModel.create({
      name: "Cart Item",
      slug: "cart-item",
      description: "Item for cart tests",
      price: { amount: 19.99, currency: "USD" },
      status: "active",
      categoryId: "cat-1",
      vendorId: "vendor-1",
      tags: [],
      images: [],
      variants: [
        { id: "var-1", sku: "CI-001", name: "Default", price: { amount: 19.99, currency: "USD" }, stock: 50, attributes: {} },
      ],
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);
  });

  it("creates a cart for new user", async () => {
    const cart = await cartService.getOrCreateCart("user-1");
    expect(cart.userId).toBe("user-1");
    expect(cart.items).toHaveLength(0);
  });

  it("returns existing cart", async () => {
    const first = await cartService.getOrCreateCart("user-1");
    const second = await cartService.getOrCreateCart("user-1");
    expect(first.id).toBe(second.id);
  });

  it("adds item to cart", async () => {
    const cart = await cartService.addItem("user-1", {
      productId: testProduct.id,
      variantId: "var-1",
      quantity: 2,
    });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]!.quantity).toBe(2);
    expect(cart.items[0]!.unitPrice.amount).toBe(19.99);
  });

  it("increments quantity for existing item", async () => {
    await cartService.addItem("user-1", { productId: testProduct.id, variantId: "var-1", quantity: 1 });
    const cart = await cartService.addItem("user-1", { productId: testProduct.id, variantId: "var-1", quantity: 3 });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]!.quantity).toBe(4);
  });

  it("updates item quantity", async () => {
    await cartService.addItem("user-1", { productId: testProduct.id, variantId: "var-1", quantity: 5 });
    const cart = await cartService.updateItemQuantity("user-1", {
      productId: testProduct.id,
      variantId: "var-1",
      quantity: 2,
    });
    expect(cart.items[0]!.quantity).toBe(2);
  });

  it("removes item when quantity is 0", async () => {
    await cartService.addItem("user-1", { productId: testProduct.id, variantId: "var-1", quantity: 1 });
    const cart = await cartService.updateItemQuantity("user-1", {
      productId: testProduct.id,
      variantId: "var-1",
      quantity: 0,
    });
    expect(cart.items).toHaveLength(0);
  });

  it("clears the cart", async () => {
    await cartService.addItem("user-1", { productId: testProduct.id, variantId: "var-1", quantity: 3 });
    const cart = await cartService.clearCart("user-1");
    expect(cart.items).toHaveLength(0);
  });
});
