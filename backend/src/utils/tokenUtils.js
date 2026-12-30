import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function signAccessToken({ user, sessionId, remember = true, nowMs = Date.now() }) {
  const ttlMs = remember ? env.rememberTtlMs : env.tabTtlMs;
  const expiresInSeconds = Math.floor(ttlMs / 1000);
  const issuedAt = new Date(nowMs);
  const expiresAt = new Date(nowMs + ttlMs);

  const token = jwt.sign(
    {
      sub: user.id,
      employeeId: user.employeeId,
      role: user.role,
      jti: sessionId,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256",
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: expiresInSeconds,
    }
  );

  return {
    token,
    tokenHash: hashToken(token),
    issuedAt,
    expiresAt,
  };
}

export function verifyAccessToken(token) {
  return jwt.verify(String(token), env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  });
}
