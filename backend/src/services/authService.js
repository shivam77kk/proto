import { pool, withTransaction } from "../config/database.js";
import { AppError } from "../utils/appError.js";
import { generateNextPrefixedId, generateSessionId } from "../utils/idGenerator.js";
import { hashPassword, verifyPassword } from "../utils/passwordUtils.js";
import { signAccessToken } from "../utils/tokenUtils.js";
import { toPublicUserDto } from "../utils/userDto.js";
import { toMysqlDatetime, toUtcIso } from "../utils/urlSafety.js";

function sanitizeUserAgent(value) {
  return String(value || "").slice(0, 250);
}

function sanitizeIp(value) {
  return String(value || "").slice(0, 60);
}

async function createSessionRecord(conn, { user, remember, ipAddress, userAgent }) {
  const sessionId = generateSessionId();
  const { token, tokenHash, issuedAt, expiresAt } = signAccessToken({
    user,
    sessionId,
    remember,
  });

  await conn.query(
    `INSERT INTO user_sessions
     (SessionId, UserId, TokenHash, RememberMe, ExpiresAt, IpAddress, UserAgent, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      sessionId,
      user.id,
      tokenHash,
      remember ? 1 : 0,
      toMysqlDatetime(expiresAt),
      sanitizeIp(ipAddress),
      sanitizeUserAgent(userAgent),
      user.employeeId,
      toMysqlDatetime(issuedAt),
      user.employeeId,
      toMysqlDatetime(issuedAt),
    ]
  );

  return {
    token,
    session: {
      issuedAt: toUtcIso(issuedAt),
      expiresAt: toUtcIso(expiresAt),
      remember: Boolean(remember),
    },
  };
}

export async function registerUser(payload, { ipAddress, userAgent }) {
  const { name, employeeId, email, role, department, phone, password, remember } = payload;

  // Public self-registration creates OperationManager accounts only.
  // Only an authenticated Admin may create or promote Admin accounts via /api/users.
  if (role === "Admin") {
    throw new AppError(
      "Administrator accounts cannot be self-registered. Ask an existing Admin to grant Admin access.",
      403,
      "ADMIN_SELF_REGISTER_DISABLED"
    );
  }
  const assignedRole = "OperationManager";

  const passwordHash = await hashPassword(password);

  return withTransaction(async (conn) => {
    const [existing] = await conn.query(
      `SELECT UserId, DeletedAt FROM users WHERE LOWER(Email) = ? OR UPPER(EmployeeId) = ? LIMIT 1 FOR UPDATE`,
      [email, employeeId]
    );
    if (existing.length > 0) {
      if (existing[0].DeletedAt) {
        throw new AppError(
          "This Email or Employee ID belongs to a previously removed account. Please use a different Email/Employee ID or contact an Administrator.",
          409,
          "DUPLICATE_USER"
        );
      }
      throw new AppError(
        "An account with this Email or Employee ID already exists.",
        409,
        "DUPLICATE_USER"
      );
    }

    const userId = await generateNextPrefixedId(conn, {
      table: "users",
      column: "UserId",
      prefix: "USR-",
      padLength: 3,
      minBase: 1,
    });

    const nowSql = toMysqlDatetime(new Date());
    const effectiveDepartment = department || "Customs Operations";

    await conn.query(
      `INSERT INTO users
       (UserId, EmployeeId, FullName, Email, PasswordHash, Role, Department, Phone, LastLoginDate, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        userId,
        employeeId,
        name,
        email,
        passwordHash,
        assignedRole,
        effectiveDepartment,
        phone,
        nowSql,
        employeeId,
        nowSql,
        employeeId,
        nowSql,
      ]
    );

    const [rows] = await conn.query(
      `SELECT UserId, EmployeeId, FullName, Email, Role, Department, Phone, LastLoginDate, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive
       FROM users WHERE UserId = ? LIMIT 1`,
      [userId]
    );
    const user = toPublicUserDto(rows[0]);
    const created = await createSessionRecord(conn, { user, remember, ipAddress, userAgent });

    return {
      user,
      token: created.token,
      session: created.session,
    };
  });
}

export async function loginUser({ identifier, password, remember }, { ipAddress, userAgent }) {
  const cleanEmail = identifier.toLowerCase();
  const cleanEmployeeId = identifier.toUpperCase();

  const [rows] = await pool.query(
    `SELECT UserId, EmployeeId, FullName, Email, PasswordHash, Role, Department, Phone, LastLoginDate, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive, DeletedAt
     FROM users
     WHERE (LOWER(Email) = ? OR UPPER(EmployeeId) = ?)
       AND DeletedAt IS NULL
     LIMIT 1`,
    [cleanEmail, cleanEmployeeId]
  );

  const row = rows[0] || null;
  const passwordOk = await verifyPassword(password, row?.PasswordHash);

  if (!row || !passwordOk) {
    throw new AppError("Invalid email, Employee ID, or password.", 401, "INVALID_CREDENTIALS");
  }

  if (!row.IsActive) {
    throw new AppError(
      "Your account is currently disabled. Please contact your Administrator.",
      403,
      "ACCOUNT_DISABLED"
    );
  }

  const user = toPublicUserDto(row);

  return withTransaction(async (conn) => {
    const now = new Date();
    const nowSql = toMysqlDatetime(now);
    await conn.query(
      `UPDATE users SET LastLoginDate = ?, UpdatedDate = UpdatedDate WHERE UserId = ?`,
      [nowSql, user.id]
    );
    user.lastLoginDate = toUtcIso(now);

    const created = await createSessionRecord(conn, { user, remember, ipAddress, userAgent });
    return {
      user,
      token: created.token,
      session: created.session,
    };
  });
}

export async function revokeSessionById(sessionId, actorEmployeeId = "SYSTEM", reason = "USER_LOGOUT") {
  if (!sessionId) return;
  const nowSql = toMysqlDatetime(new Date());
  await pool.query(
    `UPDATE user_sessions
     SET RevokedAt = ?, RevokedReason = ?, IsActive = 0, UpdatedBy = ?, UpdatedDate = ?
     WHERE SessionId = ? AND RevokedAt IS NULL`,
    [nowSql, reason, actorEmployeeId, nowSql, sessionId]
  );
}

export async function revokeAllUserSessions(executor, userId, actorEmployeeId = "SYSTEM", reason = "SECURITY_REVOCATION") {
  const nowSql = toMysqlDatetime(new Date());
  await executor.query(
    `UPDATE user_sessions
     SET RevokedAt = ?, RevokedReason = ?, IsActive = 0, UpdatedBy = ?, UpdatedDate = ?
     WHERE UserId = ? AND RevokedAt IS NULL`,
    [nowSql, reason, actorEmployeeId, nowSql, userId]
  );
}

export async function purgeStaleSessions({ retentionDays = 30, batchSize = 5000 } = {}) {
  const safeDays = Math.max(1, Math.min(365, Math.floor(retentionDays)));
  const safeLimit = Math.max(100, Math.min(20000, Math.floor(batchSize)));
  const [result] = await pool.query(
    `DELETE FROM user_sessions
     WHERE (RevokedAt IS NOT NULL AND RevokedAt < UTC_TIMESTAMP(3) - INTERVAL ? DAY)
        OR (ExpiresAt < UTC_TIMESTAMP(3) - INTERVAL ? DAY)
     LIMIT ?`,
    [safeDays, safeDays, safeLimit]
  );
  return Number(result?.affectedRows ?? 0);
}
