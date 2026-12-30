import { pool } from "../config/database.js";
import { SESSION_COOKIE_NAME } from "../constants/domainConstants.js";
import { AppError } from "../utils/appError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { hashToken, verifyAccessToken } from "../utils/tokenUtils.js";
import { toPublicUserDto } from "../utils/userDto.js";
import { toUtcIso } from "../utils/urlSafety.js";

function extractToken(req) {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return { token: cookieToken.trim(), source: "cookie" };
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) {
      return { token: bearer, source: "bearer" };
    }
  }
  return { token: null, source: null };
}

async function resolveAuthenticatedSession(req) {
  const { token, source } = extractToken(req);
  if (!token) {
    throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
  }

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch (err) {
    const isExpired = err?.name === "TokenExpiredError";
    throw new AppError(
      isExpired ? "Your session has expired. Please sign in again." : "Invalid authentication token.",
      401,
      isExpired ? "SESSION_EXPIRED" : "INVALID_TOKEN"
    );
  }

  if (!claims?.sub || !claims?.jti || !claims?.role) {
    throw new AppError("Invalid authentication claims.", 401, "INVALID_TOKEN");
  }

  const tokenHash = hashToken(token);
  const [rows] = await pool.query(
    `SELECT
       s.SessionId,
       s.UserId,
       s.RememberMe,
       s.CreatedDate AS SessionIssuedAt,
       s.ExpiresAt,
       u.EmployeeId,
       u.FullName,
       u.Email,
       u.Role,
       u.Department,
       u.Phone,
       u.LastLoginDate,
       u.CreatedBy,
       u.CreatedDate,
       u.UpdatedBy,
       u.UpdatedDate,
       u.IsActive
     FROM user_sessions s
     INNER JOIN users u ON u.UserId = s.UserId
     WHERE s.SessionId = ?
       AND s.TokenHash = ?
       AND s.UserId = ?
       AND s.IsActive = 1
       AND s.RevokedAt IS NULL
       AND s.ExpiresAt > UTC_TIMESTAMP(3)
       AND u.DeletedAt IS NULL
     LIMIT 1`,
    [claims.jti, tokenHash, claims.sub]
  );

  if (rows.length === 0) {
    throw new AppError("Session is no longer active. Please sign in again.", 401, "SESSION_REVOKED");
  }

  const row = rows[0];
  if (!row.IsActive) {
    throw new AppError("Your account is disabled. Please contact your Administrator.", 403, "ACCOUNT_DISABLED");
  }

  if (row.Role !== claims.role) {
    throw new AppError("Your account role has changed. Please sign in again.", 401, "ROLE_CHANGED");
  }

  return {
    user: toPublicUserDto(row),
    auth: {
      sessionId: row.SessionId,
      tokenSource: source,
      remember: Boolean(row.RememberMe),
      issuedAt: toUtcIso(row.SessionIssuedAt),
      expiresAt: toUtcIso(row.ExpiresAt),
    },
  };
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const resolved = await resolveAuthenticatedSession(req);
  req.user = resolved.user;
  req.auth = resolved.auth;
  next();
});

export { extractToken, resolveAuthenticatedSession };
