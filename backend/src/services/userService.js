import { pool, withTransaction } from "../config/database.js";
import { AppError } from "../utils/appError.js";
import { generateNextEmployeeId, generateNextPrefixedId } from "../utils/idGenerator.js";
import { hashPassword } from "../utils/passwordUtils.js";
import { toPublicUserDto } from "../utils/userDto.js";
import { escapeLikePattern, toMysqlDatetime } from "../utils/urlSafety.js";
import { revokeAllUserSessions } from "./authService.js";

const PUBLIC_COLUMNS =
  "UserId, EmployeeId, FullName, Email, Role, Department, Phone, LastLoginDate, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive";

export async function listUsers({ search, role, active }) {
  const conditions = ["DeletedAt IS NULL"];
  const params = [];

  if (role && role !== "ALL") {
    conditions.push("Role = ?");
    params.push(role);
  }
  if (active === "ACTIVE") {
    conditions.push("IsActive = 1");
  } else if (active === "INACTIVE") {
    conditions.push("IsActive = 0");
  }
  if (search) {
    const like = `%${escapeLikePattern(search.toLowerCase())}%`;
    conditions.push(
      "(LOWER(FullName) LIKE ? ESCAPE '\\\\' OR LOWER(Email) LIKE ? ESCAPE '\\\\' OR LOWER(EmployeeId) LIKE ? ESCAPE '\\\\')"
    );
    params.push(like, like, like);
  }

  const [rows] = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM users
     WHERE ${conditions.join(" AND ")}
     ORDER BY UpdatedDate DESC, UserId ASC`,
    params
  );

  return rows.map(toPublicUserDto);
}

export async function getUserById(userId) {
  const [rows] = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE UserId = ? AND DeletedAt IS NULL LIMIT 1`,
    [userId]
  );
  if (rows.length === 0) {
    throw new AppError("User account not found.", 404, "USER_NOT_FOUND");
  }
  return toPublicUserDto(rows[0]);
}

export async function getSuggestedEmployeeId(role) {
  const employeeId = await generateNextEmployeeId(pool, role);
  return { employeeId };
}

