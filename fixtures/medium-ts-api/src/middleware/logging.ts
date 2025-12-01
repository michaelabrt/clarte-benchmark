import type { RequestConfig, ApiResponse } from "../types.js";

export interface LogEntry {
  timestamp: number;
  method: string;
  path: string;
  status?: number;
  durationMs?: number;
  error?: string;
}

export class RequestLogger {
  private readonly entries: LogEntry[] = [];

  logRequest(config: RequestConfig): void {
    this.entries.push({
      timestamp: Date.now(),
      method: config.method,
      path: config.path,
    });
  }

  logResponse<T>(config: RequestConfig, response: ApiResponse<T>, durationMs: number): void {
    this.entries.push({
      timestamp: Date.now(),
      method: config.method,
      path: config.path,
      status: response.status,
      durationMs,
    });
  }

  logError(config: RequestConfig, error: Error): void {
    this.entries.push({
      timestamp: Date.now(),
      method: config.method,
      path: config.path,
      error: error.message,
    });
  }

  getEntries(): readonly LogEntry[] {
    return this.entries;
  }

  clear(): void {
    this.entries.length = 0;
  }
}
