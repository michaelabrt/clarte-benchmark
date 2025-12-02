import type { RepoDefinition } from "../types.js";

export const REPOS: RepoDefinition[] = [
  {
    id: "tiny-ts-app",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/tiny-ts-app",
    language: "typescript",
    setupCommand: "npm install",
  },
  {
    id: "medium-ts-api",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/medium-ts-api",
    language: "typescript",
    setupCommand: "npm install",
  },
  {
    id: "picocolors",
    gitUrl: "https://github.com/alexeyraspopov/picocolors.git",
    pinnedCommit: "7249f8c5d4825550f70bc1ea98652639933d3bbd",
    fixturePath: null,
    language: "javascript",
    setupCommand: "npm install",
  },
];

export function getRepo(id: string): RepoDefinition | undefined {
  return REPOS.find((r) => r.id === id);
}
