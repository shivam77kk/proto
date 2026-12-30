import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { sendError } from "../utils/apiResponse.js";

function rateLimitHandler(req, res) {
  return sendError(res, {
    statusCode: 429,
    code: "RATE_LIMITED",
    message: "Too many requests. Please wait a moment and try again.",
    requestId: req?.requestId,
  });
}

export const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isProduction ? 300 : 1200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isProduction ? 20 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

export const mutationLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: env.isProduction ? 120 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});
