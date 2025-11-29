import type { PaginationResult, DateFormatOptions } from "./types.js";

/**
 * Paginate an array of items.
 */
export function paginate<T>(
  items: T[],
  page: number,
  pageSize: number,
): PaginationResult<T> {
  const totalPages = Math.ceil(items.length / pageSize);
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const pageItems = items.slice(start, end);

  return {
    items: pageItems,
    page,
    totalPages,
    totalItems: items.length,
    hasNext: page < totalPages,
    hasPrevious: page > 1,
  };
}

/**
 * Format a date into a human-readable string.
 */
export function formatDate(
  date: Date,
  options: DateFormatOptions = {},
): string {
  const { includeTime = false, relative = false } = options;

  if (relative) {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
    if (diffHours > 0)
      return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
    if (diffMins > 0)
      return `${diffMins} minute${diffMins === 1 ? "" : "s"} ago`;
    return "just now";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  let result = `${year}-${month}-${day}`;
  if (includeTime) {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    result += ` ${hours}:${minutes}`;
  }

  return result;
}

/**
 * Capitalize the first letter of a string.
 */
export function capitalize(str: string): string {
  if (str.length === 0) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Truncate a string to a maximum length, adding an ellipsis if truncated.
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + "...";
}
