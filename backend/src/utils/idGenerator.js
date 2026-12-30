import crypto from "node:crypto";

export function generateSessionId() {
  return crypto.randomUUID();
}

export function generateRequestId() {
  return crypto.randomUUID();
}

export async function generateNextPrefixedId(
  executor,
  { table, column, prefix, padLength = 3, minBase = 1, lock = true }
) {
  const allowedTables = new Set([
    "users",
    "shipping_companies",
    "containers",
    "container_tracking",
    "carrier_sync_jobs",
  ]);
  const allowedColumns = new Set(["UserId", "EmployeeId", "CompanyId", "TrackingId", "JobId"]);
  if (!allowedTables.has(table) || !allowedColumns.has(column)) {
    throw new Error("Invalid ID sequence target.");
  }

  const lockClause = lock ? " FOR UPDATE" : "";
  const [rows] = await executor.query(
    `SELECT ${column} AS idValue FROM ${table} WHERE ${column} LIKE ?${lockClause}`,
    [`${prefix}%`]
  );

  let maxNum = minBase - 1;
  for (const row of rows) {
    const raw = String(row.idValue || "");
    const suffix = raw.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const num = Number.parseInt(suffix, 10);
      if (Number.isFinite(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(padLength, "0")}`;
}

export async function generateNextEmployeeId(executor, role = "OperationManager") {
  const prefix = role === "Admin" ? "ADM-" : "OM-";
  const minBase = role === "Admin" ? 3 : 110;
  return generateNextPrefixedId(executor, {
    table: "users",
    column: "EmployeeId",
    prefix,
    padLength: 3,
    minBase,
    lock: false,
  });
}
