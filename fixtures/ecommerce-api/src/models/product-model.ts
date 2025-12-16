import { BaseModel } from "./base-model.js";
import type { Product, ProductFilter } from "../types/product.js";

export class ProductModel extends BaseModel<Product> {
  async findByCategory(categoryId: string): Promise<Product[]> {
    return this.findWhere((p) => p.categoryId === categoryId);
  }

  async findByVendor(vendorId: string): Promise<Product[]> {
    return this.findWhere((p) => p.vendorId === vendorId);
  }

  async findBySlug(slug: string): Promise<Product | null> {
    const products = await this.findWhere((p) => p.slug === slug);
    return products[0] ?? null;
  }

  async findWithFilter(filter: ProductFilter): Promise<Product[]> {
    return this.findWhere((p) => {
      if (filter.categoryId && p.categoryId !== filter.categoryId) return false;
      if (filter.vendorId && p.vendorId !== filter.vendorId) return false;
      if (filter.status && p.status !== filter.status) return false;
      if (filter.minPrice !== undefined && p.price.amount < filter.minPrice) return false;
      if (filter.maxPrice !== undefined && p.price.amount > filter.maxPrice) return false;
      if (filter.inStock !== undefined) {
        const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
        if (filter.inStock && totalStock <= 0) return false;
        if (!filter.inStock && totalStock > 0) return false;
      }
      if (filter.tags && filter.tags.length > 0) {
        if (!filter.tags.some((tag) => p.tags.includes(tag))) return false;
      }
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        const matches =
          p.name.toLowerCase().includes(searchLower) ||
          p.description.toLowerCase().includes(searchLower);
        if (!matches) return false;
      }
      return true;
    });
  }

  async findActive(): Promise<Product[]> {
    return this.findWhere((p) => p.status === "active");
  }
}

export const productModel = new ProductModel();
