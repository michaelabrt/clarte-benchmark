import type { CreateReviewInput, UpdateReviewInput } from "../types/review.js";
import type { ID, ApiResponse } from "../types/common.js";
import { reviewService } from "../services/review-service.js";
import { validateCreateReview } from "../middleware/validation.js";
import { handleError } from "../middleware/error-handler.js";
import { successResponse, errorResponse } from "../utils/response.js";

export async function createReview(userId: ID, input: CreateReviewInput): Promise<ApiResponse<unknown>> {
  try {
    const validation = validateCreateReview(input);
    if (!validation.valid) return errorResponse(validation.errors.join(", "));
    const review = await reviewService.createReview(userId, input);
    return successResponse(review);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getProductReviews(productId: ID): Promise<ApiResponse<unknown>> {
  try {
    const reviews = await reviewService.getProductReviews(productId);
    return successResponse(reviews);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function getProductSummary(productId: ID): Promise<ApiResponse<unknown>> {
  try {
    const summary = await reviewService.getProductSummary(productId);
    return successResponse(summary);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function updateReview(id: ID, userId: ID, input: UpdateReviewInput): Promise<ApiResponse<unknown>> {
  try {
    const review = await reviewService.updateReview(id, userId, input);
    return successResponse(review);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function deleteReview(id: ID, userId: ID): Promise<ApiResponse<unknown>> {
  try {
    await reviewService.deleteReview(id, userId);
    return successResponse({ deleted: true });
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}

export async function markReviewHelpful(id: ID): Promise<ApiResponse<unknown>> {
  try {
    const review = await reviewService.markHelpful(id);
    return successResponse(review);
  } catch (error) {
    return { success: false, data: null, error: handleError(error).message };
  }
}
