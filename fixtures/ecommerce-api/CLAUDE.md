# ecommerce-api

> **Keep this file up to date.** When you change the architecture, add a dependency, create a new pattern, or learn a gotcha, update this file in the same step. This is the source of truth for how the project works.
> **This file is your starting point.** Only read additional files when the task requires implementation details not captured here.

## What Is This

E-commerce API backend

## Tech Stack

- **Vitest** 3.0.0 (used in 9 files)
- **TypeScript**
- **npm** (package manager)

## Config Constraints

- **Must**: TypeScript strict mode — no implicit any, strict null checks
- **Must**: `noUncheckedIndexedAccess` — index access returns `T | undefined`
- **Target**: TypeScript target `ES2022`

## Working Guidelines

> Analysis-derived guidelines. Follow these when making changes.

- When modifying `src/types/common.ts` (Foundation, imported by 31 files), check dependents for breaking changes.
- When modifying `src/utils/validators.ts` (Foundation, imported by 4 files), check dependents for breaking changes.
- When modifying `src/utils/logger.ts` (Foundation, imported by 10 files), check dependents for breaking changes.
- `src/utils/logger.ts` is a structural chokepoint (separates 2 components). Refactor with extreme care.
- `src/services/product-service.ts` is a structural chokepoint (separates 2 components). Refactor with extreme care.
- `src/utils/validators.ts` is a structural chokepoint (separates 2 components). Refactor with extreme care.
- `src/middleware/validation.ts` (imported by 4 files) has no tests. Add test coverage before modifying.
- `src/utils/logger.ts` (imported by 10 files) has no tests. Add test coverage before modifying.
- `src/utils/validators.ts` is a Foundation file with medium complexity (11 exports, 87 lines). Read thoroughly before modifying; changes are likely to have non-obvious side effects.
- `src/middleware/validation.ts` is a Orchestrator file with medium complexity (5 exports, 61 lines). Read thoroughly before modifying; changes are likely to have non-obvious side effects.
- `src/middleware/validation.ts` has multiple risk factors (no tests, tightly coupled). Add tests and Consider extracting an interface.
- `src/services/payment-service.ts` has multiple risk factors (no tests, tightly coupled). Add tests and Consider extracting an interface.
- When modifying `src/types/common.ts`, also check: `src/types/cart.ts`, `src/services/cart-service.ts`, `src/types/product.ts`, `src/types/order.ts`.
- When modifying `src/utils/validators.ts`, also check: `src/utils/formatters.ts`, `src/utils/logger.ts`, `src/utils/crypto.ts`, `src/__tests__/validators.test.ts`.
- When modifying `src/utils/logger.ts`, also check: `src/services/cart-service.ts`, `src/utils/response.ts`, `src/services/order-service.ts`, `src/services/product-service.ts`.
- When modifying `src/middleware/validation.ts`, also check: `src/middleware/error-handler.ts`, `src/middleware/auth.ts`, `src/services/order-service.ts`, `src/controllers/order-controller.ts`.
- When modifying `src/services/order-service.ts`, also check: `src/services/product-service.ts`, `src/__tests__/order-service.test.ts`, `src/models/product-model.ts`, `src/services/analytics-service.ts`.

## Key Files

These are the most interconnected files. Read these first for architectural understanding.

| File | Imported By | Stability |
|------|-------------|-----------|
| `src/services/order-service.ts` (Orchestrator) | 2 files | stable |
| `src/types/common.ts` (Foundation) | 31 files | stable |
| `src/services/payment-service.ts` (Orchestrator) | 1 file | 87% unstable ⚠️ |
| `src/utils/validators.ts` (Foundation) | 4 files | stable |
| `src/middleware/validation.ts` (Orchestrator) | 4 files | stable |
| `src/__tests__/validators.test.ts` (Orchestrator) | 0 files | stable |
| `src/utils/logger.ts` (Foundation) | 10 files | stable |
| `src/services/user-service.ts` (Orchestrator) | 2 files | stable |

## Architecture

Dependency flow (foundational -> consumer):

`types` -> `utils` -> `config` -> `services`

Cross-layer edges: services -> types, services -> utils, utils -> types

