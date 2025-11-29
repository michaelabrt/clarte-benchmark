import { describe, it, expect } from "vitest";
import { paginate, capitalize, truncate } from "../utils.js";

describe("paginate", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

  it("returns the correct page of items", () => {
    const result = paginate(items, 1, 5);
    expect(result.items).toEqual([1, 2, 3, 4, 5]);
    expect(result.page).toBe(1);
  });

  it("returns the second page", () => {
    const result = paginate(items, 2, 5);
    expect(result.items).toEqual([6, 7, 8, 9, 10]);
  });

  it("calculates totalPages correctly when items don't divide evenly", () => {
    // 11 items / 5 per page should be 3 pages, not 2
    const result = paginate(items, 1, 5);
    expect(result.totalPages).toBe(3);
  });

  it("reports hasNext and hasPrevious", () => {
    const first = paginate(items, 1, 5);
    expect(first.hasPrevious).toBe(false);
    expect(first.hasNext).toBe(true);

    const second = paginate(items, 2, 5);
    expect(second.hasPrevious).toBe(true);
  });
});

describe("capitalize", () => {
  it("capitalizes the first letter", () => {
    expect(capitalize("hello")).toBe("Hello");
  });

  it("handles empty string", () => {
    expect(capitalize("")).toBe("");
  });

  it("handles already capitalized", () => {
    expect(capitalize("Hello")).toBe("Hello");
  });
});

describe("truncate", () => {
  it("returns the string unchanged if within limit", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });

  it("truncates with ellipsis", () => {
    expect(truncate("hello world", 8)).toBe("hello...");
  });

  it("handles exact length", () => {
    expect(truncate("hello", 5)).toBe("hello");
  });
});
