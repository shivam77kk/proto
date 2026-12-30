import { pool } from "../config/database.js";
import { SYSTEM_ACTOR } from "../constants/domainConstants.js";
import { mapContainerRow, mapShippingCompanyRow, mapTrackingRow, splitPortLabel } from "../utils/dbMappers.js";
import { getDelayInfo } from "../utils/delayUtils.js";
import { toPublicUserDto } from "../utils/userDto.js";

async function loadCoreSnapshot(nowMs = Date.now()) {
  const [
    [containerRows],
    [companyRows],
    [trackingRows],
    [syncRows],
    [trendRows],
    [userRows],
  ] = await Promise.all([
    pool.query(`
      SELECT
        c.*,
        sc.CompanyName,
        sc.OnlineTrackingAvailable,
        sc.OnlineTrackingUrl,
        sc.Status AS CompanyStatus
      FROM containers c
      INNER JOIN shipping_companies sc ON sc.CompanyId = c.ShippingCompanyId
      ORDER BY c.UpdatedDate DESC
    `),
    pool.query(`
      SELECT
        sc.*,
        COUNT(c.ContainerId) AS ContainerCount
      FROM shipping_companies sc
      LEFT JOIN containers c ON c.ShippingCompanyId = sc.CompanyId
      GROUP BY sc.CompanyId
      ORDER BY sc.UpdatedDate DESC, sc.CompanyId ASC
    `),
    pool.query(`
      SELECT * FROM container_tracking
      ORDER BY UpdatedDate DESC, TrackingId DESC
    `),
    pool.query(`SELECT JobId, JobStatus FROM carrier_sync_jobs`),
    pool.query(`SELECT * FROM clearance_trends ORDER BY SortOrder ASC`),
    pool.query(`
      SELECT UserId, EmployeeId, FullName, Email, Role, Department, Phone, LastLoginDate, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate, IsActive
      FROM users
      WHERE DeletedAt IS NULL
      ORDER BY UpdatedDate DESC
    `),
  ]);

  const containers = containerRows.map((row) => mapContainerRow(row, nowMs));
  const companies = companyRows.map(mapShippingCompanyRow);
  const tracking = trackingRows.map(mapTrackingRow);
  const users = userRows.map(toPublicUserDto);

  const activeContainers = containers.filter((c) => c.status !== "Archived");
  const archivedContainers = containers.filter((c) => c.status === "Archived");

  const statusCounts = {
    YetToStart: 0,
    InTransit: 0,
    Arrived: 0,
    Delivered: 0,
    Archived: 0,
  };
  for (const c of containers) {
    if (statusCounts[c.status] !== undefined) {
      statusCounts[c.status] += 1;
    }
  }

  const agingBuckets = {
    "On Schedule": 0,
    "1–2 Days Delay": 0,
    "3–5 Days Delay": 0,
    "6–10 Days Delay": 0,
    "10+ Days Critical": 0,
  };

  const delayedList = [];
  for (const c of activeContainers) {
    const delay = getDelayInfo(c, nowMs);
    if (delay.bucket !== "Completed" && agingBuckets[delay.bucket] !== undefined) {
      agingBuckets[delay.bucket] += 1;
    }
    if (delay.isDelayed) {
      delayedList.push({ ...c, delay });
    }
  }
  delayedList.sort((a, b) => b.delay.delayDays - a.delay.delayDays);

  const autoTrackedUpdates = tracking.filter((t) => t.updatedBy === SYSTEM_ACTOR).length;
  const manualUpdates = tracking.length - autoTrackedUpdates;

  const completedSyncs = syncRows.filter((j) =>
    String(j.JobStatus || "").toLowerCase().includes("completed")
  ).length;
  const syncSuccessRatePct = syncRows.length
    ? Math.round((completedSyncs / syncRows.length) * 100)
    : 100;

  const onScheduleActive = agingBuckets["On Schedule"];
  const scheduleHealthPct = activeContainers.length
    ? Math.round(((onScheduleActive + statusCounts.Delivered) / activeContainers.length) * 100)
    : 100;

  const baseTrend = trendRows.map((row) => ({
    week: row.WeekLabel,
    cleared: Number(row.ClearedCount),
    inTransit: Number(row.InTransitCount),
    delayed: Number(row.DelayedCount),
    autoSynced: Number(row.AutoSyncedCount),
    manual: Number(row.ManualCount),
  }));

  const liveTrend = baseTrend.map((pt, idx) =>
    idx === baseTrend.length - 1
      ? {
          ...pt,
          cleared: statusCounts.Delivered + statusCounts.Archived,
          inTransit: statusCounts.InTransit,
          delayed: delayedList.length,
          autoSynced: autoTrackedUpdates,
          manual: manualUpdates,
        }
      : pt
  );

  const carrierLoad = companies.map((sc) => {
    const isOnlineActive = Boolean(sc.onlineTrackingAvailable && sc.status === "Active");
    return {
      id: sc.id,
      name: (sc.name || "Carrier").split(" (")[0],
      AutoSynced: isOnlineActive ? sc.containerCount : 0,
      Manual: isOnlineActive ? 0 : sc.containerCount,
      total: sc.containerCount,
    };
  });

  const portMap = {};
  for (const c of activeContainers) {
    const dst = splitPortLabel(c.destinationPort).code;
    if (!portMap[dst]) {
      portMap[dst] = { port: dst, YetToStart: 0, InTransit: 0, Arrived: 0, Delivered: 0 };
    }
    if (portMap[dst][c.status] !== undefined) {
      portMap[dst][c.status] += 1;
    }
  }

  return {
    totalContainers: containers.length,
    activeCount: activeContainers.length,
    archivedCount: archivedContainers.length,
    delayedCount: delayedList.length,
    delayedList,
    statusCounts,
    agingBuckets,
    totalUsers: users.length,
    activeUsers: users.filter((u) => u.isActive).length,
    adminCount: users.filter((u) => u.role === "Admin").length,
    omCount: users.filter((u) => u.role === "OperationManager").length,
    totalCompanies: companies.length,
    activeCompanies: companies.filter((sc) => sc.status === "Active").length,
    trackableCompanies: companies.filter((sc) => sc.onlineTrackingAvailable && sc.status === "Active")
      .length,
    rpaJobCount: syncRows.length,
    syncSuccessRatePct,
    scheduleHealthPct,
    autoTrackedUpdates,
    manualUpdates,
    liveTrend,
    carrierLoad,
    portWorkload: Object.values(portMap),
    recentCarriers: companies.slice(0, 4),
    recentUsers: users.slice(0, 4),
    recentUpdates: tracking.slice(0, 8),
  };
}

