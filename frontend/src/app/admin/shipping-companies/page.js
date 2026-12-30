"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  Plus,
  Search,
  ExternalLink,
  Copy,
  Edit3,
  Trash2,
  Globe,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Package,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ModalDrawer } from "@/components/ui/ModalDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useCHAStore } from "@/context/CHAStoreContext";
import { formatDateTime, getSafeExternalUrl } from "@/lib/formatters";

const TRACKING_FILTER_OPTIONS = [
  { value: "ALL", label: "All Tracking Modes" },
  { value: "AVAILABLE", label: "Online Tracking Available" },
  { value: "MANUAL", label: "Manual Tracking Only" },
];

const STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

export default function ShippingCompaniesPage() {
  const {
    store,
    addShippingCompany,
    updateShippingCompany,
    deleteShippingCompany,
    notify,
  } = useCHAStore();

  const [search, setSearch] = useState("");
  const [trackingFilter, setTrackingFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [deletingCompany, setDeletingCompany] = useState(null);
  const [reassignTargetId, setReassignTargetId] = useState("");
  const [formError, setFormError] = useState("");

  const [form, setForm] = useState({
    name: "",
    onlineTrackingAvailable: true,
    onlineTrackingUrl: "",
    status: "Active",
  });

  const containerCountByCarrier = useMemo(() => {
    const map = {};
    store.shippingCompanies.forEach((sc) => {
      map[sc.id] = Number(sc.containerCount ?? 0);
    });
    return map;
  }, [store.shippingCompanies]);

  const filtered = useMemo(() => {
    return store.shippingCompanies.filter((sc) => {
      const q = search.trim().toLowerCase();
      const matchQ =
        !q ||
        sc.name.toLowerCase().includes(q) ||
        (sc.onlineTrackingUrl || "").toLowerCase().includes(q);
      const matchTrack =
        trackingFilter === "ALL" ||
        (trackingFilter === "AVAILABLE" && sc.onlineTrackingAvailable) ||
        (trackingFilter === "MANUAL" && !sc.onlineTrackingAvailable);
      return matchQ && matchTrack;
    });
  }, [store.shippingCompanies, search, trackingFilter]);

  const openCreate = () => {
    setEditingCompany(null);
    setFormError("");
    setForm({
      name: "",
      onlineTrackingAvailable: true,
      onlineTrackingUrl: "https://",
      status: "Active",
    });
    setModalOpen(true);
  };

  const openEdit = (sc) => {
    setEditingCompany(sc);
    setFormError("");
    setForm({
      name: sc.name,
      onlineTrackingAvailable: sc.onlineTrackingAvailable,
      onlineTrackingUrl: sc.onlineTrackingUrl || "",
      status: sc.status,
    });
    setModalOpen(true);
  };

  const openDelete = (sc) => {
    setDeletingCompany(sc);
    const alternatives = store.shippingCompanies.filter((c) => c.id !== sc.id);
    const activeAlt = alternatives.find((c) => c.status === "Active");
    setReassignTargetId(activeAlt?.id || alternatives[0]?.id || "");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Shipping Company Name is required.");
      return;
    }

    const res = editingCompany
      ? await updateShippingCompany(editingCompany.id, form)
      : await addShippingCompany(form);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    setModalOpen(false);
  };

  const deletingAssignedCount = deletingCompany
    ? containerCountByCarrier[deletingCompany.id] || 0
    : 0;

  const replacementOptions = deletingCompany
    ? store.shippingCompanies
        .filter((c) => c.id !== deletingCompany.id)
        .map((c) => ({
          value: c.id,
          label: c.name,
          subtitle: `${c.status} • ${
            c.onlineTrackingAvailable ? "Online Tracking" : "Manual Tracking"
          }`,
        }))
    : [];

  const handleConfirmDelete = async () => {
    if (!deletingCompany) return;
    const res = await deleteShippingCompany(
      deletingCompany.id,
      deletingAssignedCount > 0 ? reassignTargetId : null
    );
    if (res.ok) {
      setDeletingCompany(null);
      setReassignTargetId("");
    }
  };

  const copyUrl = (url) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      notify("Tracking URL copied to clipboard.", "info", "Copied");
    }
  };

  return (
    <DashboardShell
      requiredRole="Admin"
      pageTitle="Shipping Companies"
      pageSubtitle="Add, update, or remove shipping carriers and manage online tracking portals"
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-1 items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="relative md:flex-1 md:min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-carriers-search"
                name="carrierSearch"
                aria-label="Search Shipping Company Name or Portal URL"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search carrier name or URL..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <CustomDropdown
              value={trackingFilter}
              onChange={setTrackingFilter}
              options={TRACKING_FILTER_OPTIONS}
              className="w-full md:w-56"
            />
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="w-full md:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Shipping Company</span>
          </button>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No shipping companies found matching your criteria.
            </div>
          ) : (
            filtered.map((sc) => {
              const count = containerCountByCarrier[sc.id] || 0;
              return (
                <div
                  key={sc.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-600 shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{sc.name}</p>
                        <p className="text-[11px] text-slate-500">{count} assigned container(s)</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                        sc.status === "Active"
                          ? "border-sky-200 bg-sky-50 text-sky-700"
                          : "border-zinc-200 bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {sc.status}
                    </span>
                  </div>

                  {sc.onlineTrackingAvailable && getSafeExternalUrl(sc.onlineTrackingUrl) ? (
                    <div className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 min-w-0">
                      <a
                        href={getSafeExternalUrl(sc.onlineTrackingUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-0 inline-flex items-center gap-1.5 text-xs font-mono text-sky-700 truncate"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sc.onlineTrackingUrl}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => copyUrl(sc.onlineTrackingUrl)}
                        className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
                        title="Copy URL"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">Manual updates only</p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                        sc.onlineTrackingAvailable
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {sc.onlineTrackingAvailable ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {sc.onlineTrackingAvailable ? "Online Tracking" : "Manual"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(sc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openDelete(sc)}
                        aria-label={`Delete ${sc.name}`}
                        className="p-2 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600"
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
                  <th className="py-3.5 px-4">Shipping Company</th>
                  <th className="py-3.5 px-3">Tracking</th>
                  <th className="py-3.5 px-3">Tracking Portal URL</th>
                  <th className="py-3.5 px-3 text-center">Containers</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 px-3 hidden 2xl:table-cell">Last Updated</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No shipping companies found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filtered.map((sc) => {
                    const count = containerCountByCarrier[sc.id] || 0;
                    return (
                      <tr key={sc.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 max-w-[230px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-2 rounded-lg bg-sky-50 border border-sky-200 text-sky-600 shrink-0">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <span className="font-bold text-slate-900 truncate" title={sc.name}>
                              {sc.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${
                              sc.onlineTrackingAvailable
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-slate-200 bg-slate-100 text-slate-600"
                            }`}
                          >
                            {sc.onlineTrackingAvailable ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            {sc.onlineTrackingAvailable ? "Online" : "Manual"}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 max-w-[200px]">
                          {sc.onlineTrackingAvailable && getSafeExternalUrl(sc.onlineTrackingUrl) ? (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <a
                                href={getSafeExternalUrl(sc.onlineTrackingUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={sc.onlineTrackingUrl}
                                className="inline-flex items-center gap-1 text-xs font-mono text-sky-700 hover:underline truncate min-w-0"
                              >
                                <Globe className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{sc.onlineTrackingUrl}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                              <button
                                type="button"
                                onClick={() => copyUrl(sc.onlineTrackingUrl)}
                                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                                title="Copy URL"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Not configured</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-center">
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">
                            <Package className="w-3 h-3 text-slate-500" />
                            {count}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                              sc.status === "Active"
                                ? "border-sky-200 bg-sky-50 text-sky-700"
                                : "border-zinc-200 bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                sc.status === "Active" ? "bg-sky-500" : "bg-zinc-400"
                              }`}
                            />
                            {sc.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-xs text-slate-500 whitespace-nowrap hidden 2xl:table-cell">
                          <p>{formatDateTime(sc.updatedDate)}</p>
                          <p className="text-[11px] text-slate-400">By {sc.updatedBy}</p>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(sc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => openDelete(sc)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-400 transition"
                              aria-label={`Delete ${sc.name}`}
                              title="Delete shipping company"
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
        title={editingCompany ? "Update Shipping Company" : "Add Shipping Company"}
        subtitle="Configure carrier tracking portal and availability"
      >
        <form onSubmit={handleSave} noValidate className="space-y-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label htmlFor="sc-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Shipping Company Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="sc-name"
              name="companyName"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Yang Ming Marine Transport"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-xs font-bold text-slate-800">Online Tracking Available</p>
              <p className="text-[11px] text-slate-500">
                Enable automated portal tracking for shipments assigned to this carrier
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.onlineTrackingAvailable}
              aria-label="Online Tracking Available"
              onClick={() =>
                setForm({
                  ...form,
                  onlineTrackingAvailable: !form.onlineTrackingAvailable,
                })
              }
              className={`w-12 h-6 rounded-full transition-colors p-0.5 ${
                form.onlineTrackingAvailable ? "bg-emerald-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  form.onlineTrackingAvailable ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div>
            <label htmlFor="sc-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Online Tracking URL{" "}
              {form.onlineTrackingAvailable && <span className="text-rose-500">*</span>}
            </label>
            <input
              id="sc-url"
              name="onlineTrackingUrl"
              type="url"
              disabled={!form.onlineTrackingAvailable}
              value={form.onlineTrackingAvailable ? form.onlineTrackingUrl : ""}
              onChange={(e) => setForm({ ...form, onlineTrackingUrl: e.target.value })}
              placeholder="https://www.carrier.com/tracking"
              className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-xs focus:outline-none transition ${
                form.onlineTrackingAvailable
                  ? "border-slate-200 bg-white text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                  : "border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed"
              }`}
            />
          </div>

          <CustomDropdown
            label="Status"
            required
            value={form.status}
            onChange={(status) => setForm({ ...form, status })}
            options={STATUS_OPTIONS}
          />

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
              {editingCompany ? "Update Company" : "Save Shipping Company"}
            </button>
          </div>
        </form>
      </ModalDrawer>

      <ConfirmDialog
        open={Boolean(deletingCompany)}
        onClose={() => setDeletingCompany(null)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${deletingCompany?.name || "carrier"}?`}
        description={
          deletingAssignedCount > 0
            ? `${deletingAssignedCount} container(s) are currently assigned to this shipping line. Select a replacement carrier so all shipments stay linked cleanly.`
            : "This shipping company has no assigned containers and can be removed safely."
        }
        confirmLabel={
          deletingAssignedCount > 0 ? "Reassign & Delete Carrier" : "Delete Carrier"
        }
        confirmDisabled={deletingAssignedCount > 0 && !reassignTargetId}
        impactItems={
          deletingAssignedCount > 0
            ? [
                `${deletingAssignedCount} container(s) will be reassigned automatically`,
                "Related auto-sync history will follow the replacement carrier",
              ]
            : []
        }
      >
        {deletingAssignedCount > 0 &&
          (replacementOptions.length > 0 ? (
            <CustomDropdown
              label="Reassign Containers To"
              required
              value={reassignTargetId}
              onChange={setReassignTargetId}
              options={replacementOptions}
            />
          ) : (
            <p className="text-xs font-semibold text-rose-700">
              Add another shipping company before deleting the only remaining carrier.
            </p>
          ))}
      </ConfirmDialog>
    </DashboardShell>
  );
}
