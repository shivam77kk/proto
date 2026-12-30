import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "../../.env");

dotenv.config({ path: envPath });

const booleanString = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === "boolean") return val;
    const normalized = val.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5050),
  HOST: z.string().trim().min(1).default("127.0.0.1"),

  DB_HOST: z.string().trim().min(1).default("127.0.0.1"),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_USER: z.string().trim().min(1),
  DB_PASSWORD: z.string().default(""),
  DB_NAME: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_]+$/, "DB_NAME may only contain letters, numbers, and underscores"),
  DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).max(50).default(10),
  DB_SSL: booleanString.optional(),
  DB_SSL_REJECT_UNAUTHORIZED: booleanString.default(true),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_ISSUER: z.string().trim().min(1).default("clearport-cha-api"),
  JWT_AUDIENCE: z.string().trim().min(1).default("clearport-cha-web"),
  SESSION_REMEMBER_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  SESSION_TAB_HOURS: z.coerce.number().int().min(1).max(48).default(12),

  COOKIE_SECURE: booleanString.default(false),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  COOKIE_DOMAIN: z.string().trim().default(""),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000,http://127.0.0.1:3000"),

  RPA_ENABLED: booleanString.default(false),
  RPA_SERVICE_URL: z.string().trim().default(""),
  RPA_API_KEY: z.string().default(""),
  RPA_TIMEOUT_MS: z.coerce.number().int().min(5000).max(900000).default(300000),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

const raw = parsed.data;

if (raw.NODE_ENV === "production" && !raw.COOKIE_SECURE) {
  throw new Error("COOKIE_SECURE must be true in production environment.");
}

if (raw.COOKIE_SAME_SITE === "none" && !raw.COOKIE_SECURE) {
  throw new Error("COOKIE_SAME_SITE=none requires COOKIE_SECURE=true.");
}

export const env = Object.freeze({
  ...raw,
  isProduction: raw.NODE_ENV === "production",
  isTest: raw.NODE_ENV === "test",
  allowedOriginsList: raw.ALLOWED_ORIGINS.split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  rememberTtlMs: raw.SESSION_REMEMBER_DAYS * 24 * 60 * 60 * 1000,
  tabTtlMs: raw.SESSION_TAB_HOURS * 60 * 60 * 1000,
});
