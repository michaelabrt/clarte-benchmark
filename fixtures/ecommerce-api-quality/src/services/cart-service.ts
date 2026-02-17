import type { Cart, AddToCartInput, UpdateCartItemInput, CartItem } from "../types/cart.js";
import type { ID } from "../types/common.js";
import { cartModel } from "../models/cart-model.js";
import { productService } from "./product-service.js";
import { addDays, toISOString } from "../utils/date.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("CartService");
const CART_EXPIRY_DAYS = 7;

export class CartService {
  async getOrCreateCart(userId: ID): Promise<Cart> {
    const existing = await cartModel.findByUser(userId);
    if (existing) return existing;

    return cartModel.create({
      userId,
      items: [],
      expiresAt: addDays(new Date(), CART_EXPIRY_DAYS).toISOString(),
    } as Omit<Cart, "id" | "createdAt" | "updatedAt">);
  }

  async addItem(userId: ID, input: AddToCartInput): Promise<Cart> {
    const cart = await this.getOrCreateCart(userId);
    const product = await productService.getProduct(input.productId);

    const variant = input.variantId
      ? product.variants.find((v) => v.id === input.variantId)
      : product.variants[0];

    if (!variant) throw new Error("Product variant not found");
    if (variant.stock < input.quantity) throw new Error("Insufficient stock");

    const existingIndex = cart.items.findIndex(
      (i) => i.productId === input.productId && i.variantId === input.variantId,
    );

    const updatedItems = [...cart.items];
    if (existingIndex >= 0) {
      const existing = updatedItems[existingIndex]!;
      updatedItems[existingIndex] = {
        ...existing,
        quantity: existing.quantity + input.quantity,
      };
    } else {
      updatedItems.push({
        productId: input.productId,
        variantId: input.variantId,
        quantity: input.quantity,
        unitPrice: variant.price,
        addedAt: toISOString(),
      });
    }

    const updated = await cartModel.update(cart.id, { items: updatedItems });
    if (!updated) throw new Error("Failed to update cart");
    logger.info("Added item to cart", { userId, productId: input.productId });
    return updated;
  }

  async updateItemQuantity(userId: ID, input: UpdateCartItemInput): Promise<Cart> {
    const cart = await this.getOrCreateCart(userId);

    const itemIndex = cart.items.findIndex(
      (i) => i.productId === input.productId && i.variantId === input.variantId,
    );
    if (itemIndex < 0) throw new Error("Item not in cart");

    const updatedItems = [...cart.items];
    if (input.quantity <= 0) {
      updatedItems.splice(itemIndex, 1);
    } else {
      updatedItems[itemIndex] = { ...updatedItems[itemIndex]!, quantity: input.quantity };
    }

    const updated = await cartModel.update(cart.id, { items: updatedItems });
    if (!updated) throw new Error("Failed to update cart");
    return updated;
  }

  async clearCart(userId: ID): Promise<Cart> {
    const cart = await this.getOrCreateCart(userId);
    const updated = await cartModel.update(cart.id, { items: [] });
    if (!updated) throw new Error("Failed to clear cart");
    return updated;
  }

  async removeExpiredCarts(): Promise<number> {
    return cartModel.removeExpired();
  }
}

export const cartService = new CartService();
// updated: 2025-12-20T16:00:00
// updated: 2026-02-10T09:00:00
// commit-2: 2025-12-20
