export function getDelayInfo(container, referenceNowMs = Date.now()) {
  if (!container) {
    return { isDelayed: false, delayDays: 0, bucket: "On Schedule", severity: "ok" };
  }
  if (container.status === "Delivered" || container.status === "Archived") {
    return { isDelayed: false, delayDays: 0, bucket: "Completed", severity: "completed" };
  }
  if (!container.eta) {
    return { isDelayed: false, delayDays: 0, bucket: "On Schedule", severity: "ok" };
  }

  const etaMs = new Date(container.eta).getTime();
  if (!Number.isFinite(etaMs)) {
    return { isDelayed: false, delayDays: 0, bucket: "On Schedule", severity: "ok" };
  }

  const diffDays = Math.floor((referenceNowMs - etaMs) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return { isDelayed: false, delayDays: 0, bucket: "On Schedule", severity: "ok" };
  }
  if (diffDays <= 2) {
    return { isDelayed: true, delayDays: diffDays, bucket: "1–2 Days Delay", severity: "warn" };
  }
  if (diffDays <= 5) {
    return { isDelayed: true, delayDays: diffDays, bucket: "3–5 Days Delay", severity: "high" };
  }
  if (diffDays <= 10) {
    return { isDelayed: true, delayDays: diffDays, bucket: "6–10 Days Delay", severity: "critical" };
  }
  return { isDelayed: true, delayDays: diffDays, bucket: "10+ Days Critical", severity: "critical" };
}
