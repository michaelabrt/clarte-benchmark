import type { AddToCartInput, UpdateCartItemInput } from "../types/cart.js";
import type { ID, ApiResponse } from "../types/common.js";
import { cartService } from "../services/cart-service.js";
import { handleError } from "../middleware/error-handler.js";
import { successResponse } from "../utils/response.js";

export async function getCart(userId: ID): Promise<ApiResponse<unknown>> {
  try {
    const cart = await cartService.getOrCreateCart(userId);
    return successResponse(cart);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function addToCart(userId: ID, input: AddToCartInput): Promise<ApiResponse<unknown>> {
  try {
    const cart = await cartService.addItem(userId, input);
    return successResponse(cart);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function updateCartItem(userId: ID, input: UpdateCartItemInput): Promise<ApiResponse<unknown>> {
  try {
    const cart = await cartService.updateItemQuantity(userId, input);
    return successResponse(cart);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function clearCart(userId: ID): Promise<ApiResponse<unknown>> {
  try {
    const cart = await cartService.clearCart(userId);
    return successResponse(cart);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}
