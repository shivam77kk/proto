import { getDelayInfo } from "./delayUtils.js";
import { toUtcIso } from "./urlSafety.js";

export function splitPortLabel(portString) {
  if (!portString) return { code: "PORT", name: "Unknown Port" };
  const parts = String(portString).split(" - ");
  if (parts.length >= 2) {
    return { code: parts[0].trim(), name: parts.slice(1).join(" - ").trim() };
  }
  return { code: String(portString).slice(0, 5).toUpperCase(), name: String(portString) };
}

export function mapShippingCompanyRow(row) {
  if (!row) return null;
  return {
    id: row.CompanyId,
    name: row.CompanyName,
    onlineTrackingAvailable: Boolean(row.OnlineTrackingAvailable),
    onlineTrackingUrl: row.OnlineTrackingUrl || "",
    status: row.Status,
    containerCount: Number(row.ContainerCount ?? 0),
    createdBy: row.CreatedBy,
    createdDate: toUtcIso(row.CreatedDate),
    updatedBy: row.UpdatedBy,
    updatedDate: toUtcIso(row.UpdatedDate),
    isActive: Boolean(row.IsActive),
  };
}

export function mapContainerRow(row, nowMs = Date.now()) {
  if (!row) return null;
  const container = {
    containerId: row.ContainerId,
    sourcePort: row.SourcePort,
    destinationPort: row.DestinationPort,
    eta: row.Eta ? toUtcIso(row.Eta) : "",
    shippingCompanyId: row.ShippingCompanyId,
    customerName: row.CustomerName,
    itemName: row.ItemName || "",
    address: row.Address || "",
    customerPhone: row.CustomerPhone || "",
    customerEmail: row.CustomerEmail || "",
    status: row.Status,
    createdBy: row.CreatedBy,
    createdDate: toUtcIso(row.CreatedDate),
    updatedBy: row.UpdatedBy,
    updatedDate: toUtcIso(row.UpdatedDate),
    isActive: Boolean(row.IsActive),
    ...(row.TrackingCount !== undefined ? { trackingCount: Number(row.TrackingCount) } : {}),
    ...(row.SyncJobCount !== undefined ? { syncJobCount: Number(row.SyncJobCount) } : {}),
  };

  if (row.CompanyName !== undefined) {
    container.company = {
      id: row.ShippingCompanyId,
      name: row.CompanyName,
      onlineTrackingAvailable: Boolean(row.OnlineTrackingAvailable),
      onlineTrackingUrl: row.OnlineTrackingUrl || "",
      status: row.CompanyStatus || "Active",
    };
  }

  container.delay = getDelayInfo(container, nowMs);
  return container;
}

export function mapTrackingRow(row) {
  if (!row) return null;
  return {
    trackingId: row.TrackingId,
    containerId: row.ContainerId,
    oldStatus: row.OldStatus || null,
    newStatus: row.NewStatus,
    updatedBy: row.UpdatedBy,
    updatedDate: toUtcIso(row.UpdatedDate),
    location: row.Location || "",
    milestoneTitle: row.MilestoneTitle || "",
    vesselName: row.VesselName || "",
    comment: row.Comment || "",
    createdBy: row.CreatedBy,
    createdDate: toUtcIso(row.CreatedDate),
    updatedByAudit: row.UpdatedBy,
    isActive: Boolean(row.IsActive),
  };
}

export function mapSyncJobRow(row) {
  if (!row) return null;
  return {
    jobId: row.JobId,
    containerId: row.ContainerId,
    shippingCompanyId: row.ShippingCompanyId,
    companyName: row.CompanyName || undefined,
    portalUrl: row.PortalUrl || "",
    durationSec: Number(row.DurationSec ?? 0),
    status: row.JobStatus,
    extractedStatus: row.ExtractedStatus || null,
    executedAt: toUtcIso(row.ExecutedAt),
    summary: row.Summary || "",
    createdBy: row.CreatedBy,
    createdDate: toUtcIso(row.CreatedDate),
    updatedBy: row.UpdatedBy,
    updatedDate: toUtcIso(row.UpdatedDate),
    isActive: Boolean(row.IsActive),
  };
}
