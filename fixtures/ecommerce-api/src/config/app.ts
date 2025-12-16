export interface AppConfig {
  port: number;
  env: "development" | "production" | "test";
  apiPrefix: string;
  corsOrigins: string[];
  rateLimitWindow: number;
  rateLimitMax: number;
  jwtSecret: string;
  jwtExpiresIn: string;
}

export function getAppConfig(): AppConfig {
  return {
    port: parseInt(process.env.PORT ?? "3000", 10),
    env: (process.env.NODE_ENV ?? "development") as AppConfig["env"],
    apiPrefix: "/api/v1",
    corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3000").split(","),
    rateLimitWindow: 60_000,
    rateLimitMax: 100,
    jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-in-production",
    jwtExpiresIn: "24h",
  };
}

export function isDevelopment(): boolean {
  return getAppConfig().env === "development";
}

export function isProduction(): boolean {
  return getAppConfig().env === "production";
}

export function isTest(): boolean {
  return getAppConfig().env === "test";
}
