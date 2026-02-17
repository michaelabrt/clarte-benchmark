import { createLogger } from "../utils/logger.js";

const logger = createLogger("HTTP");

export interface RequestLog {
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  userId?: string;
  ip?: string;
}

export function logRequest(log: RequestLog): void {
  const level = log.statusCode >= 500 ? "error" : log.statusCode >= 400 ? "warn" : "info";
  const message = `${log.method} ${log.path} ${log.statusCode} ${log.durationMs}ms`;
  logger[level](message, { userId: log.userId, ip: log.ip });
}

export function formatDuration(startMs: number): number {
  return Math.round(Date.now() - startMs);
}
