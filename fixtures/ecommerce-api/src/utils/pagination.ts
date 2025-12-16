import type { PaginatedResponse, PaginationParams, SortParams } from "../types/common.js";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export function normalizePagination(params: Partial<PaginationParams>): PaginationParams {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, params.pageSize ?? DEFAULT_PAGE_SIZE));
  return { page, pageSize };
}

export function normalizeSort(params: Partial<SortParams>, allowedFields: string[], defaultField: string): SortParams {
  const sortBy = allowedFields.includes(params.sortBy ?? "") ? params.sortBy! : defaultField;
  const sortOrder = params.sortOrder === "desc" ? "desc" : "asc";
  return { sortBy, sortOrder };
}

export function paginate<T>(items: T[], params: PaginationParams): PaginatedResponse<T> {
  const total = items.length;
  const totalPages = Math.ceil(total / params.pageSize);
  const start = (params.page - 1) * params.pageSize;
  const data = items.slice(start, start + params.pageSize);

  return {
    data,
    total,
    page: params.page,
    pageSize: params.pageSize,
    totalPages,
    hasNextPage: params.page < totalPages,
    hasPreviousPage: params.page > 1,
  };
}

export function sortItems<T>(items: T[], sortBy: string, sortOrder: "asc" | "desc"): T[] {
  return [...items].sort((a, b) => {
    const aVal = (a as Record<string, unknown>)[sortBy];
    const bVal = (b as Record<string, unknown>)[sortBy];
    if (aVal === bVal) return 0;
    if (aVal === undefined || aVal === null) return 1;
    if (bVal === undefined || bVal === null) return -1;
    const cmp = aVal < bVal ? -1 : 1;
    return sortOrder === "desc" ? -cmp : cmp;
  });
}
