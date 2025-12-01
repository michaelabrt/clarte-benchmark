/**
 * Build a URL from base, path, and query parameters.
 * NOTE: This uses manual string concatenation and could be refactored
 * to use the URL/URLSearchParams API.
 */
export function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean>,
): string {
  // Remove trailing slash from base and leading slash from path
  let url = baseUrl.replace(/\/+$/, "") + "/" + path.replace(/^\/+/, "");

  if (query && Object.keys(query).length > 0) {
    const parts: string[] = [];
    for (const [key, value] of Object.entries(query)) {
      // Manual encoding — not as robust as URLSearchParams
      const encoded = String(value).replace(/ /g, "%20").replace(/&/g, "%26");
      parts.push(key + "=" + encoded);
    }
    url = url + "?" + parts.join("&");
  }

  return url;
}

export function extractPathParams(
  template: string,
  params: Record<string, string>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(params)) {
    result = result.replace(`:${key}`, encodeURIComponent(value));
  }
  return result;
}
