import { AppError } from "../utils/appError.js";

export function authorizeRoles(...allowedRoles) {
  const allowed = new Set(allowedRoles);
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError("Authentication required.", 401, "AUTH_REQUIRED"));
    }
    if (!allowed.has(req.user.role)) {
      return next(
        new AppError("You do not have permission to perform this action.", 403, "FORBIDDEN")
      );
    }
    return next();
  };
}
