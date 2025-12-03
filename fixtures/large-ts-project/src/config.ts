import type { AppConfig, RateLimitConfig } from "./types.js";

function getEnvString(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

function getEnvInt(key: string, fallback: number): number {
  const raw = process.env[key];
  if (raw === undefined) return fallback;
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function getEnvStringOrNull(key: string): string | null {
  return process.env[key] ?? null;
}

function buildRateLimitConfig(): RateLimitConfig {
  return {
    windowMs: getEnvInt("RATE_LIMIT_WINDOW_MS", 60_000),
    maxRequests: getEnvInt("RATE_LIMIT_MAX_REQUESTS", 100),
  };
}

function validateLogLevel(
  value: string,
): "debug" | "info" | "warn" | "error" {
  const valid = ["debug", "info", "warn", "error"] as const;
  const found = valid.find((l) => l === value);
  return found ?? "info";
}

export function loadConfig(): AppConfig {
  return {
    port: getEnvInt("PORT", 3000),
    host: getEnvString("HOST", "0.0.0.0"),
    jwtSecret: getEnvString("JWT_SECRET", "dev-secret-change-in-production"),
    jwtExpiresIn: getEnvInt("JWT_EXPIRES_IN", 3600),
    rateLimit: buildRateLimitConfig(),
    logLevel: validateLogLevel(getEnvString("LOG_LEVEL", "info")),
    webhookUrl: getEnvStringOrNull("WEBHOOK_URL"),
    smtpHost: getEnvStringOrNull("SMTP_HOST"),
    smtpPort: getEnvInt("SMTP_PORT", 587),
  };
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cachedConfig === null) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}

export function resetConfig(): void {
  cachedConfig = null;
}

/**
 * Returns a human-readable summary of the current configuration
 * (with secrets masked).
 */
export function configSummary(config: AppConfig): string {
  const lines: string[] = [
    `Host: ${config.host}:${config.port}`,
    `Log level: ${config.logLevel}`,
    `JWT secret: ${"*".repeat(8)}`,
    `JWT expiry: ${config.jwtExpiresIn}s`,
    `Rate limit: ${config.rateLimit.maxRequests} req / ${config.rateLimit.windowMs}ms`,
    `Webhook URL: ${config.webhookUrl ?? "(none)"}`,
    `SMTP: ${config.smtpHost ?? "(none)"}:${config.smtpPort}`,
  ];
  return lines.join("\n");
}
