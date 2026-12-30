"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Send,
  RefreshCw,
  Search,
  ChevronRight,
  AlertCircle,
  Archive,
  CheckCircle2,
  Ship,
} from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { CHA_QUICK_COMMENTS, CONTAINER_STATUSES, formatStatusLabel } from "@/constants/domainConstants";
import { splitPortLabel } from "@/lib/formatters";

const STATUS_OPTIONS = CONTAINER_STATUSES.map((st) => ({
  value: st,
  label: formatStatusLabel(st),
}));

export function ContainerActionPanel({ container, company, onStatusUpdated }) {
  const router = useRouter();
  const {
    store,
    automationEnabled,
    updateContainerStatus,
    runCarrierSync,
    activeSyncJobs,
  } = useCHAStore();

  const [statusDraft, setStatusDraft] = useState({
    base: container.status,
    value: container.status,
  });
  const newStatus =
    statusDraft.base === container.status ? statusDraft.value : container.status;
  const setNewStatus = (val) =>
    setStatusDraft({ base: container.status, value: val });
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [switcherQuery, setSwitcherQuery] = useState("");
  const [expandedQuickIds, setExpandedQuickIds] = useState({
    [container.containerId]: true,
  });

  const liveSync = activeSyncJobs[container.containerId];
  const canAutoSync = Boolean(
    company?.onlineTrackingAvailable && company?.status === "Active"
  );

  const siblingContainers = useMemo(() => {
    const q = switcherQuery.trim().toLowerCase();
    return store.containers.filter((c) => {
      if (c.status === "Archived" && c.containerId !== container.containerId) return false;
      if (!q) return true;
      return (
        c.containerId.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q)
      );
    });
  }, [store.containers, switcherQuery, container.containerId]);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (savingStatus) return;
    setError("");
    setSavingStatus(true);
    try {
      const updater = onStatusUpdated || updateContainerStatus;
      const res = await updater(container.containerId, newStatus, comment);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setComment("");
    } finally {
      setSavingStatus(false);
    }
  };

  const toggleQuickExpand = (id) => {
    setExpandedQuickIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
      {/* Card 1: Update Status & Comment */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            Update Shipment Status
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Record customs clearance progress or port arrival notes
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleStatusSubmit} className="space-y-3.5">
          <CustomDropdown
            label="New Status"
            required
            value={newStatus}
            onChange={setNewStatus}
            options={STATUS_OPTIONS}
          />

          {newStatus === "Archived" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 flex items-start gap-2">
              <Archive className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Archived containers move out of the default Active Shipments grid while keeping
                their milestone timeline intact.
              </span>
            </div>
          )}

          <div>
            <label htmlFor="cap-comment" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Update Comment <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="cap-comment"
              name="statusComment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="e.g. Bill of Entry assessed; customs inspection cleared..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 resize-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CHA_QUICK_COMMENTS.slice(0, 4).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setComment(preset.text)}
                className="text-[11px] font-medium bg-slate-100 hover:bg-sky-50 hover:text-sky-700 border border-slate-200 px-2.5 py-1 rounded-lg transition text-left"
              >
                + {preset.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={savingStatus}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition"
          >
            <Send className="w-3.5 h-3.5" />
            {savingStatus ? "Saving Update..." : "Save Status Update"}
          </button>
        </form>
      </div>

      {/* Card 2: Carrier Online Sync */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-sky-600" />
              Live Carrier Portal Sync
            </h3>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                !automationEnabled
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : canAutoSync
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-500 border-slate-200"
              }`}
            >
              {!automationEnabled
                ? "Sync Offline"
                : canAutoSync
                ? "Portal Connected"
                : company?.status === "Inactive"
                ? "Carrier Inactive"
                : "Manual Carrier"}
            </span>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            {!automationEnabled
              ? "Automated carrier checks are currently offline in this environment. You can still record vessel and customs milestones manually in the Status panel."
              : canAutoSync
              ? `Fetch the latest vessel departure, terminal arrival, and schedule confirmation directly from ${company.name}.`
              : company?.status === "Inactive"
              ? `${company.name} is currently inactive. Reactivate this carrier in Shipping Companies to resume automated sync, or record updates manually on the left.`
              : `${company?.name || "This shipping line"} does not support online portal tracking. Record updates manually on the left.`}
          </p>

          {liveSync && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-sky-900">
                <span className="flex items-center gap-1.5 truncate">
                  {liveSync.running ? (
                    <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  )}
                  <span className="truncate">{liveSync.stage}</span>
                </span>
                <span className="font-mono">{liveSync.progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-sky-200/70 overflow-hidden">
                <div
                  className="h-full bg-sky-600 transition-all duration-500"
                  style={{ width: `${liveSync.progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={!canAutoSync || !automationEnabled || liveSync?.running}
          onClick={() => {
            void runCarrierSync(container.containerId);
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-xs font-bold text-sky-700 transition"
        >
          <RefreshCw className={`w-4 h-4 ${liveSync?.running ? "animate-spin" : ""}`} />
          <span>
            {!automationEnabled
              ? "Auto-Sync Currently Offline"
              : liveSync?.running
              ? "Checking Carrier Portal..."
              : "Sync Latest Carrier Status"}
          </span>
        </button>
      </div>

      {/* Card 3: Active Shipments Quick-Switcher */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col">
        <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">Active Containers</h3>
            <span className="text-[11px] font-mono text-slate-500">
              {siblingContainers.length} active
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="cap-switcher-search"
              name="switcherSearch"
              aria-label="Search active containers"
              type="text"
              value={switcherQuery}
              onChange={(e) => setSwitcherQuery(e.target.value)}
              placeholder="Search Container ID or Customer..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-100 p-2 space-y-1.5">
          {siblingContainers.map((item) => {
            const isCurrent = item.containerId === container.containerId;
            const isExpanded = Boolean(expandedQuickIds[item.containerId]);
            const src = splitPortLabel(item.sourcePort);
            const dst = splitPortLabel(item.destinationPort);

            return (
              <div
                key={item.containerId}
                className={`rounded-xl border transition ${
                  isCurrent
                    ? "border-sky-300 bg-sky-50/70"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <button
                    type="button"
                    onClick={() => router.push(`/operations/containers/${item.containerId}`)}
                    className="flex items-center gap-2 min-w-0 text-left flex-1"
                  >
                    <Ship
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isCurrent ? "text-sky-600" : "text-slate-400"
                      }`}
                    />
                    <span className="font-mono text-xs font-bold text-slate-900 truncate">
                      {item.containerId}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge status={item.status} size="sm" showIcon={false} />
                    <button
                      type="button"
                      onClick={() => toggleQuickExpand(item.containerId)}
                      className="p-1 rounded hover:bg-slate-200/70 text-slate-500"
                      aria-label="Toggle quick summary"
                    >
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          isExpanded ? "rotate-90" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-3 pb-2.5 pt-1 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-800 truncate">{item.customerName}</p>
                    <p className="font-mono text-slate-500">
                      {src.code} → {dst.code}
                    </p>
                    {!isCurrent && (
                      <Link
                        href={`/operations/containers/${item.containerId}`}
                        className="inline-block text-[11px] font-bold text-sky-600 hover:underline pt-0.5"
                      >
                        View Journey →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
