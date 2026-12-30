import { env } from "../config/env.js";

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|cookie|authorization|api[-_]?key|credit|card/i;

const SECRET_VALUE_PATTERNS = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /clearport_session=[^;\s]+/gi,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g,
  /\$2[aby]\$\d{2}\$[./A-Za-z0-9]{20,}/g,
];

export function redactString(input) {
  let out = String(input ?? "");
  for (const pattern of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  for (const secret of [env.DB_PASSWORD, env.JWT_ACCESS_SECRET, env.RPA_API_KEY]) {
    if (secret && secret.length >= 6) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

export function sanitizeLogMeta(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value;
  if (typeof value === "string") return redactString(value).slice(0, 1200);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message).slice(0, 600),
      ...(value.code ? { code: String(value.code) } : {}),
      ...(value.stack && !env.isProduction
        ? { stack: redactString(value.stack).split("\n").slice(0, 8).join("\n") }
        : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogMeta(item, depth + 1));
  }
  if (typeof value === "object") {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        clean[k] = "[REDACTED]";
      } else {
        clean[k] = sanitizeLogMeta(v, depth + 1);
      }
    }
    return clean;
  }
  return redactString(String(value));
}

function emit(level, message, meta = undefined) {
  if (env.isTest) return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: redactString(message),
    ...(meta ? sanitizeLogMeta(meta) : {}),
  };
  const line = JSON.stringify(entry);
  if (level === "error" || level === "fatal") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = Object.freeze({
  info: (message, meta) => emit("info", message, meta),
  warn: (message, meta) => emit("warn", message, meta),
  error: (message, meta) => emit("error", message, meta),
  fatal: (message, meta) => emit("fatal", message, meta),
});
