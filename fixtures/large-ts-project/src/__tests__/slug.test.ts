import { describe, it, expect } from "vitest";
import {
  generateSlug,
  generateUniqueSlug,
  isValidSlug,
  truncateSlug,
  parseSlugSuffix,
} from "../utils/slug.js";

describe("generateSlug", () => {
  it("should lowercase and hyphenate spaces", () => {
    expect(generateSlug("My Cool Project")).toBe("my-cool-project");
  });

  it("should remove special characters", () => {
    expect(generateSlug("Hello! @World #2024")).toBe("hello-world-2024");
  });

  it("should collapse consecutive hyphens", () => {
    expect(generateSlug("a---b---c")).toBe("a-b-c");
  });

  it("should trim leading and trailing hyphens", () => {
    expect(generateSlug("--hello--")).toBe("hello");
  });

  it("should handle underscores as hyphens", () => {
    expect(generateSlug("some_project_name")).toBe("some-project-name");
  });
});

describe("generateUniqueSlug", () => {
  it("should return the base slug if not taken", () => {
    const slug = generateUniqueSlug("My Project", new Set());
    expect(slug).toBe("my-project");
  });

  it("should append a suffix if the slug is taken", () => {
    const existing = new Set(["my-project"]);
    const slug = generateUniqueSlug("My Project", existing);
    expect(slug).toBe("my-project-2");
  });

  it("should increment suffix until a unique slug is found", () => {
    const existing = new Set(["my-project", "my-project-2", "my-project-3"]);
    const slug = generateUniqueSlug("My Project", existing);
    expect(slug).toBe("my-project-4");
  });

  it("should return 'untitled' for an empty input", () => {
    const slug = generateUniqueSlug("", new Set());
    expect(slug).toBe("untitled");
  });
});

describe("isValidSlug", () => {
  it("should accept valid slugs", () => {
    expect(isValidSlug("my-project")).toBe(true);
    expect(isValidSlug("a")).toBe(true);
    expect(isValidSlug("project-123")).toBe(true);
  });

  it("should reject invalid slugs", () => {
    expect(isValidSlug("")).toBe(false);
    expect(isValidSlug("My Project")).toBe(false);
    expect(isValidSlug("-leading-hyphen")).toBe(false);
    expect(isValidSlug("trailing-")).toBe(false);
    expect(isValidSlug("double--hyphen")).toBe(false);
  });
});

describe("truncateSlug", () => {
  it("should not truncate short slugs", () => {
    expect(truncateSlug("short", 20)).toBe("short");
  });

  it("should truncate at the last word boundary", () => {
    expect(truncateSlug("my-very-long-project-name", 15)).toBe(
      "my-very-long",
    );
  });
});

describe("parseSlugSuffix", () => {
  it("should parse a slug with a numeric suffix", () => {
    const result = parseSlugSuffix("my-project-3");
    expect(result).toEqual({ base: "my-project", suffix: 3 });
  });

  it("should return null suffix for slugs without one", () => {
    const result = parseSlugSuffix("my-project");
    expect(result).toEqual({ base: "my-project", suffix: null });
  });
});
