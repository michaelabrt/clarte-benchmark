import type { Review, CreateReviewInput, UpdateReviewInput, ReviewSummary } from "../types/review.js";
import type { ID } from "../types/common.js";
import { isValidRating, calculateAverageRating, getRatingDistribution } from "../types/review.js";
import { reviewModel } from "../models/review-model.js";
import { createLogger } from "../utils/logger.js";

const logger = createLogger("ReviewService");

export class ReviewService {
  async createReview(userId: ID, input: CreateReviewInput): Promise<Review> {
    if (!isValidRating(input.rating)) {
      throw new Error("Rating must be between 1 and 5");
    }

    const hasReviewed = await reviewModel.hasReviewed(userId, input.productId);
    if (hasReviewed) {
      throw new Error("You have already reviewed this product");
    }

    logger.info("Creating review", { userId, productId: input.productId, rating: input.rating });

    return reviewModel.create({
      productId: input.productId,
      userId,
      rating: input.rating,
      title: input.title,
      body: input.body,
      verified: false,
      helpful: 0,
      reported: false,
      images: input.images,
    } as Omit<Review, "id" | "createdAt" | "updatedAt">);
  }

  async updateReview(id: ID, userId: ID, input: UpdateReviewInput): Promise<Review> {
    const review = await reviewModel.findById(id);
    if (!review) throw new Error(`Review not found: ${id}`);
    if (review.userId !== userId) throw new Error("Not authorized to update this review");
    if (input.rating !== undefined && !isValidRating(input.rating)) {
      throw new Error("Rating must be between 1 and 5");
    }

    const updated = await reviewModel.update(id, input);
    if (!updated) throw new Error(`Failed to update review: ${id}`);
    return updated;
  }

  async deleteReview(id: ID, userId: ID): Promise<void> {
    const review = await reviewModel.findById(id);
    if (!review) throw new Error(`Review not found: ${id}`);
    if (review.userId !== userId) throw new Error("Not authorized to delete this review");
    await reviewModel.delete(id);
    logger.info("Deleted review", { id });
  }

  async getProductReviews(productId: ID): Promise<Review[]> {
    return reviewModel.findByProduct(productId);
  }

  async getProductSummary(productId: ID): Promise<ReviewSummary> {
    const reviews = await reviewModel.findByProduct(productId);
    return {
      productId,
      averageRating: calculateAverageRating(reviews),
      totalReviews: reviews.length,
      ratingDistribution: getRatingDistribution(reviews),
    };
  }

  async markHelpful(id: ID): Promise<Review> {
    const review = await reviewModel.findById(id);
    if (!review) throw new Error(`Review not found: ${id}`);
    const updated = await reviewModel.update(id, { helpful: review.helpful + 1 });
    return updated!;
  }

  async reportReview(id: ID): Promise<Review> {
    const review = await reviewModel.findById(id);
    if (!review) throw new Error(`Review not found: ${id}`);
    const updated = await reviewModel.update(id, { reported: true });
    return updated!;
  }
}

export const reviewService = new ReviewService();
// updated: 2026-01-08T13:00:00
