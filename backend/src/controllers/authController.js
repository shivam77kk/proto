import { clearSessionCookie, setSessionCookie } from "../config/cookieConfig.js";
import {
  loginUser,
  registerUser,
  revokeAllUserSessions,
  revokeSessionById,
} from "../services/authService.js";
import { pool } from "../config/database.js";
import { SESSION_COOKIE_NAME } from "../constants/domainConstants.js";
import { resolveAuthenticatedSession } from "../middlewares/authMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";
import { verifyAccessToken } from "../utils/tokenUtils.js";

const EXPECTED_UNAUTH_CODES = new Set([
  "AUTH_REQUIRED",
  "SESSION_EXPIRED",
  "INVALID_TOKEN",
  "SESSION_REVOKED",
  "ACCOUNT_DISABLED",
  "ROLE_CHANGED",
]);

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.validated.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
  });

  setSessionCookie(res, result.token, { remember: result.session.remember });

  return sendSuccess(res, {
    statusCode: 201,
    message: "Account registered successfully.",
    data: {
      user: result.user,
      session: result.session,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.validated.body, {
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
  });

  setSessionCookie(res, result.token, { remember: result.session.remember });

  return sendSuccess(res, {
    statusCode: 200,
    message: "Signed in successfully.",
    data: {
      user: result.user,
      session: result.session,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  // Best-effort server-side revocation even if the token is nearly expired or malformed
  const token =
    req.cookies?.[SESSION_COOKIE_NAME] ||
    (req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7).trim()
      : "");

  if (token) {
    let claims = null;
    try {
      claims = verifyAccessToken(token);
    } catch {
      // Ignore expired/invalid tokens on logout; still clear cookie cleanly
    }
    if (claims?.jti) {
      try {
        await revokeSessionById(claims.jti, claims.employeeId || "SYSTEM", "USER_LOGOUT");
      } catch (err) {
        logger.warn("Best-effort session revocation failed during logout", {
          requestId: req.requestId,
          error: err,
        });
      }
    }
  }

  clearSessionCookie(res);
  return sendSuccess(res, {
    message: "Signed out successfully.",
    data: null,
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await revokeAllUserSessions(pool, req.user.id, req.user.employeeId, "USER_LOGOUT_ALL");
  clearSessionCookie(res);
  return sendSuccess(res, {
    message: "All active sessions have been revoked.",
    data: null,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: "Active session verified.",
    data: {
      user: req.user,
      session: {
        issuedAt: req.auth.issuedAt,
        expiresAt: req.auth.expiresAt,
        remember: req.auth.remember,
      },
    },
  });
});

// Quiet session-check endpoint for browser app hydration (avoids expected 401 console errors on public routes).
// Never swallows database or unexpected server errors — those propagate to errorMiddleware (503 / 500).
export const getSession = asyncHandler(async (req, res) => {
  try {
    const resolved = await resolveAuthenticatedSession(req);
    return sendSuccess(res, {
      message: "Active session verified.",
      data: {
        authenticated: true,
        user: resolved.user,
        session: {
          issuedAt: resolved.auth.issuedAt,
          expiresAt: resolved.auth.expiresAt,
          remember: resolved.auth.remember,
        },
      },
    });
  } catch (err) {
    if (err?.isOperational && EXPECTED_UNAUTH_CODES.has(err.code)) {
      return sendSuccess(res, {
        message: "No active session.",
        data: {
          authenticated: false,
          user: null,
          session: null,
        },
      });
    }
    throw err;
  }
});
