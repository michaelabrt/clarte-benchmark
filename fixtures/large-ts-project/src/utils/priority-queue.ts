/**
 * A generic min-heap-based priority queue.
 *
 * Elements with a lower numeric priority value are dequeued first.
 * Supports O(log n) insert and O(log n) extract-min.
 */

export interface PriorityQueueItem<T> {
  value: T;
  priority: number;
}

export class PriorityQueue<T> {
  private heap: PriorityQueueItem<T>[] = [];

  constructor(items?: PriorityQueueItem<T>[]) {
    if (items) {
      this.heap = [...items];
      this.buildHeap();
    }
  }

  /**
   * Return the number of items in the queue.
   */
  get size(): number {
    return this.heap.length;
  }

  /**
   * Return true if the queue is empty.
   */
  get isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /**
   * Insert an item with the given priority.
   */
  enqueue(value: T, priority: number): void {
    this.heap.push({ value, priority });
    this.bubbleUp(this.heap.length - 1);
  }

  /**
   * Remove and return the item with the lowest priority value.
   * Returns undefined if the queue is empty.
   */
  dequeue(): T | undefined {
    if (this.heap.length === 0) return undefined;

    const min = this.heap[0];
    const last = this.heap.pop();

    if (this.heap.length > 0 && last !== undefined) {
      this.heap[0] = last;
      this.sinkDown(0);
    }

    return min?.value;
  }

  /**
   * Return the item with the lowest priority value without removing it.
   * Returns undefined if the queue is empty.
   */
  peek(): T | undefined {
    return this.heap[0]?.value;
  }

  /**
   * Return the priority of the front item, or undefined if empty.
   */
  peekPriority(): number | undefined {
    return this.heap[0]?.priority;
  }

  /**
   * Remove all items from the queue.
   */
  clear(): void {
    this.heap = [];
  }

  /**
   * Return all items in priority order (lowest first).
   * This drains the queue.
   */
  drain(): T[] {
    const result: T[] = [];
    while (!this.isEmpty) {
      const item = this.dequeue();
      if (item !== undefined) {
        result.push(item);
      }
    }
    return result;
  }

  /**
   * Return an array representation of the current heap (not sorted).
   */
  toArray(): PriorityQueueItem<T>[] {
    return [...this.heap];
  }

  /**
   * Update the priority of the first item matching the predicate.
   * Returns true if an item was found and updated.
   */
  updatePriority(
    predicate: (value: T) => boolean,
    newPriority: number,
  ): boolean {
    const index = this.heap.findIndex((item) => predicate(item.value));
    if (index === -1) return false;

    const item = this.heap[index];
    if (!item) return false;

    const oldPriority = item.priority;
    item.priority = newPriority;

    if (newPriority < oldPriority) {
      this.bubbleUp(index);
    } else {
      this.sinkDown(index);
    }

    return true;
  }

  /**
   * Remove the first item matching the predicate.
   * Returns the removed value, or undefined if not found.
   */
  remove(predicate: (value: T) => boolean): T | undefined {
    const index = this.heap.findIndex((item) => predicate(item.value));
    if (index === -1) return undefined;

    const item = this.heap[index];
    if (!item) return undefined;

    const last = this.heap.pop();
    if (index < this.heap.length && last !== undefined) {
      this.heap[index] = last;
      this.bubbleUp(index);
      this.sinkDown(index);
    }

    return item.value;
  }

  // --- Private heap operations ---

  private buildHeap(): void {
    for (let i = Math.floor(this.heap.length / 2) - 1; i >= 0; i--) {
      this.sinkDown(i);
    }
  }

  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      const current = this.heap[index];
      const parent = this.heap[parentIndex];

      if (!current || !parent || current.priority >= parent.priority) {
        break;
      }

      this.heap[index] = parent;
      this.heap[parentIndex] = current;
      index = parentIndex;
    }
  }

  private sinkDown(index: number): void {
    const length = this.heap.length;

    while (true) {
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      let smallest = index;

      const currentItem = this.heap[smallest];
      const leftItem = leftChild < length ? this.heap[leftChild] : undefined;
      const rightItem =
        rightChild < length ? this.heap[rightChild] : undefined;

      if (!currentItem) break;

      if (leftItem && leftItem.priority < currentItem.priority) {
        smallest = leftChild;
      }

      const smallestItem = this.heap[smallest];
      if (smallestItem && rightItem && rightItem.priority < smallestItem.priority) {
        smallest = rightChild;
      }

      if (smallest === index) break;

      const swapItem = this.heap[smallest];
      if (!swapItem) break;

      this.heap[index] = swapItem;
      this.heap[smallest] = currentItem;
      index = smallest;
    }
  }
}

/**
 * Map a task priority string to a numeric value for queue ordering.
 * Lower number = higher priority (dequeued first).
 */
export function taskPriorityToNumber(
  priority: "low" | "medium" | "high" | "critical",
): number {
  const mapping: Record<string, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  return mapping[priority] ?? 2;
}
