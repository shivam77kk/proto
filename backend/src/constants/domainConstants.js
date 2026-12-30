export const USER_ROLES = Object.freeze(["Admin", "OperationManager"]);

export const SHIPPING_COMPANY_STATUSES = Object.freeze(["Active", "Inactive"]);

export const CONTAINER_STATUSES = Object.freeze([
  "YetToStart",
  "InTransit",
  "Arrived",
  "Delivered",
  "Archived",
]);

export const SYNC_JOB_STATUSES = Object.freeze([
  "Queued",
  "Running",
  "Completed",
  "Failed",
  "Disabled",
]);

export const SESSION_COOKIE_NAME = "clearport_session";

export const CONTAINER_SORT_MAP = Object.freeze({
  UPDATED_DESC: "c.UpdatedDate DESC, c.ContainerId ASC",
  ETA_ASC: "CASE WHEN c.Eta IS NULL THEN 1 ELSE 0 END ASC, c.Eta ASC, c.ContainerId ASC",
  ID_ASC: "c.ContainerId ASC",
});

export const SYSTEM_ACTOR = "System";
export const SEED_ACTOR = "SYSTEM_INIT";
