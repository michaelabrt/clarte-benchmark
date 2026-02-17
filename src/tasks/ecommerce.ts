import type { TaskDefinition } from "../types.js";

export const ECOMMERCE_TASKS: TaskDefinition[] = [
  // ── ecommerce-api:fix-order-tax ──
  // Bug: tax is calculated on subtotal instead of (subtotal - discount)
  // Sections that help: working-guidelines (co-change partners), test-mapping, key-files
  {
    id: "ecommerce-api:fix-order-tax",
    repoId: "ecommerce-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `There is a tax calculation bug in the order service. When a discount is applied to an order, the tax amount is incorrect because it's being calculated on the wrong base amount.

Find and fix the bug in the order service so that tax is calculated on the discounted subtotal (subtotal - discount), not the raw subtotal.

After fixing, ensure all existing tests still pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "subtotal\\.amount\\s*-\\s*\\(?discount|discounted\\w*\\s*\\*\\s*TAX_RATE",
          shouldMatch: true,
          description: "Tax calculated on discounted amount",
        },
        description: "Tax is calculated on (subtotal - discount)",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after the fix",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "ecommerce-api:fix-order-tax:opaque",
    repoId: "ecommerce-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There's a bug with how taxes are calculated on discounted orders. Find and fix it. Make sure all tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "subtotal\\.amount\\s*-\\s*\\(?discount|discounted\\w*\\s*\\*\\s*TAX_RATE",
          shouldMatch: true,
          description: "Tax calculated on discounted amount",
        },
        description: "Tax is calculated on (subtotal - discount)",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass after the fix",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── ecommerce-api:test-payment-service ──
  // Sections that help: test-mapping (shows untested files), conventions, tight-coupling
  {
    id: "ecommerce-api:test-payment-service",
    repoId: "ecommerce-api",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `The payment service (\`src/services/payment-service.ts\`) has no tests.

Write comprehensive tests in \`src/__tests__/payment-service.test.ts\` covering:
- Processing a payment (success case)
- Handling payment failure
- Refunding a payment
- Getting payment status
- Edge cases (invalid amounts, already refunded payments)

Follow the existing test patterns in the project. All tests must pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/payment-service.test.ts" },
        description: "Payment service test file exists",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 82 },
        description: "At least 5 new tests written (77 existing + 5)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "ecommerce-api:test-payment-service:opaque",
    repoId: "ecommerce-api",
    category: "test-writing",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `The payment service needs tests. Write a comprehensive test file for it. Follow existing test patterns and make sure everything passes.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/payment-service.test.ts" },
        description: "Payment service test file exists",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 82 },
        description: "At least 5 new tests written (77 existing + 5)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── ecommerce-api:add-product-search ──
  // Sections that help: architecture (layer flow), key-files, conventions
  {
    id: "ecommerce-api:add-product-search",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add full-text search to the product service.

Requirements:
- Add a \`searchProducts(query: string, options?: { category?: string; minPrice?: number; maxPrice?: number })\` method to \`ProductService\`
- Search should match against product name and description (case-insensitive)
- Support filtering by category, min/max price
- Return results sorted by relevance (name match > description match)
- Write tests for the new functionality
- All existing tests must still pass`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/product-service.ts",
          pattern: "searchProducts",
          shouldMatch: true,
          description: "Product service has search method",
        },
        description: "Product service has searchProducts method",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 80 },
        description: "At least 3 new tests written (77 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "ecommerce-api:add-product-search:opaque",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `Products need a search feature. Add a method to search products by text with optional filters. Write tests and make sure everything passes.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/product-service.ts",
          pattern: "searchProducts",
          shouldMatch: true,
          description: "Product service has search method",
        },
        description: "Product service has searchProducts method",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 80 },
        description: "At least 3 new tests written (77 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── ecommerce-api:add-order-history ──
  // Requires understanding cross-cutting concerns and architecture layers
  // Sections that help: architecture, cross-cutting, chokepoints, working-guidelines
  {
    id: "ecommerce-api:add-order-history",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "detailed",
    prompt: `Add order history tracking to the order service.

Requirements:
- Add a \`getOrderHistory(orderId: string)\` method that returns an array of status transitions
- Each history entry should include: \`{ fromStatus: OrderStatus | null; toStatus: OrderStatus; timestamp: Date; note?: string }\`
- Modify \`updateOrderStatus\` to automatically record transitions
- The first entry (order creation) should have \`fromStatus: null\`
- Add a \`OrderHistoryEntry\` type to the order types
- Write tests for the new functionality
- All existing tests must still pass`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "getOrderHistory|orderHistory|OrderHistory|statusTransition|StatusTransition|statusHistory|StatusHistory",
          shouldMatch: true,
          description: "Order service has history tracking",
        },
        description: "Order service has history tracking",
      },
      {
        type: "glob-content-match",
        params: {
          glob: "src/**/*.ts",
          pattern: "OrderHistoryEntry|OrderStatusTransition|StatusTransition|HistoryEntry|StatusHistory|StatusLog|TransitionRecord",
          shouldMatch: true,
          description: "Order history/transition type defined somewhere in src",
        },
        description: "Order history/transition type defined",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 80 },
        description: "At least 3 new tests written (77 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "ecommerce-api:add-order-history:opaque",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "opaque",
    prompt: `Orders need a history of status transitions. Add tracking so each status change is recorded with timestamps. Write tests and make sure everything passes.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "getOrderHistory|orderHistory|OrderHistory|statusTransition|StatusTransition|statusHistory|StatusHistory",
          shouldMatch: true,
          description: "Order service has history tracking",
        },
        description: "Order service has history tracking",
      },
      {
        type: "glob-content-match",
        params: {
          glob: "src/**/*.ts",
          pattern: "OrderHistoryEntry|OrderStatusTransition|StatusTransition|HistoryEntry|StatusHistory|StatusLog|TransitionRecord",
          shouldMatch: true,
          description: "Order history/transition type defined somewhere in src",
        },
        description: "Order history/transition type defined",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 80 },
        description: "At least 3 new tests written (77 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── ecommerce-api:test-middleware-validation ──
  // Sections that help: test-mapping (explicitly lists untested files), working-guidelines (risk factors)
  {
    id: "ecommerce-api:test-middleware-validation",
    repoId: "ecommerce-api",
    category: "test-writing",
    difficulty: "easy",
    promptStyle: "detailed",
    prompt: `The validation middleware (\`src/middleware/validation.ts\`) has no tests.

Write tests in \`src/__tests__/validation.test.ts\` covering:
- \`validateCreateUser\`: valid input, missing required fields, invalid email
- \`validateCreateOrder\`: valid input, empty items array, negative quantities
- \`validateCreateReview\`: valid input, invalid rating (out of range)
- \`validatePayment\`: valid input, invalid payment method, negative amount

Follow the existing test patterns. All tests must pass.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/validation.test.ts" },
        description: "Validation middleware test file exists",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 85 },
        description: "At least 8 new tests written (77 existing + 8)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "ecommerce-api:test-middleware-validation:opaque",
    repoId: "ecommerce-api",
    category: "test-writing",
    difficulty: "easy",
    promptStyle: "opaque",
    prompt: `The validation middleware has no tests. Write comprehensive tests for it. Make sure everything passes.`,
    evaluators: [
      {
        type: "file-exists",
        params: { path: "src/__tests__/validation.test.ts" },
        description: "Validation middleware test file exists",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 85 },
        description: "At least 8 new tests written (77 existing + 8)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },

  // ── ecommerce-api:add-inventory-check ──
  // Requires understanding service layer interactions and architecture flow
  // Sections that help: architecture, key-files, dead-files (inventory-service is dead)
  {
    id: "ecommerce-api:add-inventory-check",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "detailed",
    prompt: `Add inventory checking to the order creation flow.

Requirements:
- Modify \`OrderService.createOrder\` to check product stock before creating an order
- Use the existing \`ProductService\` to look up product stock levels
- If any item in the order has insufficient stock, throw an error with details about which items are out of stock
- After successful order creation, reduce the stock of each ordered product
- Add an \`InsufficientStockError\` type
- Write tests for the inventory checking behavior
- All existing tests must still pass`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "stock|inventory|InsufficientStock",
          shouldMatch: true,
          description: "Order service checks inventory",
        },
        description: "Order service has inventory checking",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 80 },
        description: "At least 3 new tests written (77 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
  {
    id: "ecommerce-api:add-inventory-check:opaque",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "opaque",
    prompt: `Orders should check that products have enough stock before being placed. Add inventory validation to the order flow. Write tests and make sure everything passes.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "stock|inventory|InsufficientStock",
          shouldMatch: true,
          description: "Order service checks inventory",
        },
        description: "Order service has inventory checking",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 80 },
        description: "At least 3 new tests written (77 existing + 3)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
    ],
  },
];
