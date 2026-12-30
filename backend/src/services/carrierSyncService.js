import { pool } from "../config/database.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";
import { mapSyncJobRow } from "../utils/dbMappers.js";
// import { SYSTEM_ACTOR } from "../constants/domainConstants.js";
// import { generateNextPrefixedId } from "../utils/idGenerator.js";
// import { isSafeHttpUrl, toMysqlDatetime } from "../utils/urlSafety.js";
// import { updateContainerStatus } from "./containerService.js";

export async function listSyncJobs({ containerId = "" } = {}) {
  const conditions = ["1 = 1"];
  const params = [];

  if (containerId) {
    conditions.push("j.ContainerId = ?");
    params.push(containerId);
  }

  const [rows] = await pool.query(
    `SELECT
       j.*,
       sc.CompanyName
     FROM carrier_sync_jobs j
     LEFT JOIN shipping_companies sc ON sc.CompanyId = j.ShippingCompanyId
     WHERE ${conditions.join(" AND ")}
     ORDER BY j.ExecutedAt DESC, j.JobId DESC`,
    params
  );

  return {
    automationEnabled: env.RPA_ENABLED,
    jobs: rows.map(mapSyncJobRow),
  };
}

export async function deleteSyncJob(jobId) {
  const [result] = await pool.query(`DELETE FROM carrier_sync_jobs WHERE JobId = ?`, [jobId]);
  if (result.affectedRows === 0) {
    throw new AppError("Sync record not found.", 404, "SYNC_JOB_NOT_FOUND");
  }
  return { deletedJobId: jobId };
}

/**
 * Automated Carrier Sync / External AI RPA service placeholder.
 * Intentionally kept disabled (commented out below) until the external AI RPA
 * service endpoint and credentials are provisioned via .env (RPA_ENABLED=true).
 */
export async function triggerCarrierSync(containerId) {
  void containerId;

  if (!env.RPA_ENABLED) {
    throw new AppError(
      "Automated carrier portal sync is currently disabled in this environment.",
      501,
      "AUTOMATION_NOT_ENABLED"
    );
  }

  throw new AppError(
    "Automated carrier sync integration is not configured yet.",
    501,
    "AUTOMATION_NOT_CONFIGURED"
  );

  /*
  // =========================================================================
  // FUTURE AI RPA INTEGRATION TEMPLATE (uncomment when RPA endpoint is ready)
  // =========================================================================
  if (!isSafeHttpUrl(env.RPA_SERVICE_URL, { blockPrivateHosts: true })) {
    throw new AppError("Configured automation endpoint is invalid.", 500, "INVALID_RPA_URL");
  }

  const [rows] = await pool.query(
    `SELECT c.ContainerId, c.SourcePort, c.DestinationPort, c.Status,
            sc.CompanyId, sc.CompanyName, sc.OnlineTrackingAvailable, sc.OnlineTrackingUrl, sc.Status AS CompanyStatus
     FROM containers c
     INNER JOIN shipping_companies sc ON sc.CompanyId = c.ShippingCompanyId
     WHERE c.ContainerId = ?
     LIMIT 1`,
    [containerId]
  );

  const row = rows[0];
  if (!row) {
    throw new AppError("Container not found.", 404, "CONTAINER_NOT_FOUND");
  }
  if (row.CompanyStatus !== "Active" || !row.OnlineTrackingAvailable || !isSafeHttpUrl(row.OnlineTrackingUrl, { blockPrivateHosts: true })) {
    throw new AppError("Online tracking is unavailable for this carrier.", 400, "ONLINE_TRACKING_UNAVAILABLE");
  }

  const startedMs = Date.now();
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), env.RPA_TIMEOUT_MS);

  try {
    const response = await fetch(env.RPA_SERVICE_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(env.RPA_API_KEY ? { "X-API-Key": env.RPA_API_KEY } : {}),
      },
      body: JSON.stringify({
        url: row.OnlineTrackingUrl,
        goal: "Extract latest shipment status, location, vessel, and milestone note for container",
        data: {
          containerId: row.ContainerId,
          shippingCompany: row.CompanyName,
          sourcePort: row.SourcePort,
          destinationPort: row.DestinationPort,
        },
      }),
    });

    if (!response.ok) {
      throw new AppError("Automated carrier portal check failed.", 502, "RPA_UPSTREAM_ERROR");
    }

    const result = await response.json();
    const durationSec = Math.max(1, Math.round((Date.now() - startedMs) / 1000));
    const extractedStatus = result?.status || row.Status;
    const summary = String(result?.summary || `Automated sync verified ${extractedStatus}.`).slice(0, 1000);

    await updateContainerStatus(
      row.ContainerId,
      {
        newStatus: extractedStatus,
        comment: summary,
        location: result?.location || row.DestinationPort,
        milestoneTitle: "Automated Carrier Portal Sync",
        vesselName: result?.vesselName || row.CompanyName,
      },
      SYSTEM_ACTOR
    );

    const jobId = await generateNextPrefixedId(pool, {
      table: "carrier_sync_jobs",
      column: "JobId",
      prefix: "SYNC-",
      padLength: 4,
      minBase: 9050,
    });
    const nowSql = toMysqlDatetime(new Date());

    await pool.query(
      `INSERT INTO carrier_sync_jobs
       (JobId, ContainerId, ShippingCompanyId, PortalUrl, DurationSec, JobStatus, ExtractedStatus, ExecutedAt, Summary, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive)
       VALUES (?, ?, ?, ?, ?, 'Completed', ?, ?, ?, ?, ?, ?, ?, 1)`,
      [jobId, row.ContainerId, row.CompanyId, row.OnlineTrackingUrl, durationSec, extractedStatus, nowSql, summary, SYSTEM_ACTOR, nowSql, SYSTEM_ACTOR, nowSql]
    );

    return { jobId, containerId: row.ContainerId, extractedStatus, durationSec, summary };
  } finally {
    clearTimeout(timeoutHandle);
  }
  */
}
