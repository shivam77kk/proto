import { pool } from "../config/database.js";
import { env } from "../config/env.js";
import { getDelayInfo } from "../utils/delayUtils.js";

/**
 * Returns strictly non-PII aggregate workspace metrics and public carrier names
 * for the unauthenticated marketing landing page. Never emits customer names,
 * emails, phones, addresses, container IDs, or user records.
 */
export async function getPublicOverviewMetrics() {
  const nowMs = Date.now();

  const [
    [containerRows],
    [companyRows],
    [trackingCountRows],
    [syncCountRows],
  ] = await Promise.all([
    pool.query(`SELECT Status, Eta FROM containers`),
    pool.query(
      `SELECT CompanyName, OnlineTrackingAvailable, Status
       FROM shipping_companies
       WHERE Status = 'Active'
       ORDER BY CompanyName ASC`
    ),
    pool.query(`SELECT COUNT(*) AS totalMilestones FROM container_tracking`),
    pool.query(`SELECT COUNT(*) AS totalSyncJobs FROM carrier_sync_jobs`),
  ]);

  let activeContainers = 0;
  let deliveredCount = 0;
  let delayedCount = 0;
  let onScheduleActive = 0;

  for (const row of containerRows) {
    if (row.Status === "Archived") continue;
    activeContainers += 1;
    if (row.Status === "Delivered") {
      deliveredCount += 1;
      continue;
    }
    const delay = getDelayInfo({ status: row.Status, eta: row.Eta }, nowMs);
    if (delay.isDelayed) {
      delayedCount += 1;
    } else {
      onScheduleActive += 1;
    }
  }

  const scheduleHealthPct = activeContainers
    ? Math.round(((onScheduleActive + deliveredCount) / activeContainers) * 100)
    : 100;

  const onlineCarriers = companyRows.filter((c) => Boolean(c.OnlineTrackingAvailable)).length;

  return {
    totalContainers: containerRows.length,
    activeContainers,
    activeCarriers: companyRows.length,
    onlineCarriers,
    delayedCount,
    scheduleHealthPct,
    totalMilestones: Number(trackingCountRows[0]?.totalMilestones ?? 0),
    totalSyncJobs: Number(syncCountRows[0]?.totalSyncJobs ?? 0),
    automationEnabled: env.RPA_ENABLED,
    carrierNames: companyRows.map((c) => c.CompanyName),
  };
}
