"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, GitBranch, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ActorBadge, StatusBadge } from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { CONTAINER_STATUSES, formatStatusLabel } from "@/constants/domainConstants";
import { formatFullTimestamp } from "@/lib/formatters";

const ACTOR_FILTER_OPTIONS = [
  { value: "ALL", label: "All Updates (Team + System)" },
  { value: "SYSTEM", label: "Automated Carrier Sync (System)" },
  { value: "OM", label: "Operations Managers" },
];

export default function OperationsTrackingLedgerPage() {
  const { store, deleteTrackingLog } = useCHAStore();
  const [search, setSearch] = useState("");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deletingLog, setDeletingLog] = useState(null);

  const statusOptions = [
    { value: "ALL", label: "All New Statuses" },
    ...CONTAINER_STATUSES.map((s) => ({ value: s, label: formatStatusLabel(s) })),
  ];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...store.trackingHistory]
      .filter((t) => {
        if (actorFilter === "SYSTEM" && t.updatedBy !== "System") return false;
        if (actorFilter === "OM" && t.updatedBy === "System") return false;
        if (statusFilter !== "ALL" && t.newStatus !== statusFilter) return false;

        if (!q) return true;
        return (
          t.containerId.toLowerCase().includes(q) ||
          (t.comment || "").toLowerCase().includes(q) ||
          (t.updatedBy || "").toLowerCase().includes(q) ||
          t.trackingId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = new Date(b.updatedDate) - new Date(a.updatedDate);
        return diff !== 0 ? diff : String(b.trackingId).localeCompare(String(a.trackingId));
      });
  }, [store.trackingHistory, search, actorFilter, statusFilter]);

  const rollbackPreview = useMemo(() => {
    if (!deletingLog) return [];
    const logsForContainer = store.trackingHistory
      .filter((t) => t.containerId === deletingLog.containerId)
      .sort((a, b) => {
        const diff = new Date(b.updatedDate) - new Date(a.updatedDate);
        return diff !== 0 ? diff : String(b.trackingId).localeCompare(String(a.trackingId));
      });
    if (logsForContainer[0]?.trackingId !== deletingLog.trackingId) {
      return [];
    }
    const previous = logsForContainer[1];
    if (!previous) {
      return ["This is the only tracking entry for this container; current status stays unchanged."];
    }
    if (previous.newStatus === deletingLog.newStatus) {
      return [
        `Container ${deletingLog.containerId} status remains ${formatStatusLabel(deletingLog.newStatus)}; latest update timestamp syncs to ${previous.trackingId}.`,
      ];
    }
    return [
      `Container ${deletingLog.containerId} status will roll back from ${formatStatusLabel(deletingLog.newStatus)} to ${formatStatusLabel(previous.newStatus)}.`,
    ];
  }, [deletingLog, store.trackingHistory]);

  return (
    <DashboardShell
      requiredRole="OperationManager"
      pageTitle="Container Tracking History"
      pageSubtitle="Chronological log of all container status transitions, updates & comments"
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-3 shadow-xs">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="ops-tracking-search"
              name="trackingSearch"
              aria-label="Search Container ID, Log ID, Updated By, or Comment"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Container ID, Log ID, Updated By, or Comment..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
          <div className="md:col-span-3">
            <CustomDropdown
              value={actorFilter}
              onChange={setActorFilter}
              options={ACTOR_FILTER_OPTIONS}
            />
          </div>
          <div className="md:col-span-3">
            <CustomDropdown
              value={statusFilter}
              onChange={setStatusFilter}
              options={statusOptions}
            />
          </div>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden space-y-3">
          {rows.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No tracking records match your filters.
            </div>
          ) : (
            rows.map((row) => (
              <div
                key={row.trackingId}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    href={`/operations/containers/${row.containerId}`}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-sky-700 hover:underline"
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    {row.containerId}
                  </Link>
                  <span className="font-mono text-[11px] text-slate-400">{row.trackingId}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {row.oldStatus ? (
                    <StatusBadge status={row.oldStatus} size="sm" showIcon={false} />
                  ) : (
                    <span className="text-[11px] font-medium text-slate-400">New Booking</span>
                  )}
                  <span className="text-slate-400">→</span>
                  <StatusBadge status={row.newStatus} size="sm" />
                </div>
                <p className="text-slate-700 leading-relaxed">{row.comment}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <ActorBadge updatedBy={row.updatedBy} />
                    <span className="text-[10px] font-mono text-slate-400">
                      {formatFullTimestamp(row.updatedDate)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeletingLog(row)}
                    aria-label={`Delete tracking entry ${row.trackingId}`}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Log ID</th>
                  <th className="py-3.5 px-4">Container ID</th>
                  <th className="py-3.5 px-4">Previous Status</th>
                  <th className="py-3.5 px-4">New Status</th>
                  <th className="py-3.5 px-4">Updated By</th>
                  <th className="py-3.5 px-4">Updated Date</th>
                  <th className="py-3.5 px-4">Comment</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      No tracking records match your filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.trackingId} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-5 font-mono text-slate-500 whitespace-nowrap">
                        {row.trackingId}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Link
                          href={`/operations/containers/${row.containerId}`}
                          className="inline-flex items-center gap-1.5 font-mono font-bold text-sky-700 hover:underline"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          {row.containerId}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {row.oldStatus ? (
                          <StatusBadge status={row.oldStatus} size="sm" showIcon={false} />
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">New Booking</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={row.newStatus} size="sm" />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <ActorBadge updatedBy={row.updatedBy} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {formatFullTimestamp(row.updatedDate)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 min-w-[240px] leading-relaxed">
                        {row.comment}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDeletingLog(row)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-400 transition"
                          aria-label={`Delete tracking entry ${row.trackingId}`}
                          title="Delete tracking entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deletingLog)}
        onClose={() => setDeletingLog(null)}
        onConfirm={async () => {
          if (deletingLog) {
            await deleteTrackingLog(deletingLog.trackingId);
            setDeletingLog(null);
          }
        }}
        title={`Delete tracking log ${deletingLog?.trackingId || ""}?`}
        description="Removes this milestone entry from tracking history."
        confirmLabel="Delete Entry"
        impactItems={rollbackPreview}
      />
    </DashboardShell>
  );
}
