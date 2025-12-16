import { BaseModel } from "./base-model.js";
import type { Cart } from "../types/cart.js";

export class CartModel extends BaseModel<Cart> {
  async findByUser(userId: string): Promise<Cart | null> {
    const carts = await this.findWhere((c) => c.userId === userId);
    return carts[0] ?? null;
  }

  async findExpired(): Promise<Cart[]> {
    const now = new Date().toISOString();
    return this.findWhere((c) => c.expiresAt < now);
  }

  async removeExpired(): Promise<number> {
    const expired = await this.findExpired();
    for (const cart of expired) {
      await this.delete(cart.id);
    }
    return expired.length;
  }
}

export const cartModel = new CartModel();
