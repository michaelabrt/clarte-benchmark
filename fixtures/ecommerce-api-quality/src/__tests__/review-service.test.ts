import { describe, it, expect, beforeEach } from "vitest";
import { ReviewService } from "../services/review-service.js";
import { reviewModel } from "../models/review-model.js";

describe("ReviewService", () => {
  const reviewService = new ReviewService();

  beforeEach(() => {
    reviewModel.clear();
  });

  it("creates a review", async () => {
    const review = await reviewService.createReview("user-1", {
      productId: "prod-1",
      rating: 4,
      title: "Great product",
      body: "Really enjoyed using this product!",
    });

    expect(review.rating).toBe(4);
    expect(review.title).toBe("Great product");
    expect(review.verified).toBe(false);
    expect(review.helpful).toBe(0);
  });

  it("rejects invalid rating", async () => {
    await expect(
      reviewService.createReview("user-1", { productId: "prod-1", rating: 6, title: "Bad", body: "Too high rating" }),
    ).rejects.toThrow("between 1 and 5");
  });

  it("prevents duplicate reviews", async () => {
    await reviewService.createReview("user-1", { productId: "prod-1", rating: 5, title: "First", body: "My first review" });
    await expect(
      reviewService.createReview("user-1", { productId: "prod-1", rating: 3, title: "Second", body: "Duplicate review" }),
    ).rejects.toThrow("already reviewed");
  });

  it("computes product summary", async () => {
    await reviewService.createReview("user-1", { productId: "prod-1", rating: 5, title: "A", body: "Great stuff!!" });
    await reviewService.createReview("user-2", { productId: "prod-1", rating: 3, title: "B", body: "It was okay I guess" });
    await reviewService.createReview("user-3", { productId: "prod-1", rating: 4, title: "C", body: "Pretty good overall" });

    const summary = await reviewService.getProductSummary("prod-1");
    expect(summary.totalReviews).toBe(3);
    expect(summary.averageRating).toBe(4);
    expect(summary.ratingDistribution[5]).toBe(1);
    expect(summary.ratingDistribution[3]).toBe(1);
    expect(summary.ratingDistribution[4]).toBe(1);
  });

  it("marks review as helpful", async () => {
    const review = await reviewService.createReview("user-1", { productId: "prod-1", rating: 4, title: "Good", body: "This is helpful!" });
    const updated = await reviewService.markHelpful(review.id);
    expect(updated.helpful).toBe(1);
  });

  it("only allows owner to update review", async () => {
    const review = await reviewService.createReview("user-1", { productId: "prod-1", rating: 3, title: "Meh", body: "Could be better" });
    await expect(
      reviewService.updateReview(review.id, "user-2", { rating: 5 }),
    ).rejects.toThrow("Not authorized");
  });
});
