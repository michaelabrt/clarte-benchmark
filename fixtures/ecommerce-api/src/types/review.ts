import type { ID, Timestamps } from "./common.js";

export interface Review extends Timestamps {
  id: ID;
  productId: ID;
  userId: ID;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  helpful: number;
  reported: boolean;
  images?: string[];
}

export interface CreateReviewInput {
  productId: ID;
  rating: number;
  title: string;
  body: string;
  images?: string[];
}

export interface UpdateReviewInput {
  rating?: number;
  title?: string;
  body?: string;
  images?: string[];
}

export interface ReviewSummary {
  productId: ID;
  averageRating: number;
  totalReviews: number;
  ratingDistribution: Record<number, number>;
}

export function isValidRating(rating: number): boolean {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
}

export function calculateAverageRating(reviews: Review[]): number {
  if (reviews.length === 0) return 0;
  const sum = reviews.reduce((total, r) => total + r.rating, 0);
  return Math.round((sum / reviews.length) * 10) / 10;
}

export function getRatingDistribution(reviews: Review[]): Record<number, number> {
  const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of reviews) {
    dist[review.rating] = (dist[review.rating] ?? 0) + 1;
  }
  return dist;
}
