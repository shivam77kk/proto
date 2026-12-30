"use client";

import React, { useMemo, useState } from "react";
import {
  UserPlus,
  Search,
  Edit3,
  Trash2,
  ShieldCheck,
  Briefcase,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ModalDrawer } from "@/components/ui/ModalDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RoleBadge } from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { formatDateTime } from "@/lib/formatters";

const ROLE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Roles" },
  { value: "Admin", label: "Admin", icon: ShieldCheck },
  { value: "OperationManager", label: "Operation Manager", icon: Briefcase },
];

const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "All Accounts" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Disabled" },
];

const FORM_ROLE_OPTIONS = [
  { value: "OperationManager", label: "Operation Manager", icon: Briefcase },
  { value: "Admin", label: "Admin", icon: ShieldCheck },
];

export default function AdminUsersPage() {
  const { store, currentUser, addUser, updateUser, deleteUser, fetchNextEmployeeId } = useCHAStore();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [activeFilter, setActiveFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [empIdTouched, setEmpIdTouched] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    name: "",
    employeeId: "",
    email: "",
    role: "OperationManager",
    department: "",
    phone: "",
    password: "",
    newPassword: "",
    isActive: true,
  });

  const activeAdminCount = useMemo(
    () => store.users.filter((u) => u.role === "Admin" && u.isActive).length,
    [store.users]
  );

  const filteredUsers = useMemo(() => {
    return store.users.filter((u) => {
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q);
      const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
      const matchesActive =
        activeFilter === "ALL" ||
        (activeFilter === "ACTIVE" && u.isActive) ||
        (activeFilter === "INACTIVE" && !u.isActive);
      return matchesQuery && matchesRole && matchesActive;
    });
  }, [store.users, search, roleFilter, activeFilter]);

  const openCreateModal = async () => {
    setEditingUser(null);
    setEmpIdTouched(false);
    setFormError("");
    setForm({
      name: "",
      employeeId: "",
      email: "",
      role: "OperationManager",
      department: "Customs Operations",
      phone: "",
      password: "",
      newPassword: "",
      isActive: true,
    });
    setModalOpen(true);
    const serverId = await fetchNextEmployeeId("OperationManager");
    if (serverId) {
      setForm((prev) => ({
        ...prev,
        employeeId: prev.employeeId || serverId,
      }));
    }
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setEmpIdTouched(true);
    setFormError("");
    setForm({
      name: user.name,
      employeeId: user.employeeId,
      email: user.email,
      role: user.role,
      department: user.department || "",
      phone: user.phone || "",
      password: "",
      newPassword: "",
      isActive: user.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!form.name.trim() || !form.employeeId.trim() || !form.email.trim()) {
      setFormError("Full Name, Employee ID, and Email are required.");
      return;
    }

    if (editingUser) {
      const res = await updateUser(editingUser.id, {
        name: form.name.trim(),
        employeeId: form.employeeId.trim().toUpperCase(),
        email: form.email.trim().toLowerCase(),
        role: form.role,
        department: form.department.trim(),
        phone: form.phone.trim(),
        isActive: form.isActive,
        ...(form.newPassword.trim() ? { newPassword: form.newPassword } : {}),
      });
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setModalOpen(false);
    } else {
      if (form.password.length < 6) {
        setFormError("Initial password must be at least 6 characters long.");
        return;
      }
      const res = await addUser(form);
      if (!res.ok) {
        setFormError(res.error);
        return;
      }
      setModalOpen(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    const res = await deleteUser(deletingUser.id);
    if (res.ok) {
      setDeletingUser(null);
    }
  };

  const isEditingSelf = Boolean(editingUser && currentUser?.id === editingUser.id);
  const isEditingLastAdmin = Boolean(
    editingUser &&
      editingUser.role === "Admin" &&
      editingUser.isActive &&
      activeAdminCount <= 1
  );
  const lockAccountToggle = isEditingSelf || isEditingLastAdmin;

  const isDeleteSelf = Boolean(deletingUser && currentUser?.id === deletingUser.id);
  const isDeleteLastAdmin = Boolean(
    deletingUser &&
      deletingUser.role === "Admin" &&
      deletingUser.isActive &&
      activeAdminCount <= 1
  );

  return (
    <DashboardShell
      requiredRole="Admin"
      pageTitle="Manage Users"
      pageSubtitle="Create, update, disable, and delete Admin and Operation Manager accounts"
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-1 items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="relative sm:col-span-2 lg:flex-1 lg:min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-users-search"
                name="userSearch"
                aria-label="Search users by Name, Employee ID, or Email"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Name, Employee ID, or Email..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <CustomDropdown
              value={roleFilter}
              onChange={setRoleFilter}
              options={ROLE_FILTER_OPTIONS}
              className="w-full lg:w-48"
            />
            <CustomDropdown
              value={activeFilter}
              onChange={setActiveFilter}
              options={STATUS_FILTER_OPTIONS}
              className="w-full lg:w-44"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="w-full lg:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create User</span>
          </button>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden space-y-3">
          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No users match the selected filters.
            </div>
          ) : (
            filteredUsers.map((u) => {
              const isSelf = currentUser?.id === u.id;
              const isLastActiveAdmin =
                u.role === "Admin" && u.isActive && activeAdminCount <= 1;
              const cannotDelete = isSelf || isLastActiveAdmin;

              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-sky-700">
                          {u.employeeId}
                        </span>
                        {isSelf && (
                          <span className="text-[10px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 px-1.5 py-0.5 rounded">
                            You
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-slate-900 mt-1 truncate">{u.name}</p>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                      {u.department && (
                        <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {u.department}
                        </p>
                      )}
                    </div>
                    <RoleBadge role={u.role} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={isSelf || isLastActiveAdmin}
                      onClick={() => {
                        void updateUser(u.id, { isActive: !u.isActive });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                        u.isActive
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-500"
                      }`}
                    >
                      {u.isActive ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {u.isActive ? "Active" : "Disabled"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={cannotDelete}
                        onClick={() => setDeletingUser(u)}
                        aria-label={`Delete ${u.name}`}
                        className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Employee ID</th>
                  <th className="py-3.5 px-4">Team Member</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Account Status</th>
                  <th className="py-3.5 px-4">Last Modified</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 text-sm">
                      No users match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    const isLastActiveAdmin =
                      u.role === "Admin" && u.isActive && activeAdminCount <= 1;
                    const cannotDelete = isSelf || isLastActiveAdmin;

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-5 font-mono text-xs font-bold text-sky-700 whitespace-nowrap">
                          {u.employeeId}
                          {isSelf && (
                            <span className="ml-2 text-[10px] font-sans font-semibold bg-sky-50 text-sky-700 border border-sky-200 px-1.5 py-0.5 rounded">
                              You
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                          {u.department && (
                            <p className="text-[11px] text-slate-400 mt-0.5">{u.department}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <RoleBadge role={u.role} />
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={isSelf || isLastActiveAdmin}
                            title={
                              isSelf
                                ? "Cannot disable your active session"
                                : isLastActiveAdmin
                                ? "At least one active Admin must remain"
                                : "Toggle account access"
                            }
                            onClick={() => {
                              void updateUser(u.id, { isActive: !u.isActive });
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                              u.isActive
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200"
                            }`}
                          >
                            {u.isActive ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {u.isActive ? "Active" : "Disabled"}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                          <p>{formatDateTime(u.updatedDate)}</p>
                          <p className="text-[11px] text-slate-400">By {u.updatedBy}</p>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={cannotDelete}
                              onClick={() => setDeletingUser(u)}
                              title={
                                isSelf
                                  ? "Cannot delete your own active account"
                                  : isLastActiveAdmin
                                  ? "Cannot delete the last active Admin"
                                  : "Delete user"
                              }
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-400 disabled:opacity-40 disabled:cursor-not-allowed transition"
                              aria-label={`Delete ${u.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ModalDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit User (${editingUser.employeeId})` : "Create Team Account"}
        subtitle="Only Administrators can create Admin accounts or grant Admin access"
      >
        <form onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="au-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="au-name"
                name="name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Meera Iyer"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="au-employee-id" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Employee ID <span className="text-rose-500">*</span>
              </label>
              <input
                id="au-employee-id"
                name="employeeId"
                type="text"
                value={form.employeeId}
                onChange={(e) => {
                  setEmpIdTouched(true);
                  setForm({ ...form, employeeId: e.target.value });
                }}
                placeholder="e.g. OM-210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="au-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Work Email <span className="text-rose-500">*</span>
              </label>
              <input
                id="au-email"
                name="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="meera.om@clearportcha.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <CustomDropdown
              label="Role"
              required
              value={form.role}
              onChange={async (role) => {
                setForm((prev) => ({
                  ...prev,
                  role,
                  department:
                    !editingUser &&
                    (prev.department === "Customs Operations" ||
                      prev.department === "Platform & Carrier Operations")
                      ? role === "Admin"
                        ? "Platform & Carrier Operations"
                        : "Customs Operations"
                      : prev.department,
                }));
                if (!editingUser && !empIdTouched) {
                  const nextId = await fetchNextEmployeeId(role);
                  if (nextId) {
                    setForm((prev) => ({ ...prev, employeeId: nextId }));
                  }
                }
              }}
              options={FORM_ROLE_OPTIONS}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="au-department" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Department
              </label>
              <input
                id="au-department"
                name="department"
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="JNPT Clearance Desk"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <div>
              <label htmlFor="au-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone
              </label>
              <input
                id="au-phone"
                name="phone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98200 12345"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          {!editingUser ? (
            <div>
              <label htmlFor="au-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Initial Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="au-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="au-new-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reset Password (Optional)
              </label>
              <input
                id="au-new-password"
                name="newPassword"
                type="password"
                value={form.newPassword}
                onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                placeholder="Leave blank to keep existing password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-xs font-bold text-slate-800">Account Enabled</p>
              <p className="text-[11px] text-slate-500">
                {isEditingSelf
                  ? "You cannot disable the account you are currently signed in with"
                  : isEditingLastAdmin
                  ? "At least one active Admin must remain enabled"
                  : "Allows this employee to sign in to their role workspace"}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.isActive}
              aria-label="Account Enabled"
              disabled={lockAccountToggle}
              onClick={() => setForm({ ...form, isActive: !form.isActive })}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                form.isActive ? "bg-emerald-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  form.isActive ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-xs font-bold text-white shadow-sm transition"
            >
              {editingUser ? "Save Changes" : "Create User"}
            </button>
          </div>
        </form>
      </ModalDrawer>

      <ConfirmDialog
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleConfirmDelete}
        title={`Remove ${deletingUser?.name || "user"}?`}
        description={
          isDeleteSelf
            ? "You cannot delete the account you are currently signed in with."
            : isDeleteLastAdmin
            ? "At least one active Administrator must remain in the system."
            : `This revokes active sessions and removes ${deletingUser?.employeeId} (${deletingUser?.email}) from the active directory while preserving past audit logs.`
        }
        confirmLabel="Remove User"
        confirmDisabled={isDeleteSelf || isDeleteLastAdmin}
      />
    </DashboardShell>
  );
}
