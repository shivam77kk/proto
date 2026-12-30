import { pingDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendError, sendSuccess } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";

export const getHealth = asyncHandler(async (req, res) => {
  try {
    await pingDatabase();
    return sendSuccess(res, {
      message: "Service is healthy.",
      data: {
        status: "ok",
        database: "connected",
        automationEnabled: env.RPA_ENABLED,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    logger.error("Health check database ping failed", {
      requestId: req?.requestId,
      error: err,
    });
    return sendError(res, {
      statusCode: 503,
      code: "DATABASE_UNAVAILABLE",
      message: "Service is degraded — database connection unavailable.",
      requestId: req?.requestId,
    });
  }
});
