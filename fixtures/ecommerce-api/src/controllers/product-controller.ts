import type { CreateProductInput, UpdateProductInput, ProductFilter } from "../types/product.js";
import type { ID, ApiResponse, PaginationParams, SortParams } from "../types/common.js";
import { productService } from "../services/product-service.js";
import { handleError } from "../middleware/error-handler.js";
import { successResponse } from "../utils/response.js";

export async function createProduct(input: CreateProductInput, vendorId: ID): Promise<ApiResponse<unknown>> {
  try {
    const product = await productService.createProduct(input, vendorId);
    return successResponse(product);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getProduct(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const product = await productService.getProduct(id);
    return successResponse(product);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function updateProduct(id: ID, input: UpdateProductInput): Promise<ApiResponse<unknown>> {
  try {
    const product = await productService.updateProduct(id, input);
    return successResponse(product);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function listProducts(
  filter: ProductFilter,
  pagination: Partial<PaginationParams>,
  sort: Partial<SortParams>,
): Promise<ApiResponse<unknown>> {
  try {
    const result = await productService.listProducts(filter, pagination, sort);
    return successResponse(result);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function searchProducts(query: string): Promise<ApiResponse<unknown>> {
  try {
    const products = await productService.searchProducts(query);
    return successResponse(products);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function publishProduct(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const product = await productService.publishProduct(id);
    return successResponse(product);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}
// updated: 2026-01-20T09:00:00
