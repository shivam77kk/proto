import { sendError } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";

const MYSQL_ERROR_MAP = {
  ER_DUP_ENTRY: { statusCode: 409, code: "DUPLICATE_RECORD", message: "A record with this value already exists." },
  ER_ROW_IS_REFERENCED: { statusCode: 409, code: "RESOURCE_IN_USE", message: "This record is referenced by other active records." },
  ER_ROW_IS_REFERENCED_2: { statusCode: 409, code: "RESOURCE_IN_USE", message: "This record is referenced by other active records." },
  ER_NO_REFERENCED_ROW: { statusCode: 400, code: "INVALID_REFERENCE", message: "Referenced record does not exist." },
  ER_NO_REFERENCED_ROW_2: { statusCode: 400, code: "INVALID_REFERENCE", message: "Referenced record does not exist." },
  ER_DATA_TOO_LONG: { statusCode: 400, code: "VALUE_TOO_LONG", message: "One or more fields exceed the allowed length." },
  ER_BAD_NULL_ERROR: { statusCode: 400, code: "MISSING_REQUIRED_FIELD", message: "A required field is missing." },
  ER_TRUNCATED_WRONG_VALUE: { statusCode: 400, code: "INVALID_VALUE", message: "One or more field values have an invalid format." },
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: { statusCode: 400, code: "INVALID_VALUE", message: "One or more field values have an invalid format." },
  ER_WARN_DATA_OUT_OF_RANGE: { statusCode: 400, code: "VALUE_OUT_OF_RANGE", message: "One or more numeric values are out of range." },
  WARN_DATA_TRUNCATED: { statusCode: 400, code: "INVALID_VALUE", message: "One or more field values are invalid." },
  ER_WRONG_VALUE: { statusCode: 400, code: "INVALID_VALUE", message: "One or more field values are invalid." },
  ER_LOCK_DEADLOCK: { statusCode: 409, code: "CONFLICT_RETRY", message: "The request conflicted with another update. Please retry." },
  ER_LOCK_WAIT_TIMEOUT: { statusCode: 503, code: "DATABASE_BUSY", message: "The database is temporarily busy. Please retry." },
  ER_CON_COUNT_ERROR: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database service is temporarily busy. Please retry." },
  ER_ACCESS_DENIED_ERROR: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database service is temporarily unavailable." },
  ER_BAD_DB_ERROR: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database service is temporarily unavailable." },
  ECONNREFUSED: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database service is temporarily unavailable." },
  ECONNRESET: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database connection was interrupted. Please retry." },
  ETIMEDOUT: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database request timed out. Please retry." },
  EPIPE: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database connection was interrupted. Please retry." },
  ENOTFOUND: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database service is temporarily unavailable." },
  PROTOCOL_CONNECTION_LOST: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database connection was interrupted. Please retry." },
  PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database connection was interrupted. Please retry." },
  PROTOCOL_ENQUEUE_AFTER_QUIT: { statusCode: 503, code: "DATABASE_UNAVAILABLE", message: "Database service is shutting down. Please retry." },
};

const BODY_PARSER_ERROR_MAP = {
  "entity.parse.failed": { statusCode: 400, code: "INVALID_JSON", message: "Malformed JSON request body." },
  "entity.too.large": { statusCode: 413, code: "PAYLOAD_TOO_LARGE", message: "Request payload exceeds the allowed size limit." },
  "entity.verify.failed": { statusCode: 400, code: "INVALID_REQUEST", message: "Request payload could not be verified." },
  "request.aborted": { statusCode: 400, code: "REQUEST_ABORTED", message: "Request was aborted before completion." },
  "encoding.unsupported": { statusCode: 415, code: "UNSUPPORTED_ENCODING", message: "Unsupported content encoding." },
  "charset.unsupported": { statusCode: 415, code: "UNSUPPORTED_CHARSET", message: "Unsupported character set." },
};

function safePath(req) {
  const raw = req?.originalUrl || req?.url || "/";
  const idx = raw.indexOf("?");
  return idx >= 0 ? raw.slice(0, idx) : raw;
}

export function errorMiddleware(err, req, res, next) {
  // Express requires delegating to default error handler after headers are sent
  // so the underlying socket is cleanly aborted instead of hanging open.
  if (res.headersSent) {
    return next(err);
  }

  const requestId = req?.requestId || undefined;
  const reqContext = {
    requestId,
    method: req?.method,
    path: safePath(req),
    userId: req?.user?.id,
    employeeId: req?.user?.employeeId,
  };

  // Malformed percent-encoding in URL path (e.g. /api/containers/%E0%A4%A)
  if (err instanceof URIError) {
    return sendError(res, {
      statusCode: 400,
      code: "INVALID_URI",
      message: "Request URL contains invalid encoding.",
      requestId,
    });
  }

  // Malformed JSON body (syntax error or body-parser type)
  const parserMapped = err?.type ? BODY_PARSER_ERROR_MAP[err.type] : null;
  if (parserMapped) {
    return sendError(res, {
      ...parserMapped,
      requestId,
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return sendError(res, {
      statusCode: 400,
      code: "INVALID_JSON",
      message: "Malformed JSON request body.",
      requestId,
    });
  }

  // Operational AppError
  if (err?.isOperational) {
    if (err.statusCode >= 500) {
      logger.error("Operational server error", { ...reqContext, statusCode: err.statusCode, code: err.code, error: err });
    }
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
      requestId,
    });
  }

  // Known MySQL / network driver errors (never expose SQL or schema details)
  const dbMapped = err?.code ? MYSQL_ERROR_MAP[err.code] : null;
  if (dbMapped) {
    if (dbMapped.statusCode >= 500) {
      logger.error("Database error mapped to safe response", {
        ...reqContext,
        statusCode: dbMapped.statusCode,
        code: dbMapped.code,
        dbCode: err.code,
        error: err,
      });
    } else if (dbMapped.statusCode === 409) {
      logger.warn("Database conflict", { ...reqContext, dbCode: err.code, code: dbMapped.code });
    }
    return sendError(res, {
      ...dbMapped,
      requestId,
    });
  }

  // JWT errors that escaped auth middleware
  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return sendError(res, {
      statusCode: 401,
      code: err.name === "TokenExpiredError" ? "SESSION_EXPIRED" : "INVALID_TOKEN",
      message: "Authentication failed. Please sign in again.",
      requestId,
    });
  }

  logger.error("Unhandled API error", {
    ...reqContext,
    statusCode: 500,
    code: "INTERNAL_ERROR",
    error: err,
  });

  return sendError(res, {
    statusCode: 500,
    code: "INTERNAL_ERROR",
    message: "An unexpected server error occurred.",
    requestId,
  });
}
