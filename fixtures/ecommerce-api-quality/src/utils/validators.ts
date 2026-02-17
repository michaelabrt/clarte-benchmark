import type { Address } from "../types/user.js";
import type { Money } from "../types/common.js";
import type { ProcessPaymentInput } from "../types/payment.js";

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPassword(password: string): boolean {
  return password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password);
}

export function isValidPhone(phone: string): boolean {
  return /^\+?[\d\s-]{10,15}$/.test(phone);
}

export function isValidPostalCode(code: string, country: string): boolean {
  const patterns: Record<string, RegExp> = {
    US: /^\d{5}(-\d{4})?$/,
    GB: /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i,
    CA: /^[A-Z]\d[A-Z]\s*\d[A-Z]\d$/i,
  };
  const pattern = patterns[country];
  return pattern ? pattern.test(code) : code.length > 0;
}

export function isValidAddress(address: Address): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!address.street.trim()) errors.push("Street is required");
  if (!address.city.trim()) errors.push("City is required");
  if (!address.state.trim()) errors.push("State is required");
  if (!address.country.trim()) errors.push("Country is required");
  if (!isValidPostalCode(address.postalCode, address.country)) {
    errors.push("Invalid postal code");
  }
  return { valid: errors.length === 0, errors };
}

export function isValidMoney(money: Money): boolean {
  return money.amount >= 0 && Number.isFinite(money.amount);
}

export function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity > 0 && quantity <= 999;
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

export function isValidSku(sku: string): boolean {
  return /^[A-Z0-9]{2,4}-[A-Z0-9]{4,8}$/.test(sku);
}

export function isValidCardNumber(number: string): boolean {
  const digits = number.replace(/\s/g, "");
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i]!, 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

export function validatePaymentInput(input: ProcessPaymentInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!input.orderId) errors.push("Order ID is required");
  if (input.method === "credit_card" || input.method === "debit_card") {
    if (!input.card) {
      errors.push("Card details are required");
    } else {
      if (!isValidCardNumber(input.card.number)) errors.push("Invalid card number");
      if (input.card.expiryMonth < 1 || input.card.expiryMonth > 12) errors.push("Invalid expiry month");
      if (input.card.cvv.length < 3 || input.card.cvv.length > 4) errors.push("Invalid CVV");
    }
  }
  return { valid: errors.length === 0, errors };
}
// updated: 2025-12-25T08:00:00
// commit-5: 2026-01-25
