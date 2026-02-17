import type { CreateOrderInput, OrderStatus } from "../types/order.js";
import type { ID, ApiResponse } from "../types/common.js";
import { orderService } from "../services/order-service.js";
import { validateCreateOrder } from "../middleware/validation.js";
import { handleError } from "../middleware/error-handler.js";
import { successResponse, errorResponse } from "../utils/response.js";

export async function createOrder(userId: ID, input: CreateOrderInput): Promise<ApiResponse<unknown>> {
  try {
    const validation = validateCreateOrder(input);
    if (!validation.valid) return errorResponse(validation.errors.join(", "));
    const order = await orderService.createOrder(userId, input);
    return successResponse(order);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getOrder(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const order = await orderService.getOrder(id);
    return successResponse(order);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getUserOrders(userId: ID): Promise<ApiResponse<unknown>> {
  try {
    const orders = await orderService.getUserOrders(userId);
    return successResponse(orders);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function updateOrderStatus(id: ID, status: OrderStatus): Promise<ApiResponse<unknown>> {
  try {
    const order = await orderService.transitionOrder(id, status);
    return successResponse(order);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function cancelOrder(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const order = await orderService.cancelOrder(id);
    return successResponse(order);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}
// updated: 2026-01-20T09:00:00
