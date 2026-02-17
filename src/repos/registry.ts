import type { RepoDefinition } from "../types.js";

export const REPOS: RepoDefinition[] = [
  {
    id: "medium-ts-api",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/medium-ts-api",
    language: "typescript",
    setupCommand: "npm ci",
  },
  {
    id: "large-ts-project",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/large-ts-project",
    language: "typescript",
    setupCommand: "npm ci",
  },
  {
    id: "picocolors",
    gitUrl: "https://github.com/alexeyraspopov/picocolors.git",
    pinnedCommit: "7249f8c5d4825550f70bc1ea98652639933d3bbd",
    fixturePath: null,
    language: "javascript",
    setupCommand: "npm ci",
  },
  {
    id: "zod",
    gitUrl: "https://github.com/colinhacks/zod.git",
    pinnedCommit: "c7805073fef5b6b8857307c3d4b3597a70613bc2",
    fixturePath: null,
    language: "typescript",
    setupCommand: "pnpm install",
  },
  {
    id: "ecommerce-api",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/ecommerce-api",
    language: "typescript",
    setupCommand: "npm ci",
  },
  {
    id: "ecommerce-api-quality",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/ecommerce-api-quality",
    language: "typescript",
    setupCommand: "npm ci",
  },
  {
    id: "nestjs-api",
    gitUrl: null,
    pinnedCommit: null,
    fixturePath: "fixtures/nestjs-api",
    language: "typescript",
    setupCommand: "npm ci",
  },
];

export function getRepo(id: string): RepoDefinition | undefined {
  return REPOS.find((r) => r.id === id);
}
