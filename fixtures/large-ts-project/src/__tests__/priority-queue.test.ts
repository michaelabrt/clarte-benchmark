import { describe, it, expect } from "vitest";
import {
  PriorityQueue,
  taskPriorityToNumber,
} from "../utils/priority-queue.js";

describe("PriorityQueue", () => {
  it("should start empty", () => {
    const pq = new PriorityQueue<string>();
    expect(pq.isEmpty).toBe(true);
    expect(pq.size).toBe(0);
    expect(pq.dequeue()).toBeUndefined();
  });

  it("should enqueue and dequeue in priority order", () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue("low", 3);
    pq.enqueue("critical", 0);
    pq.enqueue("medium", 2);
    pq.enqueue("high", 1);

    expect(pq.size).toBe(4);
    expect(pq.dequeue()).toBe("critical");
    expect(pq.dequeue()).toBe("high");
    expect(pq.dequeue()).toBe("medium");
    expect(pq.dequeue()).toBe("low");
    expect(pq.isEmpty).toBe(true);
  });

  it("should peek without removing", () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue("first", 1);
    pq.enqueue("second", 2);

    expect(pq.peek()).toBe("first");
    expect(pq.peekPriority()).toBe(1);
    expect(pq.size).toBe(2);
  });

  it("should drain all items in order", () => {
    const pq = new PriorityQueue<number>();
    pq.enqueue(30, 3);
    pq.enqueue(10, 1);
    pq.enqueue(20, 2);

    const result = pq.drain();
    expect(result).toEqual([10, 20, 30]);
    expect(pq.isEmpty).toBe(true);
  });

  it("should initialize from an array", () => {
    const pq = new PriorityQueue<string>([
      { value: "c", priority: 3 },
      { value: "a", priority: 1 },
      { value: "b", priority: 2 },
    ]);

    expect(pq.size).toBe(3);
    expect(pq.dequeue()).toBe("a");
    expect(pq.dequeue()).toBe("b");
    expect(pq.dequeue()).toBe("c");
  });

  it("should update priority of an existing item", () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue("alpha", 5);
    pq.enqueue("beta", 3);

    const updated = pq.updatePriority((v) => v === "alpha", 1);
    expect(updated).toBe(true);
    expect(pq.dequeue()).toBe("alpha");
    expect(pq.dequeue()).toBe("beta");
  });

  it("should return false when updating a non-existent item", () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue("alpha", 1);

    const updated = pq.updatePriority((v) => v === "missing", 0);
    expect(updated).toBe(false);
  });

  it("should remove an item by predicate", () => {
    const pq = new PriorityQueue<string>();
    pq.enqueue("alpha", 1);
    pq.enqueue("beta", 2);
    pq.enqueue("gamma", 3);

    const removed = pq.remove((v) => v === "beta");
    expect(removed).toBe("beta");
    expect(pq.size).toBe(2);

    const remaining = pq.drain();
    expect(remaining).toEqual(["alpha", "gamma"]);
  });

  it("should clear all items", () => {
    const pq = new PriorityQueue<number>();
    pq.enqueue(1, 1);
    pq.enqueue(2, 2);
    pq.clear();
    expect(pq.isEmpty).toBe(true);
    expect(pq.size).toBe(0);
  });
});

describe("taskPriorityToNumber", () => {
  it("should map critical to 0", () => {
    expect(taskPriorityToNumber("critical")).toBe(0);
  });

  it("should map high to 1", () => {
    expect(taskPriorityToNumber("high")).toBe(1);
  });

  it("should map medium to 2", () => {
    expect(taskPriorityToNumber("medium")).toBe(2);
  });

  it("should map low to 3", () => {
    expect(taskPriorityToNumber("low")).toBe(3);
  });
});
