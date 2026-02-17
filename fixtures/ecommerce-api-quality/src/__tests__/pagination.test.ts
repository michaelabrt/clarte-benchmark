import { describe, it, expect } from "vitest";
import {
  normalizePagination,
  normalizeSort,
  paginate,
  sortItems,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from "../utils/pagination.js";

describe("normalizePagination", () => {
  it("uses defaults for missing params", () => {
    const result = normalizePagination({});
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it("clamps page to minimum 1", () => {
    expect(normalizePagination({ page: -5 }).page).toBe(1);
    expect(normalizePagination({ page: 0 }).page).toBe(1);
  });

  it("clamps pageSize to max", () => {
    expect(normalizePagination({ pageSize: 500 }).pageSize).toBe(MAX_PAGE_SIZE);
  });
});

describe("normalizeSort", () => {
  it("uses default field if invalid", () => {
    const result = normalizeSort({ sortBy: "invalid" }, ["name", "price"], "name");
    expect(result.sortBy).toBe("name");
  });

  it("defaults to asc", () => {
    const result = normalizeSort({}, ["name"], "name");
    expect(result.sortOrder).toBe("asc");
  });
});

describe("paginate", () => {
  const items = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `Item ${i}` }));

  it("returns first page", () => {
    const result = paginate(items, { page: 1, pageSize: 10 });
    expect(result.data).toHaveLength(10);
    expect(result.total).toBe(50);
    expect(result.totalPages).toBe(5);
    expect(result.hasNextPage).toBe(true);
    expect(result.hasPreviousPage).toBe(false);
  });

  it("returns last page", () => {
    const result = paginate(items, { page: 5, pageSize: 10 });
    expect(result.data).toHaveLength(10);
    expect(result.hasNextPage).toBe(false);
    expect(result.hasPreviousPage).toBe(true);
  });

  it("handles partial last page", () => {
    const result = paginate(items, { page: 3, pageSize: 20 });
    expect(result.data).toHaveLength(10);
    expect(result.totalPages).toBe(3);
  });
});

describe("sortItems", () => {
  const items = [
    { name: "Charlie", age: 30 },
    { name: "Alice", age: 25 },
    { name: "Bob", age: 35 },
  ];

  it("sorts ascending", () => {
    const sorted = sortItems(items, "name", "asc");
    expect(sorted[0]!.name).toBe("Alice");
    expect(sorted[2]!.name).toBe("Charlie");
  });

  it("sorts descending", () => {
    const sorted = sortItems(items, "age", "desc");
    expect(sorted[0]!.age).toBe(35);
    expect(sorted[2]!.age).toBe(25);
  });
});
