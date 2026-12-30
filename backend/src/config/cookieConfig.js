import { env } from "./env.js";
import { SESSION_COOKIE_NAME } from "../constants/domainConstants.js";

export function buildSessionCookieOptions({ remember = true } = {}) {
  const options = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
  };
  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }
  if (remember) {
    options.maxAge = env.rememberTtlMs;
  }
  return options;
}

export function buildClearSessionCookieOptions() {
  const options = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
  };
  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }
  return options;
}

export function setSessionCookie(res, token, { remember = true } = {}) {
  res.cookie(SESSION_COOKIE_NAME, token, buildSessionCookieOptions({ remember }));
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, buildClearSessionCookieOptions());
}
