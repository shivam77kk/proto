import { pool, withTransaction } from "../config/database.js";
import { AppError } from "../utils/appError.js";
import { mapShippingCompanyRow } from "../utils/dbMappers.js";
import { generateNextPrefixedId } from "../utils/idGenerator.js";
import { escapeLikePattern, isSafeHttpUrl, toMysqlDatetime } from "../utils/urlSafety.js";

const SELECT_WITH_COUNT = `
  SELECT
    sc.CompanyId,
    sc.CompanyName,
    sc.OnlineTrackingAvailable,
    sc.OnlineTrackingUrl,
    sc.Status,
    sc.CreatedBy,
    sc.CreatedDate,
    sc.UpdatedBy,
    sc.UpdatedDate,
    sc.IsActive,
    COUNT(c.ContainerId) AS ContainerCount
  FROM shipping_companies sc
  LEFT JOIN containers c ON c.ShippingCompanyId = sc.CompanyId
`;

export async function listShippingCompanies({ search, tracking, status }) {
  const conditions = ["1 = 1"];
  const params = [];

  if (status && status !== "ALL") {
    conditions.push("sc.Status = ?");
    params.push(status);
  }
  if (tracking === "AVAILABLE") {
    conditions.push("sc.OnlineTrackingAvailable = 1");
  } else if (tracking === "MANUAL") {
    conditions.push("sc.OnlineTrackingAvailable = 0");
  }
  if (search) {
    const like = `%${escapeLikePattern(search.toLowerCase())}%`;
    conditions.push(
      "(LOWER(sc.CompanyName) LIKE ? ESCAPE '\\\\' OR LOWER(sc.OnlineTrackingUrl) LIKE ? ESCAPE '\\\\')"
    );
    params.push(like, like);
  }

  const [rows] = await pool.query(
    `${SELECT_WITH_COUNT}
     WHERE ${conditions.join(" AND ")}
     GROUP BY sc.CompanyId
     ORDER BY sc.UpdatedDate DESC, sc.CompanyId ASC`,
    params
  );

  return rows.map(mapShippingCompanyRow);
}

export async function getShippingCompanyById(companyId) {
  const [rows] = await pool.query(
    `${SELECT_WITH_COUNT}
     WHERE sc.CompanyId = ?
     GROUP BY sc.CompanyId
     LIMIT 1`,
    [companyId]
  );
  if (rows.length === 0) {
    throw new AppError("Shipping company not found.", 404, "COMPANY_NOT_FOUND");
  }
  return mapShippingCompanyRow(rows[0]);
}

