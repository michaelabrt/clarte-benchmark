import type { ID, Timestamps } from "../types/common.js";
import { generateId } from "../utils/crypto.js";
import { toISOString } from "../utils/date.js";

export interface BaseEntity extends Timestamps {
  id: ID;
}

export abstract class BaseModel<T extends BaseEntity> {
  protected items = new Map<ID, T>();

  async findById(id: ID): Promise<T | null> {
    return this.items.get(id) ?? null;
  }

  async findAll(): Promise<T[]> {
    return Array.from(this.items.values());
  }

  async create(data: Omit<T, "id" | "createdAt" | "updatedAt">): Promise<T> {
    const now = toISOString();
    const entity = {
      ...data,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    } as T;
    this.items.set(entity.id, entity);
    return entity;
  }

  async update(id: ID, data: Partial<T>): Promise<T | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...data,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: toISOString(),
    };
    this.items.set(id, updated);
    return updated;
  }

  async delete(id: ID): Promise<boolean> {
    return this.items.delete(id);
  }

  async count(): Promise<number> {
    return this.items.size;
  }

  async findWhere(predicate: (item: T) => boolean): Promise<T[]> {
    return Array.from(this.items.values()).filter(predicate);
  }

  clear(): void {
    this.items.clear();
  }
}
