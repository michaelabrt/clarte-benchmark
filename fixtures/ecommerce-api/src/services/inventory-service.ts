import type { ID } from "../types/common.js";
import type { Product, ProductVariant } from "../types/product.js";
import { productModel } from "../models/product-model.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("InventoryService");

export interface StockReservation {
  productId: ID;
  variantId: ID;
  quantity: number;
  reservedAt: string;
  expiresAt: string;
}

export interface StockLevel {
  productId: ID;
  variantId: ID;
  available: number;
  reserved: number;
  total: number;
}

const reservations = new Map<string, StockReservation>();

export class InventoryService {
  async checkStock(productId: ID, variantId: ID, quantity: number): Promise<boolean> {
    const product = await productModel.findById(productId);
    if (!product) return false;

    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) return false;

    const reserved = this.getReservedQuantity(productId, variantId);
    return variant.stock - reserved >= quantity;
  }

  async reserveStock(productId: ID, variantId: ID, quantity: number): Promise<StockReservation> {
    const available = await this.checkStock(productId, variantId, quantity);
    if (!available) throw new Error("Insufficient stock");

    const reservation: StockReservation = {
      productId,
      variantId,
      quantity,
      reservedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };

    const key = `${productId}:${variantId}:${Date.now()}`;
    reservations.set(key, reservation);
    logger.info("Stock reserved", { productId, variantId, quantity });
    return reservation;
  }

  async releaseReservation(productId: ID, variantId: ID): Promise<void> {
    for (const [key, res] of reservations) {
      if (res.productId === productId && res.variantId === variantId) {
        reservations.delete(key);
      }
    }
  }

  async deductStock(productId: ID, variantId: ID, quantity: number): Promise<void> {
    const product = await productModel.findById(productId);
    if (!product) throw new Error(`Product not found: ${productId}`);

    const variantIndex = product.variants.findIndex((v) => v.id === variantId);
    if (variantIndex < 0) throw new Error(`Variant not found: ${variantId}`);

    const variant = product.variants[variantIndex]!;
    if (variant.stock < quantity) throw new Error("Insufficient stock");

    const updatedVariants = [...product.variants];
    updatedVariants[variantIndex] = { ...variant, stock: variant.stock - quantity };
    await productModel.update(productId, { variants: updatedVariants });

    logger.info("Stock deducted", { productId, variantId, quantity, remaining: variant.stock - quantity });
  }

  async getStockLevels(productId: ID): Promise<StockLevel[]> {
    const product = await productModel.findById(productId);
    if (!product) throw new Error(`Product not found: ${productId}`);

    return product.variants.map((variant) => ({
      productId,
      variantId: variant.id,
      available: variant.stock - this.getReservedQuantity(productId, variant.id),
      reserved: this.getReservedQuantity(productId, variant.id),
      total: variant.stock,
    }));
  }

  async getLowStockProducts(threshold = 10): Promise<Array<{ product: Product; variant: ProductVariant }>> {
    const products = await productModel.findActive();
    const lowStock: Array<{ product: Product; variant: ProductVariant }> = [];

    for (const product of products) {
      for (const variant of product.variants) {
        if (variant.stock <= threshold) {
          lowStock.push({ product, variant });
        }
      }
    }

    return lowStock;
  }

  private getReservedQuantity(productId: ID, variantId: ID): number {
    const now = Date.now();
    let total = 0;
    for (const res of reservations.values()) {
      if (res.productId === productId && res.variantId === variantId && new Date(res.expiresAt).getTime() > now) {
        total += res.quantity;
      }
    }
    return total;
  }
}

export const inventoryService = new InventoryService();
// updated: 2025-12-15T11:00:00
