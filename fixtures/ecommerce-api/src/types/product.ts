import type { ID, Timestamps, Money } from "./common.js";

export type ProductStatus = "active" | "draft" | "archived" | "out_of_stock";

export interface ProductCategory {
  id: ID;
  name: string;
  slug: string;
  parentId?: ID;
}

export interface ProductVariant {
  id: ID;
  sku: string;
  name: string;
  price: Money;
  stock: number;
  attributes: Record<string, string>;
}

export interface Product extends Timestamps {
  id: ID;
  name: string;
  slug: string;
  description: string;
  price: Money;
  compareAtPrice?: Money;
  status: ProductStatus;
  categoryId: ID;
  vendorId: ID;
  tags: string[];
  images: ProductImage[];
  variants: ProductVariant[];
  weight?: number;
  dimensions?: ProductDimensions;
  metadata: Record<string, string>;
}

export interface ProductImage {
  url: string;
  alt: string;
  position: number;
}

export interface ProductDimensions {
  length: number;
  width: number;
  height: number;
  unit: "cm" | "in";
}

export interface CreateProductInput {
  name: string;
  description: string;
  price: Money;
  compareAtPrice?: Money;
  categoryId: ID;
  tags?: string[];
  images?: ProductImage[];
  variants?: Omit<ProductVariant, "id">[];
  weight?: number;
  dimensions?: ProductDimensions;
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  price?: Money;
  compareAtPrice?: Money;
  status?: ProductStatus;
  categoryId?: ID;
  tags?: string[];
  images?: ProductImage[];
  weight?: number;
  dimensions?: ProductDimensions;
}

export interface ProductFilter {
  categoryId?: ID;
  vendorId?: ID;
  status?: ProductStatus;
  minPrice?: number;
  maxPrice?: number;
  tags?: string[];
  search?: string;
  inStock?: boolean;
}

export function isDiscounted(product: Product): boolean {
  return product.compareAtPrice !== undefined && product.compareAtPrice.amount > product.price.amount;
}

export function getDiscountPercentage(product: Product): number {
  if (!isDiscounted(product)) return 0;
  return Math.round(((product.compareAtPrice!.amount - product.price.amount) / product.compareAtPrice!.amount) * 100);
}

export function getTotalStock(product: Product): number {
  if (product.variants.length === 0) return 0;
  return product.variants.reduce((sum, v) => sum + v.stock, 0);
}
