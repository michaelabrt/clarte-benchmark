import type { Product, CreateProductInput, UpdateProductInput, ProductFilter } from "../types/product.js";
import type { ID, PaginatedResponse, PaginationParams, SortParams } from "../types/common.js";
import { productModel } from "../models/product-model.js";
import { slugify } from "../utils/formatters.js";
import { paginate, sortItems, normalizePagination, normalizeSort } from "../utils/pagination.js";
import { createLogger } from "../utils/logger.js";
import { productCache } from "../utils/cache.js";

const logger = createLogger("ProductService");

const PRODUCT_SORT_FIELDS = ["name", "price", "createdAt", "updatedAt"];

export class ProductService {
  async createProduct(input: CreateProductInput, vendorId: ID): Promise<Product> {
    const slug = slugify(input.name);
    const existingSlug = await productModel.findBySlug(slug);
    if (existingSlug) {
      throw new Error(`Product slug already exists: ${slug}`);
    }

    logger.info("Creating product", { name: input.name, vendorId });

    return productModel.create({
      name: input.name,
      slug,
      description: input.description,
      price: input.price,
      compareAtPrice: input.compareAtPrice,
      status: "draft",
      categoryId: input.categoryId,
      vendorId,
      tags: input.tags ?? [],
      images: input.images ?? [],
      variants: (input.variants ?? []).map((v, i) => ({ ...v, id: `var-${i}` })),
      weight: input.weight,
      dimensions: input.dimensions,
      metadata: {},
    } as Omit<Product, "id" | "createdAt" | "updatedAt">);
  }

  async getProduct(id: ID): Promise<Product> {
    const cached = productCache.get<Product>(`product:${id}`);
    if (cached) return cached;

    const product = await productModel.findById(id);
    if (!product) throw new Error(`Product not found: ${id}`);

    productCache.set(`product:${id}`, product);
    return product;
  }

  async updateProduct(id: ID, input: UpdateProductInput): Promise<Product> {
    const updated = await productModel.update(id, input);
    if (!updated) throw new Error(`Product not found: ${id}`);
    productCache.delete(`product:${id}`);
    logger.info("Updated product", { id });
    return updated;
  }

  async listProducts(
    filter: ProductFilter = {},
    pagination: Partial<PaginationParams> = {},
    sort: Partial<SortParams> = {},
  ): Promise<PaginatedResponse<Product>> {
    const products = await productModel.findWithFilter(filter);
    const sortParams = normalizeSort(sort, PRODUCT_SORT_FIELDS, "createdAt");
    const sorted = sortItems(products, sortParams.sortBy, sortParams.sortOrder);
    const paginationParams = normalizePagination(pagination);
    return paginate(sorted, paginationParams);
  }

  async publishProduct(id: ID): Promise<Product> {
    const product = await this.getProduct(id);
    if (product.variants.length === 0) {
      throw new Error("Cannot publish product without variants");
    }
    return this.updateProduct(id, { status: "active" });
  }

  async archiveProduct(id: ID): Promise<Product> {
    return this.updateProduct(id, { status: "archived" });
  }

  async searchProducts(query: string): Promise<Product[]> {
    return productModel.findWithFilter({ search: query, status: "active" });
  }
}

export const productService = new ProductService();
// updated: 2025-12-15T11:00:00
// updated: 2026-01-08T13:00:00
// updated: 2026-02-10T09:00:00
// commit-4: 2026-01-15
