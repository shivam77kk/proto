import { toUtcIso } from "./urlSafety.js";

/** Strictly project only public user fields — never emits PasswordHash or internal delete markers. */
export function toPublicUserDto(row) {
  if (!row || typeof row !== "object") return null;
  return {
    id: row.UserId ?? row.id,
    employeeId: row.EmployeeId ?? row.employeeId,
    name: row.FullName ?? row.name,
    email: row.Email ?? row.email,
    role: row.Role ?? row.role,
    department: row.Department ?? row.department ?? "",
    phone: row.Phone ?? row.phone ?? "",
    lastLoginDate: row.LastLoginDate ? toUtcIso(row.LastLoginDate) : null,
    createdBy: row.CreatedBy ?? row.createdBy,
    createdDate: toUtcIso(row.CreatedDate ?? row.createdDate),
    updatedBy: row.UpdatedBy ?? row.updatedBy,
    updatedDate: toUtcIso(row.UpdatedDate ?? row.updatedDate),
    isActive: Boolean(row.IsActive ?? row.isActive),
  };
}
