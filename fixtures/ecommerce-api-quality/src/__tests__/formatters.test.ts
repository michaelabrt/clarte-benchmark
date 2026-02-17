import { describe, it, expect } from "vitest";
import {
  formatCurrency,
  formatAddress,
  slugify,
  truncate,
  pluralize,
  formatDate,
  formatRelativeTime,
} from "../utils/formatters.js";

describe("formatCurrency", () => {
  it("formats USD amounts", () => {
    expect(formatCurrency(10.99)).toBe("$10.99");
    expect(formatCurrency(0)).toBe("$0.00");
    expect(formatCurrency(1000)).toBe("$1000.00");
  });

  it("formats other currencies", () => {
    expect(formatCurrency(10.99, "EUR")).toBe("€10.99");
    expect(formatCurrency(10.99, "GBP")).toBe("£10.99");
  });
});

describe("formatAddress", () => {
  it("formats a full address", () => {
    const result = formatAddress({
      street: "123 Main St",
      city: "Springfield",
      state: "IL",
      postalCode: "62701",
      country: "US",
    });
    expect(result).toBe("123 Main St, Springfield, IL 62701, US");
  });
});

describe("slugify", () => {
  it("converts text to slug", () => {
    expect(slugify("Hello World")).toBe("hello-world");
    expect(slugify("Product Name!")).toBe("product-name");
    expect(slugify("  extra  spaces  ")).toBe("extra-spaces");
  });

  it("truncates long slugs", () => {
    const long = "a".repeat(200);
    expect(slugify(long).length).toBeLessThanOrEqual(100);
  });
});

describe("truncate", () => {
  it("truncates long strings", () => {
    expect(truncate("Hello World", 8)).toBe("Hello...");
    expect(truncate("Short", 10)).toBe("Short");
  });
});

describe("pluralize", () => {
  it("returns singular for count 1", () => {
    expect(pluralize(1, "item")).toBe("item");
  });

  it("returns plural for other counts", () => {
    expect(pluralize(0, "item")).toBe("items");
    expect(pluralize(5, "item")).toBe("items");
  });

  it("uses custom plural", () => {
    expect(pluralize(2, "person", "people")).toBe("people");
  });
});

describe("formatDate", () => {
  it("formats ISO date strings", () => {
    const result = formatDate("2024-01-15T12:00:00Z");
    expect(result).toContain("January");
    expect(result).toContain("15");
    expect(result).toContain("2024");
  });
});

describe("formatRelativeTime", () => {
  it("shows 'just now' for recent times", () => {
    const result = formatRelativeTime(new Date());
    expect(result).toBe("just now");
  });

  it("shows minutes for recent past", () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const result = formatRelativeTime(fiveMinAgo);
    expect(result).toBe("5m ago");
  });
});
