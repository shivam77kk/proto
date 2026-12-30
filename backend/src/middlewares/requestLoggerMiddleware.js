import morgan from "morgan";
import { env } from "../config/env.js";
import { generateRequestId } from "../utils/idGenerator.js";

morgan.token("request-id", (req) => req.requestId || "-");
// Log only pathname without query strings to avoid leaking sensitive query tokens
morgan.token("safe-path", (req) => {
  const raw = req.originalUrl || req.url || "/";
  const idx = raw.indexOf("?");
  return idx >= 0 ? raw.slice(0, idx) : raw;
});

export function attachRequestId(req, res, next) {
  const id = generateRequestId();
  req.requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}

export const requestLoggerMiddleware = morgan(
  ":request-id :method :safe-path :status :response-time ms",
  {
    skip: () => env.isTest,
  }
);
