import { describe, it, expect, beforeEach } from "vitest";
import { ProductService } from "../services/product-service.js";
import { productModel } from "../models/product-model.js";

describe("ProductService", () => {
  const productService = new ProductService();

  beforeEach(() => {
    productModel.clear();
  });

  it("creates a product with slug", async () => {
    const product = await productService.createProduct(
      {
        name: "Gaming Keyboard",
        description: "Mechanical keyboard with RGB",
        price: { amount: 79.99, currency: "USD" },
        categoryId: "cat-electronics",
        tags: ["gaming", "keyboard"],
        variants: [{ sku: "KB-001", name: "Default", price: { amount: 79.99, currency: "USD" }, stock: 50, attributes: {} }],
      },
      "vendor-1",
    );

    expect(product.name).toBe("Gaming Keyboard");
    expect(product.slug).toBe("gaming-keyboard");
    expect(product.status).toBe("draft");
    expect(product.vendorId).toBe("vendor-1");
  });

  it("rejects duplicate slugs", async () => {
    await productService.createProduct(
      { name: "Widget", description: "A widget", price: { amount: 9.99, currency: "USD" }, categoryId: "cat-1" },
      "vendor-1",
    );

    await expect(
      productService.createProduct(
        { name: "Widget", description: "Another widget", price: { amount: 19.99, currency: "USD" }, categoryId: "cat-1" },
        "vendor-2",
      ),
    ).rejects.toThrow("slug already exists");
  });

  it("lists products with pagination", async () => {
    for (let i = 0; i < 25; i++) {
      await productService.createProduct(
        { name: `Product ${i}`, description: `Desc ${i}`, price: { amount: 10 + i, currency: "USD" }, categoryId: "cat-1" },
        "vendor-1",
      );
    }

    const page1 = await productService.listProducts({}, { page: 1, pageSize: 10 });
    expect(page1.data).toHaveLength(10);
    expect(page1.total).toBe(25);
    expect(page1.totalPages).toBe(3);
    expect(page1.hasNextPage).toBe(true);

    const page3 = await productService.listProducts({}, { page: 3, pageSize: 10 });
    expect(page3.data).toHaveLength(5);
    expect(page3.hasNextPage).toBe(false);
  });

  it("publishes a product with variants", async () => {
    const product = await productService.createProduct(
      {
        name: "Publishable",
        description: "Ready to publish",
        price: { amount: 49.99, currency: "USD" },
        categoryId: "cat-1",
        variants: [{ sku: "PB-001", name: "Default", price: { amount: 49.99, currency: "USD" }, stock: 10, attributes: {} }],
      },
      "vendor-1",
    );

    const published = await productService.publishProduct(product.id);
    expect(published.status).toBe("active");
  });

  it("rejects publishing without variants", async () => {
    const product = await productService.createProduct(
      { name: "No Variants", description: "Nothing", price: { amount: 5, currency: "USD" }, categoryId: "cat-1" },
      "vendor-1",
    );

    await expect(productService.publishProduct(product.id)).rejects.toThrow("without variants");
  });

  it("searches products by name and description", async () => {
    await productService.createProduct(
      { name: "Red Running Shoes", description: "Comfortable athletic shoes", price: { amount: 99.99, currency: "USD" }, categoryId: "cat-1" },
      "vendor-1",
    );
    await productService.createProduct(
      { name: "Blue T-Shirt", description: "Cotton casual wear", price: { amount: 24.99, currency: "USD" }, categoryId: "cat-1" },
      "vendor-1",
    );

    // Mark both as active so search finds them
    const all = await productModel.findAll();
    for (const p of all) {
      await productModel.update(p.id, { status: "active" });
    }

    const results = await productService.searchProducts("shoes");
    expect(results).toHaveLength(1);
    expect(results[0]!.name).toBe("Red Running Shoes");
  });
});
// updated: 2026-02-15T16:00:00
