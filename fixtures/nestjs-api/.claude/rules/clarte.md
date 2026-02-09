# nestjs-api

> **Keep this file up to date.** When you change the architecture, add a dependency, create a new pattern, or learn a gotcha, update this file in the same step. This is the source of truth for how the project works.
> **This file is your starting point.** Only read additional files when the task requires implementation details not captured here.

## Tech Stack

- **NestJS** 10.0.0 (config-only)
- **Vitest** 3.0.0 (used in 3 files)
- **TypeScript**
- **npm** (package manager)

## Config Constraints

- **Must**: TypeScript strict mode — no implicit any, strict null checks
- **Target**: TypeScript target `ES2022`

## Working Guidelines

> Analysis-derived guidelines. Follow these when making changes.

- When modifying `src/users/users.repository.ts` (Foundation, imported by 3 files), check dependents for breaking changes.
- When modifying `src/shared/types.ts` (Foundation, imported by 5 files), check dependents for breaking changes.
- When modifying `src/users/users.repository.ts`, note that 5 files transitively depend on it -- API changes will cascade to all upstream dependents.
- When modifying `src/users/users.service.ts`, note that 4 files transitively depend on it -- API changes will cascade to all upstream dependents.
- When modifying `src/auth/auth.guard.ts`, note that 4 files transitively depend on it -- API changes will cascade to all upstream dependents.
- `src/auth/auth.guard.ts` (imported by 2 files) has no tests. Add test coverage before modifying.
- When modifying `src/users/users.repository.ts`, also check: `src/__tests__/users.service.test.ts`, `src/users/users.module.ts`, `src/users/users.controller.ts`, `src/users/users.service.ts`.
- When modifying `src/users/users.service.ts`, also check: `src/users/users.controller.ts`, `src/__tests__/users.service.test.ts`, `src/users/users.module.ts`, `src/users/users.repository.ts`.
- When modifying `src/shared/types.ts`, also check: `src/__tests__/users.service.test.ts`, `src/shared/utils.ts`, `src/users/users.controller.ts`, `src/auth/auth.guard.ts`.
- When modifying `src/users/users.controller.ts`, also check: `src/users/users.module.ts`, `src/users/users.service.ts`, `src/auth/auth.guard.ts`, `src/__tests__/users.service.test.ts`.
- When modifying `src/auth/auth.guard.ts`, also check: `src/auth/auth.module.ts`, `src/auth/auth.service.ts`, `src/__tests__/auth.service.test.ts`, `src/app.module.ts`.
- `src/users/users.module.ts` is a flow bottleneck (many import paths pass through it). Consider splitting if it grows further.

## Key Files

These are the most interconnected files. Read these first for architectural understanding.

| File | Imported By | Stability |
|------|-------------|-----------|
| `src/__tests__/users.service.test.ts` (Orchestrator) | 0 files | stable |
| `src/users/users.repository.ts` (Foundation) | 3 files | stable |
| `src/users/users.service.ts` (Bridge) | 3 files | stable |
| `src/shared/types.ts` (Foundation) | 5 files | stable |
| `src/users/users.module.ts` (Orchestrator) | 1 file | stable |
| `src/users/users.controller.ts` | 1 file | stable |
| `src/auth/auth.guard.ts` | 2 files | stable |
| `src/auth/auth.module.ts` | 1 file | stable |

## Framework Conventions

### NestJS

- **Modules** organize the app into cohesive blocks; every feature gets a module
- **Controllers** handle HTTP requests (decorators: `@Get()`, `@Post()`, etc.)
- **Providers** (services) hold business logic, injected via constructor DI
- **Guards** for auth (`@UseGuards()`), **Pipes** for validation (`@UsePipes()`)
- **Interceptors** for response transformation, logging, caching
- DTOs with `class-validator` decorators for request validation
- Use `@Injectable()` on all services/providers


## Inferred Conventions

- **Prefer**: camelCase for functions, PascalCase for types, camelCase for files
- **Prefer**: Named exports (no default exports)
- **Style**: Import ordering: external-first

## Code Snapshot

<!-- CODE SNAPSHOT (auto-generated, update when types/stores/services change) -->

### Core Types