export async function createUser(payload, actorEmployeeId) {
  const passwordHash = await hashPassword(payload.password);

  return withTransaction(async (conn) => {
    const [existing] = await conn.query(
      `SELECT UserId, DeletedAt FROM users WHERE LOWER(Email) = ? OR UPPER(EmployeeId) = ? LIMIT 1 FOR UPDATE`,
      [payload.email, payload.employeeId]
    );
    if (existing.length > 0) {
      if (existing[0].DeletedAt) {
        throw new AppError(
          "This Email or Employee ID belongs to a previously removed account. Choose a different Email and Employee ID.",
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
    const effectiveDepartment =
      payload.department || (payload.role === "Admin" ? "Administration" : "Customs Operations");

    await conn.query(
      `INSERT INTO users
       (UserId, EmployeeId, FullName, Email, PasswordHash, Role, Department, Phone, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        payload.employeeId,
        payload.name,
        payload.email,
        passwordHash,
        payload.role,
        effectiveDepartment,
        payload.phone,
        actorEmployeeId,
        nowSql,
        actorEmployeeId,
        nowSql,
        payload.isActive ? 1 : 0,
      ]
    );

    const [rows] = await conn.query(
      `SELECT ${PUBLIC_COLUMNS} FROM users WHERE UserId = ? LIMIT 1`,
      [userId]
    );
    return toPublicUserDto(rows[0]);
  });
}

async function countActiveAdmins(conn) {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM users WHERE Role = 'Admin' AND IsActive = 1 AND DeletedAt IS NULL FOR UPDATE`
  );
  return Number(rows[0]?.cnt ?? 0);
}

export async function updateUser(userId, updates, actor) {
  const newPasswordHash = updates.newPassword ? await hashPassword(updates.newPassword) : null;

  return withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      `SELECT ${PUBLIC_COLUMNS} FROM users WHERE UserId = ? AND DeletedAt IS NULL LIMIT 1 FOR UPDATE`,
      [userId]
    );
    if (existingRows.length === 0) {
      throw new AppError("User account not found.", 404, "USER_NOT_FOUND");
    }

    const existing = existingRows[0];
    const nextName = updates.name ?? existing.FullName;
    const nextEmployeeId = updates.employeeId ?? existing.EmployeeId;
    const nextEmail = updates.email ?? existing.Email;
    const nextRole = updates.role ?? existing.Role;
    const nextDepartment = updates.department ?? existing.Department;
    const nextPhone = updates.phone ?? existing.Phone;
    const nextIsActive = updates.isActive !== undefined ? Boolean(updates.isActive) : Boolean(existing.IsActive);

    const [dupRows] = await conn.query(
      `SELECT UserId, DeletedAt FROM users
       WHERE UserId <> ? AND (LOWER(Email) = ? OR UPPER(EmployeeId) = ?)
       LIMIT 1`,
      [userId, nextEmail.toLowerCase(), nextEmployeeId.toUpperCase()]
    );
    if (dupRows.length > 0) {
      if (dupRows[0].DeletedAt) {
        throw new AppError(
          "This Email or Employee ID belongs to a previously removed account.",
          409,
          "DUPLICATE_USER"
        );
      }
      throw new AppError(
        "Another team member already uses this Email or Employee ID.",
        409,
        "DUPLICATE_USER"
      );
    }

    if (actor.id === userId && !nextIsActive) {
      throw new AppError(
        "You cannot disable the account you are currently signed in with.",
        400,
        "SELF_DISABLE_BLOCKED"
      );
    }

    const wasActiveAdmin = existing.Role === "Admin" && Boolean(existing.IsActive);
    const staysActiveAdmin = nextRole === "Admin" && nextIsActive;
    if (wasActiveAdmin && !staysActiveAdmin) {
      const adminCount = await countActiveAdmins(conn);
      if (adminCount <= 1) {
        throw new AppError(
          "At least one active Admin account must remain enabled.",
          400,
          "LAST_ADMIN_GUARD"
        );
      }
    }

    const nowSql = toMysqlDatetime(new Date());
    if (newPasswordHash) {
      await conn.query(
        `UPDATE users
         SET FullName = ?, EmployeeId = ?, Email = ?, Role = ?, Department = ?, Phone = ?, PasswordHash = ?, IsActive = ?, UpdatedBy = ?, UpdatedDate = ?
         WHERE UserId = ?`,
        [
          nextName,
          nextEmployeeId,
          nextEmail,
          nextRole,
          nextDepartment,
          nextPhone,
          newPasswordHash,
          nextIsActive ? 1 : 0,
          actor.employeeId,
          nowSql,
          userId,
        ]
      );
    } else {
      await conn.query(
        `UPDATE users
         SET FullName = ?, EmployeeId = ?, Email = ?, Role = ?, Department = ?, Phone = ?, IsActive = ?, UpdatedBy = ?, UpdatedDate = ?
         WHERE UserId = ?`,
        [
          nextName,
          nextEmployeeId,
          nextEmail,
          nextRole,
          nextDepartment,
          nextPhone,
          nextIsActive ? 1 : 0,
          actor.employeeId,
          nowSql,
          userId,
        ]
      );
    }

    // Revoke active sessions immediately on disable, role change, employeeId change, or password reset
    const shouldRevoke =
      !nextIsActive ||
      nextRole !== existing.Role ||
      nextEmployeeId !== existing.EmployeeId ||
      Boolean(newPasswordHash);

    if (shouldRevoke) {
      const reason = !nextIsActive
        ? "ACCOUNT_DISABLED"
        : nextRole !== existing.Role
        ? "ROLE_CHANGED"
        : newPasswordHash
        ? "PASSWORD_RESET"
        : "PROFILE_SECURITY_UPDATE";
      await revokeAllUserSessions(conn, userId, actor.employeeId, reason);
    }

    const [updatedRows] = await conn.query(
      `SELECT ${PUBLIC_COLUMNS} FROM users WHERE UserId = ? LIMIT 1`,
      [userId]
    );
    return toPublicUserDto(updatedRows[0]);
  });
}

export async function deleteUser(userId, actor) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT ${PUBLIC_COLUMNS} FROM users WHERE UserId = ? AND DeletedAt IS NULL LIMIT 1 FOR UPDATE`,
      [userId]
    );
    if (rows.length === 0) {
      throw new AppError("User account not found.", 404, "USER_NOT_FOUND");
    }
    const existing = rows[0];

    if (actor.id === userId) {
      throw new AppError(
        "You cannot delete your own active session account.",
        400,
        "SELF_DELETE_BLOCKED"
      );
    }

    if (existing.Role === "Admin" && Boolean(existing.IsActive)) {
      const adminCount = await countActiveAdmins(conn);
      if (adminCount <= 1) {
        throw new AppError(
          "Cannot delete the last remaining active Admin account.",
          400,
          "LAST_ADMIN_GUARD"
        );
      }
    }

    const nowSql = toMysqlDatetime(new Date());
    await revokeAllUserSessions(conn, userId, actor.employeeId, "ACCOUNT_DELETED");

    // Soft-delete preserves audit trail references while removing the account from the directory
    await conn.query(
      `UPDATE users
       SET IsActive = 0, DeletedAt = ?, DeletedBy = ?, UpdatedBy = ?, UpdatedDate = ?
       WHERE UserId = ?`,
      [nowSql, actor.employeeId, actor.employeeId, nowSql, userId]
    );

    return toPublicUserDto({ ...existing, IsActive: 0 });
  });
}
