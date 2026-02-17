import type { ProcessPaymentInput, RefundInput } from "../types/payment.js";
import type { ID, ApiResponse, Money } from "../types/common.js";
import { paymentService } from "../services/payment-service.js";
import { validatePayment } from "../middleware/validation.js";
import { handleError } from "../middleware/error-handler.js";
import { successResponse, errorResponse } from "../utils/response.js";

export async function processPayment(userId: ID, input: ProcessPaymentInput, amount: Money): Promise<ApiResponse<unknown>> {
  try {
    const validation = validatePayment(input, amount);
    if (!validation.valid) return errorResponse(validation.errors.join(", "));
    const payment = await paymentService.processPayment(input, userId, amount);
    return successResponse(payment);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function refundPayment(input: RefundInput): Promise<ApiResponse<unknown>> {
  try {
    const payment = await paymentService.refundPayment(input);
    return successResponse(payment);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getPayment(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const payment = await paymentService.getPayment(id);
    return successResponse(payment);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getOrderPayments(orderId: ID): Promise<ApiResponse<unknown>> {
  try {
    const payments = await paymentService.getOrderPayments(orderId);
    return successResponse(payments);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}
