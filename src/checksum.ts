import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import fg from "fast-glob";

/**
 * Compute a deterministic SHA-256 checksum over all source files in a fixture.
 * Files are sorted by path for determinism, and non-source files
 * (node_modules, lock files, dist) are excluded.
 */
export async function computeFixtureChecksum(fixturePath: string): Promise<string> {
  const absPath = resolve(fixturePath);
  const files = await fg("**/*.{ts,tsx,js,jsx,json}", {
    cwd: absPath,
    ignore: ["**/node_modules/**", "**/dist/**", "package-lock.json"],
    absolute: true,
  });

  files.sort();

  const hash = createHash("sha256");
  for (const file of files) {
    const content = await readFile(file, "utf-8");
    // Include relative path in hash so renames are detected
    const relPath = file.slice(absPath.length + 1);
    hash.update(relPath);
    hash.update(content);
  }

  return hash.digest("hex");
}