export async function getAdminDashboardMetrics() {
  const s = await loadCoreSnapshot();
  return {
    totalUsers: s.totalUsers,
    activeUsers: s.activeUsers,
    adminCount: s.adminCount,
    omCount: s.omCount,
    totalCompanies: s.totalCompanies,
    activeCompanies: s.activeCompanies,
    trackableCompanies: s.trackableCompanies,
    totalContainers: s.totalContainers,
    activeCount: s.activeCount,
    arrivedCount: s.statusCounts.Arrived,
    arrivedDelayedCount: s.delayedList.filter((c) => c.status === "Arrived").length,
    archivedCount: s.archivedCount,
    delayedCount: s.delayedCount,
    rpaJobCount: s.rpaJobCount,
    syncSuccessRatePct: s.syncSuccessRatePct,
    scheduleHealthPct: s.scheduleHealthPct,
    autoTrackedUpdates: s.autoTrackedUpdates,
    manualUpdates: s.manualUpdates,
    liveTrend: s.liveTrend,
    carrierLoad: s.carrierLoad,
    recentCarriers: s.recentCarriers,
    recentUsers: s.recentUsers,
  };
}

export async function getOperationsDashboardMetrics() {
  const s = await loadCoreSnapshot();
  return {
    totalContainers: s.totalContainers,
    activeCount: s.activeCount,
    arrivedCount: s.statusCounts.Arrived,
    arrivedDelayedCount: s.delayedList.filter((c) => c.status === "Arrived").length,
    archivedCount: s.archivedCount,
    delayedCount: s.delayedCount,
    delayedList: s.delayedList,
    statusCounts: s.statusCounts,
    agingBuckets: s.agingBuckets,
    activeCompanies: s.activeCompanies,
    trackableCompanies: s.trackableCompanies,
    scheduleHealthPct: s.scheduleHealthPct,
    liveTrend: s.liveTrend,
    portWorkload: s.portWorkload,
    recentUpdates: s.recentUpdates,
  };
}

export async function getHeaderSummaryMetrics() {
  const s = await loadCoreSnapshot();
  // Project strictly non-sensitive alert fields (omit phone, email, and address)
  return {
    delayedCount: s.delayedCount,
    delayedList: s.delayedList.slice(0, 3).map((c) => ({
      containerId: c.containerId,
      customerName: c.customerName,
      destinationPort: c.destinationPort,
      eta: c.eta,
      status: c.status,
      delay: c.delay,
    })),
    trackableCompanies: s.trackableCompanies,
    recentUpdates: s.recentUpdates.slice(0, 5),
  };
}
