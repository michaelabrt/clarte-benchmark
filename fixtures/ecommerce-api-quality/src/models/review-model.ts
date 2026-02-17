import { BaseModel } from "./base-model.js";
import type { Review } from "../types/review.js";

export class ReviewModel extends BaseModel<Review> {
  async findByProduct(productId: string): Promise<Review[]> {
    return this.findWhere((r) => r.productId === productId);
  }

  async findByUser(userId: string): Promise<Review[]> {
    return this.findWhere((r) => r.userId === userId);
  }

  async findVerified(productId: string): Promise<Review[]> {
    return this.findWhere((r) => r.productId === productId && r.verified);
  }

  async hasReviewed(userId: string, productId: string): Promise<boolean> {
    const reviews = await this.findWhere(
      (r) => r.userId === userId && r.productId === productId,
    );
    return reviews.length > 0;
  }

  async getAverageRating(productId: string): Promise<number> {
    const reviews = await this.findByProduct(productId);
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((total, r) => total + r.rating, 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  }
}

export const reviewModel = new ReviewModel();
