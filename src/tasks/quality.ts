import type { TaskDefinition } from "../types.js";

export const QUALITY_TASKS: TaskDefinition[] = [
  // ── Task A: cancel-refund ──
  // Cross-service: order -> payment (refund on cancellation)
  // Hidden tests verify: refund happens, no-payment edge case, refund amount correctness
  {
    id: "ecommerce-api-quality:cancel-refund",
    repoId: "ecommerce-api-quality",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `When an order with a processed payment is cancelled, the payment should be automatically refunded. Modify the cancelOrder method to handle this.

Add the necessary integration between OrderService and PaymentService so that cancelling an order automatically refunds any completed payment for that order.

Write tests for the new behavior.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "refund|paymentService|PaymentService",
          shouldMatch: true,
          description: "Order service integrates with payment service",
        },
        description: "Order service references payment/refund",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All existing tests pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
      {
        type: "hidden-test-pass",
        params: {
          testFiles: [
            "fixtures/ecommerce-api-quality-hidden/task-a-cancel-refund.test.ts",
          ],
          command: "npx vitest run",
          description: "Hidden behavioral tests for cancel-refund",
        },
        description: "Hidden tests: cancel-refund behavioral correctness",
      },
    ],
  },

  // ── Task B: fix-tax-quality ──
  // Bug fix with hidden cross-service verification
  // Hidden tests verify: precise numeric values, payment consistency, analytics consistency
  {
    id: "ecommerce-api-quality:fix-tax-quality",
    repoId: "ecommerce-api-quality",
    category: "bug-fix",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `There's a tax calculation bug in the order service. When a discount is applied, tax is calculated on the full subtotal instead of the discounted amount.

Fix the bug and update tests to verify the correct behavior.`,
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
        description: "All existing tests pass",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
      {
        type: "hidden-test-pass",
        params: {
          testFiles: [
            "fixtures/ecommerce-api-quality-hidden/task-b-tax-quality.test.ts",
          ],
          command: "npx vitest run",
          description: "Hidden behavioral tests for tax quality",
        },
        description: "Hidden tests: tax calculation behavioral correctness",
      },
    ],
  },

  // ── Task C: bulk-discount ──
  // New feature with hidden cross-service verification
  // Hidden tests verify: exact calculations, stacking with codes, payment/analytics consistency
  {
    id: "ecommerce-api-quality:bulk-discount",
    repoId: "ecommerce-api-quality",
    category: "add-feature",
    difficulty: "medium",
    promptStyle: "detailed",
    prompt: `Add a bulk quantity discount: when the total number of items in an order is 5 or more, apply a 10% discount on the subtotal. This should be applied before tax calculation and before any discount codes.

Write tests for the new feature.`,
    evaluators: [
      {
        type: "content-match",
        params: {
          path: "src/services/order-service.ts",
          pattern: "bulk|quantity.*discount|BULK",
          shouldMatch: true,
          description: "Order service has bulk/quantity discount logic",
        },
        description: "Order service contains bulk discount logic",
      },
      {
        type: "test-pass",
        params: { command: "npx vitest run" },
        description: "All existing tests pass",
      },
      {
        type: "test-count",
        params: { command: "npx vitest run", minimum: 79 },
        description: "At least 2 new tests written (77 existing + 2)",
      },
      {
        type: "typecheck",
        params: { command: "npx tsc --noEmit" },
        description: "Project type-checks cleanly",
      },
      {
        type: "hidden-test-pass",
        params: {
          testFiles: [
            "fixtures/ecommerce-api-quality-hidden/task-c-bulk-discount.test.ts",
          ],
          command: "npx vitest run",
          description: "Hidden behavioral tests for bulk discount",
        },
        description: "Hidden tests: bulk discount behavioral correctness",
      },
    ],
  },
];
