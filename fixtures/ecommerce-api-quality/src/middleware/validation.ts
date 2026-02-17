import { isValidEmail, isValidPassword, isValidPhone, isValidAddress, isValidQuantity, isValidMoney } from "../utils/validators.js";
import type { CreateUserInput } from "../types/user.js";
import type { CreateOrderInput } from "../types/order.js";
import type { CreateReviewInput } from "../types/review.js";
import type { ProcessPaymentInput } from "../types/payment.js";
import type { Money } from "../types/common.js";
import { isValidRating } from "../types/review.js";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCreateUser(input: CreateUserInput): ValidationResult {
  const errors: string[] = [];
  if (!input.name || input.name.trim().length < 2) errors.push("Name must be at least 2 characters");
  if (!isValidEmail(input.email)) errors.push("Invalid email address");
  if (!isValidPassword(input.password)) errors.push("Password must be 8+ chars with uppercase and number");
  if (input.phone && !isValidPhone(input.phone)) errors.push("Invalid phone number");
  if (input.address) {
    const addressResult = isValidAddress(input.address);
    if (!addressResult.valid) errors.push(...addressResult.errors);
  }
  return { valid: errors.length === 0, errors };
}

export function validateCreateOrder(input: CreateOrderInput): ValidationResult {
  const errors: string[] = [];
  if (!input.items || input.items.length === 0) errors.push("Order must have at least one item");
  for (const item of input.items ?? []) {
    if (!item.productId) errors.push("Product ID is required for each item");
    if (!isValidQuantity(item.quantity)) errors.push(`Invalid quantity for product ${item.productId}`);
  }
  const addressResult = isValidAddress(input.shippingAddress);
  if (!addressResult.valid) errors.push(...addressResult.errors);
  const validMethods = ["standard", "express", "overnight"];
  if (!validMethods.includes(input.shippingMethod)) errors.push("Invalid shipping method");
  return { valid: errors.length === 0, errors };
}

export function validateCreateReview(input: CreateReviewInput): ValidationResult {
  const errors: string[] = [];
  if (!input.productId) errors.push("Product ID is required");
  if (!isValidRating(input.rating)) errors.push("Rating must be between 1 and 5");
  if (!input.title || input.title.trim().length < 3) errors.push("Title must be at least 3 characters");
  if (!input.body || input.body.trim().length < 10) errors.push("Body must be at least 10 characters");
  return { valid: errors.length === 0, errors };
}

export function validatePayment(input: ProcessPaymentInput, amount: Money): ValidationResult {
  const errors: string[] = [];
  if (!input.orderId) errors.push("Order ID is required");
  if (!isValidMoney(amount)) errors.push("Invalid payment amount");
  if (amount.amount <= 0) errors.push("Payment amount must be positive");
  if (input.method === "credit_card" || input.method === "debit_card") {
    if (!input.card) errors.push("Card details required for card payments");
  }
  return { valid: errors.length === 0, errors };
}
// updated: 2025-12-25T08:00:00
