import { env } from "./env.js";
import { AppError } from "../utils/appError.js";

const allowedOriginsSet = new Set(env.allowedOriginsList);

export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = String(origin).trim().replace(/\/+$/, "");
  return allowedOriginsSet.has(normalized);
}

export const corsOptions = Object.freeze({
  origin(origin, callback) {
    if (!origin || isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new AppError("Origin not allowed by CORS policy.", 403, "CORS_DENIED"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  exposedHeaders: ["X-Request-Id"],
  maxAge: 600,
});
