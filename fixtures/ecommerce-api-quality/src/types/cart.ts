import type { ID, Timestamps, Money } from "./common.js";

export interface CartItem {
  productId: ID;
  variantId?: ID;
  quantity: number;
  unitPrice: Money;
  addedAt: string;
}

export interface Cart extends Timestamps {
  id: ID;
  userId: ID;
  items: CartItem[];
  expiresAt: string;
}

export interface AddToCartInput {
  productId: ID;
  variantId?: ID;
  quantity: number;
}

export interface UpdateCartItemInput {
  productId: ID;
  variantId?: ID;
  quantity: number;
}

export function getCartSubtotal(cart: Cart): Money {
  if (cart.items.length === 0) {
    return { amount: 0, currency: "USD" };
  }
  const currency = cart.items[0]!.unitPrice.currency;
  const total = cart.items.reduce(
    (sum, item) => sum + item.unitPrice.amount * item.quantity,
    0,
  );
  return { amount: Math.round(total * 100) / 100, currency };
}

export function getCartItemCount(cart: Cart): number {
  return cart.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function findCartItem(cart: Cart, productId: ID, variantId?: ID): CartItem | undefined {
  return cart.items.find(
    (item) => item.productId === productId && item.variantId === variantId,
  );
}