```ts
export interface User {  // imported by 5 files
  id: string;
  name: string;
  email: string;
}

export class NotFoundError extends Error {  // imported by 5 files
  constructor(public readonly id: string) {
    super(`Resource not found: ${id}`);
    this.name = "NotFoundError";
  }
}

@Injectable()  // imported by 3 files
export class UsersRepository {
  private readonly users: Map<string, User> = new Map();

  findById(id: string): User | undefined {
    return this.users.get(id);
  }

  findAll(): User[] {
    return Array.from(this.users.values());
  }

  save(data: Omit<User, "id">): User {
    const user: User = { ...data, id: generateId() };
    this.users.set(user.id, user);
    return user;
  }

  delete(id: string): boolean {
    return this.users.delete(id);
  }
}

@Injectable()  // imported by 3 files
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  createUser(name: string, email: string): User {
    return this.repo.save({ name, email });
  }

  getUser(id: string): User {
    const user = this.repo.findById(id);
    // BUG: missing guard - should throw NotFoundError when user is undefined
    return user as User;
  }

  listUsers(): User[] {
    return this.repo.findAll();
  }

  deleteUser(id: string): void {
    const deleted = this.repo.delete(id);
    if (!deleted) {
      throw new NotFoundError(id);
    }
  }
}

@Injectable()
export class AuthGuard {
  constructor(private readonly authService: AuthService) {}

  canActivate(token: string): boolean {
    return this.authService.validateUser(token);
  }
}

@UseGuards(AuthGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  listUsers(): User[] {
    return this.usersService.listUsers();
  }

  @Get(":id")
  getUser(@Param("id") id: string): User {
    return this.usersService.getUser(id);
  }

  @Post()
  createUser(@Body() body: { name: string; email: string }): User {
    return this.usersService.createUser(body.name, body.email);
  }

  @Delete(":id")
  deleteUser(@Param("id") id: string): { success: boolean } {
    this.usersService.deleteUser(id);
    return { success: true };
  }
}

@Injectable()  // imported by 3 files
export class AuthService {
  validateUser(token: string): boolean {
    // BUG: should be token.startsWith("Bearer ")
    return token === "Bearer";
  }

  generateToken(userId: string): string {
    return `Bearer ${userId}-${Math.random().toString(36).slice(2, 11)}`;
  }
}

@Module({
  providers: [AuthService, AuthGuard],
  exports: [AuthGuard],
})
export class AuthModule {}

@Injectable()
export class AppService {
  getHealth(): { status: string } {
    return { status: "ok" };
  }
}

@Module({
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService],
})
export class UsersModule {}
```

### Key Functions

```ts
export function generateId(): string
```

<!-- /CODE SNAPSHOT -->

## Test Coverage Map

- **Must**: When modifying `src/shared/types.ts`, run its tests: `src/__tests__/users.service.test.ts` (integration)
- **Must**: When modifying `src/users/users.repository.ts`, run its tests: `src/__tests__/users.service.test.ts` (integration)
- **Must**: When modifying `src/users/users.service.ts`, run its tests: `src/__tests__/users.service.test.ts` (integration)
- **Must**: When modifying `src/auth/auth.service.ts`, run its tests: `src/__tests__/auth.service.test.ts` (unit)
- **Prefer**: Add tests for uncovered files: `src/auth/auth.guard.ts`, `src/app.service.ts`, `src/auth/auth.module.ts`, `src/shared/utils.ts`, `src/users/users.controller.ts`, `src/users/users.module.ts`
- **Prefer**: Follow existing test patterns in `src/__tests__/users.service.test.ts` (most comprehensive test file)
- **Style**: Test convention: co-located .test files (`*.test.{ts,tsx,js,jsx}`)

## Project Structure

```
src/
  __tests__/
```

## Dead Files

Files not imported by any other source file. Candidates for removal or missing entry points.

- `src/app.module.ts`

## Architectural Chokepoints

Files that bridge many upstream dependents to downstream dependencies. Changes to their exports will cascade.

| File | Upstream (dependents) | Downstream (deps) |
|------|-----------------------|-------------------|
| `src/users/users.repository.ts` | 5 files | 2 files |
| `src/users/users.service.ts` | 4 files | 3 files |
| `src/auth/auth.guard.ts` | 4 files | 1 files |

## Development

```bash
npm install
```

```bash
npm run test
```

After significant changes, use `/check` to verify no architectural regressions.

<!-- clarte: generated 2026-03-03T18:00:18Z. Run npx clarte to regenerate. -->
