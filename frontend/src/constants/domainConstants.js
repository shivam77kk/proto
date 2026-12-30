// Pure CHA domain constants and human-friendly display label helpers.
// Contains zero mock records, zero demo credentials, and zero client-side storage logic.

export const CONTAINER_STATUSES = [
  "YetToStart",
  "InTransit",
  "Arrived",
  "Delivered",
  "Archived",
];

export const USER_ROLES = ["Admin", "OperationManager"];

export const SHIPPING_COMPANY_STATUSES = ["Active", "Inactive"];

export const STATUS_DISPLAY_LABELS = {
  YetToStart: "Yet To Start",
  InTransit: "In Transit",
  Arrived: "Arrived",
  Delivered: "Delivered",
  Archived: "Archived",
};

export const ROLE_DISPLAY_LABELS = {
  Admin: "Admin",
  OperationManager: "Operation Manager",
};

export const CHA_QUICK_COMMENTS = [
  {
    label: "BOE filed",
    text: "Bill of Entry (BOE) filed with Customs ICEGATE portal",
  },
  {
    label: "Vessel arrived",
    text: "Vessel arrived at berth; IGM verification completed",
  },
  {
    label: "Duty paid / OOC",
    text: "Customs duty paid; awaiting Out-of-Charge (OOC) release",
  },
  {
    label: "Gated out",
    text: "Container gated out from terminal to customer warehouse",
  },
  {
    label: "Port hold",
    text: "Port congestion / customs inspection hold — revised ETA shared",
  },
  {
    label: "Empty returned",
    text: "Empty container returned & shipment closed",
  },
];

export function formatStatusLabel(status) {
  return STATUS_DISPLAY_LABELS[status] || status || "Unknown";
}

export function formatRoleLabel(role) {
  return ROLE_DISPLAY_LABELS[role] || role || "Unknown";
}
