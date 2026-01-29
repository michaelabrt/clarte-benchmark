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
          pattern: "getOrderHistory|orderHistory|OrderHistory",
          shouldMatch: true,
          description: "Order service has history tracking",
        },
        description: "Order service has history tracking",
      },
      {
        type: "content-match",
        params: {
          path: "src/types/order.ts",
          pattern: "OrderHistoryEntry",
          shouldMatch: true,
          description: "OrderHistoryEntry type exists",
        },
        description: "OrderHistoryEntry type defined",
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
          pattern: "getOrderHistory|orderHistory|OrderHistory",
          shouldMatch: true,
          description: "Order service has history tracking",
        },
        description: "Order service has history tracking",
      },
      {
        type: "content-match",
        params: {
          path: "src/types/order.ts",
          pattern: "OrderHistoryEntry",
          shouldMatch: true,
          description: "OrderHistoryEntry type exists",
        },
        description: "OrderHistoryEntry type defined",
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

  // ── MCP-targeted tasks ──────────────────────────────────────────────
  // These tasks are designed to trigger MCP tool calls (blast_radius, test_map,
  // hidden_couplings, check_change) when the tools are available.

  // ── ecommerce-api:fix-cart-expiry ──
  // Bug: getOrCreateCart returns existing carts without cleaning up expired items.
  // Items added >24h ago should be removed when retrieving a cart.
  // MCP value: blast_radius on cart-service.ts, test_map for affected tests
  {
    id: "ecommerce-api:fix-cart-expiry",
    repoId: "ecommerce-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `The cart service has a bug where \`getOrCreateCart\` doesn't properly clean up expired items when creating a cart for a user who already has one. Items added more than 24 hours ago should be removed. Fix the bug and make sure all tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/cart-service.ts",
          pattern: "addedAt|24|expired|hours|filter",
          shouldMatch: true,
          description: "Cart service has item expiry logic",
        },
        description: "Cart service cleans up expired items",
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
    id: "ecommerce-api:fix-cart-expiry:opaque",
    repoId: "ecommerce-api",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `There's a bug where old items in the cart aren't being cleaned up. Items that were added more than 24 hours ago should be removed when the cart is retrieved. Fix it and make sure tests pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/cart-service.ts",
          pattern: "addedAt|24|expired|hours|filter",
          shouldMatch: true,
          description: "Cart service has item expiry logic",
        },
        description: "Cart service cleans up expired items",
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

  // ── ecommerce-api:add-order-receipt ──
  // Add a getOrderReceipt method to order-service that formats a receipt string.
  // MCP value: blast_radius on order-service.ts, hidden_couplings, test_map
  {
    id: "ecommerce-api:add-order-receipt",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add a \`getOrderReceipt(orderId: string)\` method to the order service that returns a formatted receipt string. The receipt should include: order number, date, each item (name, quantity, price), subtotal, discount (if any), tax, and total. Use the existing \`formatCurrency\` utility. Write tests for the new method. All existing tests must pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "getOrderReceipt|orderReceipt",
          shouldMatch: true,
          description: "Order service has receipt method",
        },
        description: "Order service has getOrderReceipt method",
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
    id: "ecommerce-api:add-order-receipt:opaque",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "opaque",
    prompt: `Add a receipt feature to the order service. It should format all order details into a readable receipt string. Write tests and make sure everything passes.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "getOrderReceipt|orderReceipt",
          shouldMatch: true,
          description: "Order service has receipt method",
        },
        description: "Order service has getOrderReceipt method",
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

  // ── ecommerce-api:add-order-notifications ──
  // Add notifications when order status changes. Creates a new dependency from
  // order-service to notification-service (exercises check_change).
  // MCP value: check_change validates the new import, blast_radius on order-service,
  // hidden_couplings reveals coupling patterns
  {
    id: "ecommerce-api:add-order-notifications",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "detailed",
    prompt: `Add order status notifications. When an order transitions to a new status via \`transitionOrder\`, send a notification to the user. Add a \`sendOrderStatusNotification(userId: string, orderId: string, oldStatus: OrderStatus, newStatus: OrderStatus)\` method to the notification service. The notification body should include the order ID and new status. Modify \`transitionOrder\` in the order service to call the notification service after a successful transition. Write tests for the notification integration. All existing tests must pass.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/notification-service.ts",
          pattern: "sendOrderStatusNotification|orderStatus|OrderStatus",
          shouldMatch: true,
          description: "Notification service has order status method",
        },
        description: "Notification service has order status notification method",
      },
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "notification|notif",
          shouldMatch: true,
          description: "Order service calls notification service",
        },
        description: "Order service integrates with notification service",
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
    id: "ecommerce-api:add-order-notifications:opaque",
    repoId: "ecommerce-api",
    category: "add-feature",
    difficulty: "hard",
    promptStyle: "opaque",
    prompt: `Orders should notify users when their status changes. Wire up the notification service to send notifications on order transitions. Write tests and make sure everything passes.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/notification-service.ts",
          pattern: "sendOrderStatusNotification|orderStatus|OrderStatus",
          shouldMatch: true,
          description: "Notification service has order status method",
        },
        description: "Notification service has order status notification method",
      },
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "notification|notif",
          shouldMatch: true,
          description: "Order service calls notification service",
        },
        description: "Order service integrates with notification service",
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
