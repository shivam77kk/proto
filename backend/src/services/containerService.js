import { pool, withTransaction } from "../config/database.js";
import { CONTAINER_SORT_MAP } from "../constants/domainConstants.js";
import { AppError } from "../utils/appError.js";
import { mapContainerRow, mapShippingCompanyRow, mapTrackingRow } from "../utils/dbMappers.js";
import { generateNextPrefixedId } from "../utils/idGenerator.js";
import { escapeLikePattern, toMysqlDatetime } from "../utils/urlSafety.js";

const STATUS_LABELS = {
  YetToStart: "Yet To Start",
  InTransit: "In Transit",
  Arrived: "Arrived",
  Delivered: "Delivered",
  Archived: "Archived",
};

const CONTAINER_SELECT = `
  SELECT
    c.ContainerId,
    c.SourcePort,
    c.DestinationPort,
    c.Eta,
    c.ShippingCompanyId,
    c.CustomerName,
    c.ItemName,
    c.Address,
    c.CustomerPhone,
    c.CustomerEmail,
    c.Status,
    c.CreatedBy,
    c.CreatedDate,
    c.UpdatedBy,
    c.UpdatedDate,
    c.IsActive,
    sc.CompanyName,
    sc.OnlineTrackingAvailable,
    sc.OnlineTrackingUrl,
    sc.Status AS CompanyStatus,
    (SELECT COUNT(*) FROM container_tracking ct WHERE ct.ContainerId = c.ContainerId) AS TrackingCount,
    (SELECT COUNT(*) FROM carrier_sync_jobs csj WHERE csj.ContainerId = c.ContainerId) AS SyncJobCount
  FROM containers c
  INNER JOIN shipping_companies sc ON sc.CompanyId = c.ShippingCompanyId
`;

export async function listContainers({ scope, status, companyId, search, sort }) {
  const conditions = ["1 = 1"];
  const params = [];

  if (scope === "ACTIVE") {
    conditions.push("c.Status <> 'Archived'");
  } else if (scope === "ARCHIVED") {
    conditions.push("c.Status = 'Archived'");
  }

  if (status && status !== "ALL") {
    conditions.push("c.Status = ?");
    params.push(status);
  }
  if (companyId && companyId !== "ALL") {
    conditions.push("c.ShippingCompanyId = ?");
    params.push(companyId);
  }
  if (search) {
    const like = `%${escapeLikePattern(search.toLowerCase())}%`;
    conditions.push(
      "(LOWER(c.ContainerId) LIKE ? ESCAPE '\\\\' OR LOWER(c.CustomerName) LIKE ? ESCAPE '\\\\' OR LOWER(c.ItemName) LIKE ? ESCAPE '\\\\' OR LOWER(c.SourcePort) LIKE ? ESCAPE '\\\\' OR LOWER(c.DestinationPort) LIKE ? ESCAPE '\\\\' OR LOWER(sc.CompanyName) LIKE ? ESCAPE '\\\\')"
    );
    params.push(like, like, like, like, like, like);
  }

  const orderBy = CONTAINER_SORT_MAP[sort] || CONTAINER_SORT_MAP.UPDATED_DESC;
  const nowMs = Date.now();

  const [rows] = await pool.query(
    `${CONTAINER_SELECT}
     WHERE ${conditions.join(" AND ")}
     ORDER BY ${orderBy}`,
    params
  );

  let mapped = rows.map((row) => mapContainerRow(row, nowMs));
  if (scope === "DELAYED") {
    mapped = mapped.filter((item) => item.status !== "Archived" && item.delay.isDelayed);
  }
  return mapped;
}

