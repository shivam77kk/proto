import { isOriginAllowed } from "../config/corsConfig.js";
import { AppError } from "../utils/appError.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function extractOriginFromReferer(referer) {
  if (!referer) return "";
  try {
    return new URL(referer).origin;
  } catch {
    return "__INVALID__";
  }
}

export function csrfOriginMiddleware(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const originHeader = req.headers.origin;
  const refererOrigin = !originHeader ? extractOriginFromReferer(req.headers.referer) : "";
  const candidateOrigin = originHeader || refererOrigin;

  if (candidateOrigin) {
    if (candidateOrigin === "__INVALID__" || !isOriginAllowed(candidateOrigin)) {
      return next(new AppError("Cross-origin state-changing request blocked.", 403, "CSRF_BLOCKED"));
    }
    return next();
  }

  // Enforce Sec-Fetch-Site when present (even on cookie-less login/register mutations to block login CSRF).
  // Non-browser API clients (curl, server-to-server, Bearer token) do not send Sec-Fetch-Site.
  if (!req.headers.authorization?.startsWith("Bearer ")) {
    const fetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
      return next(new AppError("Cross-site request blocked.", 403, "CSRF_BLOCKED"));
    }
  }

  return next();
}