export async function createShippingCompany(payload, actorEmployeeId) {
  const onlineTrackingAvailable = Boolean(payload.onlineTrackingAvailable);
  const onlineTrackingUrl = onlineTrackingAvailable ? payload.onlineTrackingUrl.trim() : "";
  const status = payload.status === "Inactive" ? "Inactive" : "Active";

  if (onlineTrackingAvailable && !isSafeHttpUrl(onlineTrackingUrl, { blockPrivateHosts: true })) {
    throw new AppError(
      "Please enter a valid public Tracking Portal URL (starting with https:// or http://).",
      400,
      "INVALID_URL"
    );
  }

  return withTransaction(async (conn) => {
    const [dup] = await conn.query(
      `SELECT CompanyId FROM shipping_companies WHERE LOWER(CompanyName) = ? LIMIT 1`,
      [payload.name.toLowerCase()]
    );
    if (dup.length > 0) {
      throw new AppError(
        "A shipping company with this name already exists.",
        409,
        "DUPLICATE_COMPANY"
      );
    }

    const companyId = await generateNextPrefixedId(conn, {
      table: "shipping_companies",
      column: "CompanyId",
      prefix: "SC-",
      padLength: 2,
      minBase: 1,
    });
    const nowSql = toMysqlDatetime(new Date());

    await conn.query(
      `INSERT INTO shipping_companies
       (CompanyId, CompanyName, OnlineTrackingAvailable, OnlineTrackingUrl, Status, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        companyId,
        payload.name,
        onlineTrackingAvailable ? 1 : 0,
        onlineTrackingUrl,
        status,
        actorEmployeeId,
        nowSql,
        actorEmployeeId,
        nowSql,
        status === "Active" ? 1 : 0,
      ]
    );

    const [rows] = await conn.query(
      `${SELECT_WITH_COUNT} WHERE sc.CompanyId = ? GROUP BY sc.CompanyId LIMIT 1`,
      [companyId]
    );
    return mapShippingCompanyRow(rows[0]);
  });
}

export async function updateShippingCompany(companyId, updates, actorEmployeeId) {
  return withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      `SELECT * FROM shipping_companies WHERE CompanyId = ? LIMIT 1 FOR UPDATE`,
      [companyId]
    );
    if (existingRows.length === 0) {
      throw new AppError("Shipping company not found.", 404, "COMPANY_NOT_FOUND");
    }

    const existing = existingRows[0];
    const nextName = updates.name ?? existing.CompanyName;
    const nextOnline =
      updates.onlineTrackingAvailable !== undefined
        ? Boolean(updates.onlineTrackingAvailable)
        : Boolean(existing.OnlineTrackingAvailable);
    const rawUrl =
      updates.onlineTrackingUrl !== undefined
        ? updates.onlineTrackingUrl.trim()
        : existing.OnlineTrackingUrl;
    const nextUrl = nextOnline ? rawUrl : "";
    const nextStatus = updates.status ?? existing.Status;

    if (nextOnline && !isSafeHttpUrl(nextUrl, { blockPrivateHosts: true })) {
      throw new AppError(
        "Please enter a valid public Tracking Portal URL (starting with https:// or http://).",
        400,
        "INVALID_URL"
      );
    }

    const [dup] = await conn.query(
      `SELECT CompanyId FROM shipping_companies WHERE CompanyId <> ? AND LOWER(CompanyName) = ? LIMIT 1`,
      [companyId, nextName.toLowerCase()]
    );
    if (dup.length > 0) {
      throw new AppError(
        "Another shipping company already uses this name.",
        409,
        "DUPLICATE_COMPANY"
      );
    }

    const nowSql = toMysqlDatetime(new Date());
    await conn.query(
      `UPDATE shipping_companies
       SET CompanyName = ?, OnlineTrackingAvailable = ?, OnlineTrackingUrl = ?, Status = ?, IsActive = ?, UpdatedBy = ?, UpdatedDate = ?
       WHERE CompanyId = ?`,
      [
        nextName,
        nextOnline ? 1 : 0,
        nextUrl,
        nextStatus,
        nextStatus === "Active" ? 1 : 0,
        actorEmployeeId,
        nowSql,
        companyId,
      ]
    );

    const [rows] = await conn.query(
      `${SELECT_WITH_COUNT} WHERE sc.CompanyId = ? GROUP BY sc.CompanyId LIMIT 1`,
      [companyId]
    );
    return mapShippingCompanyRow(rows[0]);
  });
}

export async function deleteShippingCompany(companyId, reassignToCompanyId, actorEmployeeId) {
  return withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      `SELECT CompanyId, CompanyName FROM shipping_companies WHERE CompanyId = ? LIMIT 1 FOR UPDATE`,
      [companyId]
    );
    if (existingRows.length === 0) {
      throw new AppError("Shipping company not found.", 404, "COMPANY_NOT_FOUND");
    }
    const existing = existingRows[0];

    const [countRows] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM containers WHERE ShippingCompanyId = ? FOR UPDATE`,
      [companyId]
    );
    const assignedCount = Number(countRows[0]?.cnt ?? 0);

    if (assignedCount > 0 && !reassignToCompanyId) {
      throw new AppError(
        `Cannot delete ${existing.CompanyName} while ${assignedCount} container(s) are assigned to it. Choose a replacement carrier first.`,
        409,
        "HAS_CONTAINERS",
        { assignedCount }
      );
    }

    if (reassignToCompanyId) {
      if (reassignToCompanyId === companyId) {
        throw new AppError(
          "Replacement shipping company must be different from the one being deleted.",
          400,
          "INVALID_REASSIGN_TARGET"
        );
      }
      const [targetRows] = await conn.query(
        `SELECT CompanyId FROM shipping_companies WHERE CompanyId = ? LIMIT 1 FOR UPDATE`,
        [reassignToCompanyId]
      );
      if (targetRows.length === 0) {
        throw new AppError(
          "Selected replacement shipping company was not found.",
          404,
          "TARGET_COMPANY_NOT_FOUND"
        );
      }

      const nowSql = toMysqlDatetime(new Date());
      await conn.query(
        `UPDATE containers SET ShippingCompanyId = ?, UpdatedBy = ?, UpdatedDate = ? WHERE ShippingCompanyId = ?`,
        [reassignToCompanyId, actorEmployeeId, nowSql, companyId]
      );
      await conn.query(
        `UPDATE carrier_sync_jobs SET ShippingCompanyId = ?, UpdatedBy = ?, UpdatedDate = ? WHERE ShippingCompanyId = ?`,
        [reassignToCompanyId, actorEmployeeId, nowSql, companyId]
      );
    } else {
      // Ensure zero orphaned sync jobs even if container count is 0
      await conn.query(`DELETE FROM carrier_sync_jobs WHERE ShippingCompanyId = ?`, [companyId]);
    }

    await conn.query(`DELETE FROM shipping_companies WHERE CompanyId = ?`, [companyId]);

    return {
      deletedCompanyId: existing.CompanyId,
      deletedCompanyName: existing.CompanyName,
      reassignedCount: assignedCount,
    };
  });
}