export async function getContainerDetail(containerId) {
  const [rows] = await pool.query(
    `${CONTAINER_SELECT}
     WHERE c.ContainerId = ?
     LIMIT 1`,
    [containerId]
  );
  if (rows.length === 0) {
    throw new AppError("Container not found.", 404, "CONTAINER_NOT_FOUND");
  }

  const nowMs = Date.now();
  const container = mapContainerRow(rows[0], nowMs);

  const [companyRows] = await pool.query(
    `SELECT sc.*, (SELECT COUNT(*) FROM containers cc WHERE cc.ShippingCompanyId = sc.CompanyId) AS ContainerCount
     FROM shipping_companies sc
     WHERE sc.CompanyId = ?
     LIMIT 1`,
    [container.shippingCompanyId]
  );
  const company = mapShippingCompanyRow(companyRows[0]);

  const [trackingRows] = await pool.query(
    `SELECT * FROM container_tracking
     WHERE ContainerId = ?
     ORDER BY UpdatedDate DESC, TrackingId DESC`,
    [containerId]
  );

  const [syncRows] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM carrier_sync_jobs WHERE ContainerId = ?`,
    [containerId]
  );

  return {
    container,
    company,
    delay: container.delay,
    trackingLogs: trackingRows.map(mapTrackingRow),
    syncJobCount: Number(syncRows[0]?.cnt ?? 0),
  };
}

export async function createContainer(payload, actorEmployeeId) {
  return withTransaction(async (conn) => {
    const [dup] = await conn.query(
      `SELECT ContainerId FROM containers WHERE ContainerId = ? LIMIT 1`,
      [payload.containerId]
    );
    if (dup.length > 0) {
      throw new AppError(`Container ${payload.containerId} already exists.`, 409, "DUPLICATE_CONTAINER");
    }

    const [companyRows] = await conn.query(
      `SELECT CompanyId, Status FROM shipping_companies WHERE CompanyId = ? LIMIT 1`,
      [payload.shippingCompanyId]
    );
    if (companyRows.length === 0) {
      throw new AppError("Please select an existing shipping company.", 400, "INVALID_COMPANY");
    }
    if (companyRows[0].Status !== "Active") {
      throw new AppError(
        "Selected shipping company is inactive. Choose an active carrier.",
        400,
        "INACTIVE_COMPANY"
      );
    }

    const etaSql = payload.eta ? toMysqlDatetime(payload.eta) : null;
    const nowSql = toMysqlDatetime(new Date());

    await conn.query(
      `INSERT INTO containers
       (ContainerId, SourcePort, DestinationPort, Eta, ShippingCompanyId, CustomerName, ItemName, Address, CustomerPhone, CustomerEmail, Status, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        payload.containerId,
        payload.sourcePort,
        payload.destinationPort,
        etaSql,
        payload.shippingCompanyId,
        payload.customerName,
        payload.itemName,
        payload.address,
        payload.customerPhone,
        payload.customerEmail,
        payload.status,
        actorEmployeeId,
        nowSql,
        actorEmployeeId,
        nowSql,
      ]
    );

    const trackingId = await generateNextPrefixedId(conn, {
      table: "container_tracking",
      column: "TrackingId",
      prefix: "TRK-",
      padLength: 4,
      minBase: 1001,
    });

    const comment =
      payload.initialComment ||
      `Container registered under ${STATUS_LABELS[payload.status] || payload.status} status.`;

    await conn.query(
      `INSERT INTO container_tracking
       (TrackingId, ContainerId, OldStatus, NewStatus, Location, MilestoneTitle, VesselName, Comment, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, NULL, ?, ?, 'Container Registered', 'Origin Booking', ?, ?, ?, ?, ?, 1)`,
      [
        trackingId,
        payload.containerId,
        payload.status,
        payload.sourcePort,
        comment,
        actorEmployeeId,
        nowSql,
        actorEmployeeId,
        nowSql,
      ]
    );

    const [createdRows] = await conn.query(
      `${CONTAINER_SELECT} WHERE c.ContainerId = ? LIMIT 1`,
      [payload.containerId]
    );
    const [trackRows] = await conn.query(
      `SELECT * FROM container_tracking WHERE TrackingId = ? LIMIT 1`,
      [trackingId]
    );

    return {
      container: mapContainerRow(createdRows[0]),
      trackingEntry: mapTrackingRow(trackRows[0]),
    };
  });
}

export async function updateContainer(containerId, updates, actorEmployeeId) {
  return withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      `SELECT * FROM containers WHERE ContainerId = ? LIMIT 1 FOR UPDATE`,
      [containerId]
    );
    if (existingRows.length === 0) {
      throw new AppError("Container not found.", 404, "CONTAINER_NOT_FOUND");
    }
    const existing = existingRows[0];

    const nextCompanyId = updates.shippingCompanyId ?? existing.ShippingCompanyId;
    if (updates.shippingCompanyId && updates.shippingCompanyId !== existing.ShippingCompanyId) {
      const [companyRows] = await conn.query(
        `SELECT CompanyId, Status FROM shipping_companies WHERE CompanyId = ? LIMIT 1`,
        [nextCompanyId]
      );
      if (companyRows.length === 0) {
        throw new AppError("Selected shipping company does not exist.", 400, "INVALID_COMPANY");
      }
      if (companyRows[0].Status !== "Active") {
        throw new AppError(
          "Selected shipping company is inactive. Choose an active carrier.",
          400,
          "INACTIVE_COMPANY"
        );
      }
    }

    const nextSourcePort = updates.sourcePort ?? existing.SourcePort;
    const nextDestPort = updates.destinationPort ?? existing.DestinationPort;
    const nextCustomerName = updates.customerName ?? existing.CustomerName;
    const nextItemName = updates.itemName ?? existing.ItemName;
    const nextAddress = updates.address ?? existing.Address;
    const nextPhone = updates.customerPhone ?? existing.CustomerPhone;
    const nextEmail = updates.customerEmail ?? existing.CustomerEmail;
    const nextStatus = updates.status ?? existing.Status;

    let nextEta = existing.Eta;
    if (updates.eta !== undefined) {
      nextEta = updates.eta === "" ? null : toMysqlDatetime(updates.eta);
    }

    const nowSql = toMysqlDatetime(new Date());
    await conn.query(
      `UPDATE containers
       SET SourcePort = ?, DestinationPort = ?, Eta = ?, ShippingCompanyId = ?, CustomerName = ?, ItemName = ?, Address = ?, CustomerPhone = ?, CustomerEmail = ?, Status = ?, UpdatedBy = ?, UpdatedDate = ?
       WHERE ContainerId = ?`,
      [
        nextSourcePort,
        nextDestPort,
        nextEta,
        nextCompanyId,
        nextCustomerName,
        nextItemName,
        nextAddress,
        nextPhone,
        nextEmail,
        nextStatus,
        actorEmployeeId,
        nowSql,
        containerId,
      ]
    );

    const statusChanged = nextStatus !== existing.Status;
    let trackingEntry = null;
    if (statusChanged) {
      const trackingId = await generateNextPrefixedId(conn, {
        table: "container_tracking",
        column: "TrackingId",
        prefix: "TRK-",
        padLength: 4,
        minBase: 1001,
      });
      const comment =
        updates.statusComment ||
        `Shipment updated from ${STATUS_LABELS[existing.Status] || existing.Status} to ${STATUS_LABELS[nextStatus] || nextStatus}.`;

      await conn.query(
        `INSERT INTO container_tracking
         (TrackingId, ContainerId, OldStatus, NewStatus, Location, MilestoneTitle, VesselName, Comment, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
         VALUES (?, ?, ?, ?, ?, ?, 'Operations Update', ?, ?, ?, ?, ?, 1)`,
        [
          trackingId,
          containerId,
          existing.Status,
          nextStatus,
          nextStatus === "YetToStart" ? nextSourcePort : nextDestPort,
          `Status Updated to ${STATUS_LABELS[nextStatus] || nextStatus}`,
          comment,
          actorEmployeeId,
          nowSql,
          actorEmployeeId,
          nowSql,
        ]
      );

      const [trackRows] = await conn.query(
        `SELECT * FROM container_tracking WHERE TrackingId = ? LIMIT 1`,
        [trackingId]
      );
      trackingEntry = mapTrackingRow(trackRows[0]);
    }

    const [updatedRows] = await conn.query(
      `${CONTAINER_SELECT} WHERE c.ContainerId = ? LIMIT 1`,
      [containerId]
    );

    return {
      container: mapContainerRow(updatedRows[0]),
      statusChanged,
      trackingEntry,
    };
  });
}

