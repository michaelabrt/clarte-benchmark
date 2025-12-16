import { describe, it, expect } from "vitest";
import {
  isValidEmail,
  isValidPassword,
  isValidPhone,
  isValidPostalCode,
  isValidAddress,
  isValidMoney,
  isValidQuantity,
  isValidSlug,
  isValidSku,
  isValidCardNumber,
} from "../utils/validators.js";

describe("isValidEmail", () => {
  it("accepts valid emails", () => {
    expect(isValidEmail("user@example.com")).toBe(true);
    expect(isValidEmail("test.name@domain.co")).toBe(true);
  });

  it("rejects invalid emails", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("no-at-sign")).toBe(false);
    expect(isValidEmail("@no-local.com")).toBe(false);
  });
});

describe("isValidPassword", () => {
  it("accepts valid passwords", () => {
    expect(isValidPassword("Password1")).toBe(true);
    expect(isValidPassword("MySecure99")).toBe(true);
  });

  it("rejects weak passwords", () => {
    expect(isValidPassword("short")).toBe(false);
    expect(isValidPassword("alllowercase1")).toBe(false);
    expect(isValidPassword("NoNumbers")).toBe(false);
  });
});

describe("isValidPhone", () => {
  it("accepts valid phone numbers", () => {
    expect(isValidPhone("+1 555 123 4567")).toBe(true);
    expect(isValidPhone("555-123-4567")).toBe(true);
  });

  it("rejects invalid phone numbers", () => {
    expect(isValidPhone("123")).toBe(false);
    expect(isValidPhone("abc-def-ghij")).toBe(false);
  });
});

describe("isValidPostalCode", () => {
  it("validates US zip codes", () => {
    expect(isValidPostalCode("12345", "US")).toBe(true);
    expect(isValidPostalCode("12345-6789", "US")).toBe(true);
    expect(isValidPostalCode("1234", "US")).toBe(false);
  });

  it("validates UK postcodes", () => {
    expect(isValidPostalCode("SW1A 1AA", "GB")).toBe(true);
    expect(isValidPostalCode("EC1A 1BB", "GB")).toBe(true);
  });

  it("accepts any non-empty code for unknown countries", () => {
    expect(isValidPostalCode("12345", "DE")).toBe(true);
    expect(isValidPostalCode("", "DE")).toBe(false);
  });
});

describe("isValidAddress", () => {
  it("validates a complete address", () => {
    const result = isValidAddress({
      street: "123 Main St",
      city: "Springfield",
      state: "IL",
      postalCode: "62701",
      country: "US",
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("rejects incomplete addresses", () => {
    const result = isValidAddress({
      street: "",
      city: "",
      state: "IL",
      postalCode: "62701",
      country: "US",
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe("isValidMoney", () => {
  it("accepts valid money", () => {
    expect(isValidMoney({ amount: 10.99, currency: "USD" })).toBe(true);
    expect(isValidMoney({ amount: 0, currency: "EUR" })).toBe(true);
  });

  it("rejects negative amounts", () => {
    expect(isValidMoney({ amount: -5, currency: "USD" })).toBe(false);
  });
});

describe("isValidQuantity", () => {
  it("accepts valid quantities", () => {
    expect(isValidQuantity(1)).toBe(true);
    expect(isValidQuantity(999)).toBe(true);
  });

  it("rejects invalid quantities", () => {
    expect(isValidQuantity(0)).toBe(false);
    expect(isValidQuantity(-1)).toBe(false);
    expect(isValidQuantity(1.5)).toBe(false);
    expect(isValidQuantity(1000)).toBe(false);
  });
});

describe("isValidSlug", () => {
  it("accepts valid slugs", () => {
    expect(isValidSlug("my-product")).toBe(true);
    expect(isValidSlug("product123")).toBe(true);
  });

  it("rejects invalid slugs", () => {
    expect(isValidSlug("My Product")).toBe(false);
    expect(isValidSlug("product_name")).toBe(false);
  });
});

describe("isValidSku", () => {
  it("accepts valid SKUs", () => {
    expect(isValidSku("AB-1234")).toBe(true);
    expect(isValidSku("PROD-ABCD5678")).toBe(true);
  });

  it("rejects invalid SKUs", () => {
    expect(isValidSku("abc-1234")).toBe(false);
    expect(isValidSku("A-1")).toBe(false);
  });
});

describe("isValidCardNumber", () => {
  it("accepts valid card numbers (Luhn)", () => {
    expect(isValidCardNumber("4111111111111111")).toBe(true);
    expect(isValidCardNumber("5500000000000004")).toBe(true);
  });

  it("rejects invalid card numbers", () => {
    expect(isValidCardNumber("1234567890123456")).toBe(false);
    expect(isValidCardNumber("12345")).toBe(false);
  });
});