## Inferred Conventions

- **Prefer**: camelCase for functions, PascalCase for types, camelCase for constants
- **Prefer**: In `src/types/`, use camelCase for files
- **Prefer**: In `src/utils/`, use camelCase for files
- **Prefer**: In `src/services/`, use kebab-case for files
- **Prefer**: In `src/models/`, use kebab-case for files
- **Prefer**: In `src/controllers/`, use kebab-case for files
- **Prefer**: Follow the `get` prefix convention for accessor functions (e.g., `getLogLevel`)
- **Prefer**: Use `is`/`has` prefixes for boolean-returning functions (e.g., `isValidEmail`)
- **Prefer**: Use `create`/`make` prefixes for factory functions (e.g., `createMoney`)
- **Prefer**: Named exports (no default exports)
- **Style**: Uses barrel files (2 index re-export files)

## Test Coverage Map

- **Must**: When modifying `src/services/order-service.ts`, run its tests: `src/__tests__/order-service.test.ts` (integration)
- **Must**: When modifying `src/utils/validators.ts`, run its tests: `src/__tests__/validators.test.ts` (unit)
- **Must**: When modifying `src/services/user-service.ts`, run its tests: `src/__tests__/user-service.test.ts` (unit)
- **Prefer**: Add tests for uncovered files: `src/middleware/error-handler.ts`, `src/middleware/validation.ts`, `src/models/base-model.ts`, `src/models/notification-model.ts`, `src/models/payment-model.ts`, `src/services/payment-service.ts`, `src/utils/cache.ts`, `src/utils/crypto.ts`, `src/utils/date.ts`, `src/utils/logger.ts`
  (1 more untested files)
- **Style**: Test convention: co-located .test files (`*.test.{ts,tsx,js,jsx}`)

## Project Structure

```
src/
  __tests__/
  config/
  services/
  types/
  utils/
```

## Dead Files

Files not imported by any other source file. Candidates for removal or missing entry points.

- `src/config/database.ts`
- `src/controllers/cart-controller.ts`
- `src/controllers/order-controller.ts`
- `src/controllers/payment-controller.ts`
- `src/controllers/product-controller.ts`
- `src/controllers/review-controller.ts`
- `src/controllers/user-controller.ts`
- `src/middleware/auth.ts`
- `src/middleware/logging.ts`
- `src/middleware/rate-limit.ts`
- `src/services/analytics-service.ts`
- `src/services/inventory-service.ts`
- `src/services/notification-service.ts`

## Cross-Cutting Files

These files are imported across multiple architectural layers. Changes here have wide blast radius.

| File | Imported By | Layers |
|------|------------|--------|
| `src/types/common.ts` | 22 files | services, types, utils |
| `src/types/user.ts` | 4 files | services, types, utils |

## Architectural Chokepoints

Files whose removal would disconnect parts of the codebase. Refactor with extreme care.

| File | Separates | Imported By |
|------|-----------|-------------|
| `src/utils/logger.ts` | 2 components | 10 files |
| `src/services/product-service.ts` | 2 components | 5 files |
| `src/utils/validators.ts` | 2 components | 4 files |
| `src/utils/formatters.ts` | 2 components | 2 files |
| `src/utils/pagination.ts` | 2 components | 2 files |

## Tight Coupling

File pairs where one file imports many named exports from another, indicating strong coupling. Consider an intermediate interface if refactoring.

- `src/__tests__/validators.test.ts` imports 10 names from `src/utils/validators.ts`
- `src/__tests__/formatters.test.ts` imports 7 names from `src/utils/formatters.ts`
- `src/services/review-service.ts` imports 7 names from `src/types/review.ts`
- `src/__tests__/pagination.test.ts` imports 6 names from `src/utils/pagination.ts`
- `src/middleware/validation.ts` imports 6 names from `src/utils/validators.ts`
- `src/services/order-service.ts` imports 6 names from `src/types/order.ts`
- `src/services/payment-service.ts` imports 6 names from `src/types/payment.ts`
- `src/services/notification-service.ts` imports 5 names from `src/types/notification.ts`

## Key Patterns

- angular commit style

## Development

```bash
npm install
```

```bash
npm run test
```
