/**
 * Slug generation utilities for URL-friendly identifiers.
 */

/**
 * Convert a string into a URL-friendly slug.
 *
 * Rules:
 * - Lowercase
 * - Replace spaces and underscores with hyphens
 * - Remove non-alphanumeric characters (except hyphens)
 * - Collapse consecutive hyphens
 * - Trim leading/trailing hyphens
 */
export function generateSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

/**
 * Generate a unique slug by appending a numeric suffix if the base
 * slug already exists in the provided set.
 */
export function generateUniqueSlug(
  input: string,
  existingSlugs: Set<string>,
): string {
  const base = generateSlug(input);

  if (base.length === 0) {
    return "untitled";
  }

  if (!existingSlugs.has(base)) {
    return base;
  }

  let counter = 2;
  while (existingSlugs.has(`${base}-${counter}`)) {
    counter++;
  }

  return `${base}-${counter}`;
}

/**
 * Validate that a string is a valid slug format.
 */
export function isValidSlug(slug: string): boolean {
  if (slug.length === 0 || slug.length > 100) return false;
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

/**
 * Truncate a slug to a maximum length, ensuring it does not end
 * with a hyphen or break in the middle of a word.
 */
export function truncateSlug(slug: string, maxLength: number): string {
  if (slug.length <= maxLength) return slug;

  let truncated = slug.slice(0, maxLength);

  // Do not break in the middle; find the last hyphen
  const lastHyphen = truncated.lastIndexOf("-");
  if (lastHyphen > 0) {
    truncated = truncated.slice(0, lastHyphen);
  }

  // Remove any trailing hyphens
  return truncated.replace(/-+$/, "");
}

/**
 * Extract the base part and optional numeric suffix from a slug.
 * e.g., "my-project-3" -> { base: "my-project", suffix: 3 }
 */
export function parseSlugSuffix(slug: string): {
  base: string;
  suffix: number | null;
} {
  const match = slug.match(/^(.+)-(\d+)$/);
  if (match && match[1] && match[2]) {
    return { base: match[1], suffix: parseInt(match[2], 10) };
  }
  return { base: slug, suffix: null };
}