export async function updateContainerStatus(containerId, payload, actorEmployeeId) {
  return withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      `SELECT * FROM containers WHERE ContainerId = ? LIMIT 1 FOR UPDATE`,
      [containerId]
    );
    if (existingRows.length === 0) {
      throw new AppError("Container not found.", 404, "CONTAINER_NOT_FOUND");
    }
    const existing = existingRows[0];
    const nowSql = toMysqlDatetime(new Date());

    await conn.query(
      `UPDATE containers SET Status = ?, UpdatedBy = ?, UpdatedDate = ? WHERE ContainerId = ?`,
      [payload.newStatus, actorEmployeeId, nowSql, containerId]
    );

    const trackingId = await generateNextPrefixedId(conn, {
      table: "container_tracking",
      column: "TrackingId",
      prefix: "TRK-",
      padLength: 4,
      minBase: 1001,
    });

    const location =
      payload.location ||
      (payload.newStatus === "YetToStart" ? existing.SourcePort : existing.DestinationPort);
    const milestoneTitle =
      payload.milestoneTitle || `Status: ${STATUS_LABELS[payload.newStatus] || payload.newStatus}`;
    const vesselName =
      payload.vesselName ||
      (actorEmployeeId === "System" ? "Automated Carrier Portal" : "CHA Operations");

    await conn.query(
      `INSERT INTO container_tracking
       (TrackingId, ContainerId, OldStatus, NewStatus, Location, MilestoneTitle, VesselName, Comment, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        trackingId,
        containerId,
        existing.Status,
        payload.newStatus,
        location,
        milestoneTitle,
        vesselName,
        payload.comment,
        actorEmployeeId,
        nowSql,
        actorEmployeeId,
        nowSql,
      ]
    );

    const [updatedRows] = await conn.query(
      `${CONTAINER_SELECT} WHERE c.ContainerId = ? LIMIT 1`,
      [containerId]
    );
    const [trackRows] = await conn.query(
      `SELECT * FROM container_tracking WHERE TrackingId = ? LIMIT 1`,
      [trackingId]
    );

    return {
      container: mapContainerRow(updatedRows[0]),
      trackingEntry: mapTrackingRow(trackRows[0]),
    };
  });
}

export async function deleteContainer(containerId) {
  return withTransaction(async (conn) => {
    const [existingRows] = await conn.query(
      `SELECT ContainerId FROM containers WHERE ContainerId = ? LIMIT 1 FOR UPDATE`,
      [containerId]
    );
    if (existingRows.length === 0) {
      throw new AppError("Container not found.", 404, "CONTAINER_NOT_FOUND");
    }

    const [trackCount] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM container_tracking WHERE ContainerId = ?`,
      [containerId]
    );
    const [syncCount] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM carrier_sync_jobs WHERE ContainerId = ?`,
      [containerId]
    );

    await conn.query(`DELETE FROM containers WHERE ContainerId = ?`, [containerId]);

    return {
      deletedContainerId: containerId,
      removedTracking: Number(trackCount[0]?.cnt ?? 0),
      removedSyncJobs: Number(syncCount[0]?.cnt ?? 0),
    };
  });
}
