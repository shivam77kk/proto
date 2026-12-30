import { AppError } from "../utils/appError.js";

export function validateRequest({ body, params, query } = {}) {
  return function validationMiddleware(req, _res, next) {
    const validated = {};

    if (params) {
      const result = params.safeParse(req.params ?? {});
      if (!result.success) {
        return next(formatZodError(result.error, "Invalid route parameters."));
      }
      validated.params = result.data;
    }

    if (query) {
      // Express 5 req.query is a read-only getter; collapse accidental duplicate array params cleanly
      const rawQuery = normalizeQueryObject(req.query ?? {});
      const result = query.safeParse(rawQuery);
      if (!result.success) {
        return next(formatZodError(result.error, "Invalid query parameters."));
      }
      validated.query = result.data;
    }

    if (body) {
      const result = body.safeParse(req.body ?? {});
      if (!result.success) {
        return next(formatZodError(result.error, "Please check the submitted fields."));
      }
      validated.body = result.data;
    }

    req.validated = {
      ...(req.validated || {}),
      ...validated,
    };

    return next();
  };
}

function normalizeQueryObject(rawQuery) {
  const clean = {};
  for (const [key, value] of Object.entries(rawQuery)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    clean[key] = Array.isArray(value) ? value[value.length - 1] : value;
  }
  return clean;
}

function formatZodError(zodError, fallbackMessage) {
  const details = zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "request",
    message: issue.message,
  }));
  const firstMessage = details[0]?.message || fallbackMessage;
  return new AppError(firstMessage, 400, "VALIDATION_ERROR", details);
}
