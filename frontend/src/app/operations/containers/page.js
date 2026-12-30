"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  PlusCircle,
  ArrowRight,
  GitBranch,
  Edit3,
  Trash2,
  Table2,
  LayoutGrid,
  FilterX,
  Globe,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  StatusBadge,
  DelayBadge,
  ActorBadge,
} from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { CONTAINER_STATUSES, formatStatusLabel } from "@/constants/domainConstants";
import {
  formatShortDate,
  formatDateTime,
  splitPortLabel,
  getPortFlag,
} from "@/lib/formatters";

const SORT_OPTIONS = [
  { value: "UPDATED_DESC", label: "Latest Updated" },
  { value: "ETA_ASC", label: "Earliest ETA" },
  { value: "ID_ASC", label: "Container ID (A–Z)" },
];

function ContainersGridContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { store, deleteContainer } = useCHAStore();

  const initialStatusParam = searchParams.get("status") || "ALL";
  const initialFilterParam = searchParams.get("filter") || "";

  const [scopeTab, setScopeTab] = useState(
    initialStatusParam === "Archived"
      ? "ARCHIVED"
      : initialFilterParam === "delayed"
      ? "DELAYED"
      : "ACTIVE"
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatusParam);
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("UPDATED_DESC");
  const [viewMode, setViewMode] = useState("table");
  const [deletingContainer, setDeletingContainer] = useState(null);

  const statusDropdownOptions = [
    { value: "ALL", label: "All Statuses" },
    ...CONTAINER_STATUSES.map((st) => ({ value: st, label: formatStatusLabel(st) })),
  ];

  const companyDropdownOptions = [
    { value: "ALL", label: "All Shipping Companies" },
    ...store.shippingCompanies.map((sc) => ({
      value: sc.id,
      label: sc.name,
    })),
  ];

  const filteredContainers = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = store.containers
      .map((c) => ({
        ...c,
        company:
          c.company || store.shippingCompanies.find((s) => s.id === c.shippingCompanyId),
        delay: c.delay || { isDelayed: false, delayDays: 0, bucket: "On Schedule", severity: "ok" },
      }))
      .filter((c) => {
        if (scopeTab === "ACTIVE" && c.status === "Archived") return false;
        if (scopeTab === "ARCHIVED" && c.status !== "Archived") return false;
        if (scopeTab === "DELAYED" && (!c.delay.isDelayed || c.status === "Archived")) {
          return false;
        }

        if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
        if (companyFilter !== "ALL" && c.shippingCompanyId !== companyFilter) return false;

        if (!q) return true;
        return (
          c.containerId.toLowerCase().includes(q) ||
          c.customerName.toLowerCase().includes(q) ||
          (c.itemName || "").toLowerCase().includes(q) ||
          c.sourcePort.toLowerCase().includes(q) ||
          c.destinationPort.toLowerCase().includes(q) ||
          (c.company?.name || "").toLowerCase().includes(q)
        );
      });

    list.sort((a, b) => {
      if (sortBy === "ID_ASC") return a.containerId.localeCompare(b.containerId);
      if (sortBy === "ETA_ASC") {
        const ta = a.eta ? Date.parse(a.eta) : Number.NaN;
        const tb = b.eta ? Date.parse(b.eta) : Number.NaN;
        const va = Number.isFinite(ta) ? ta : Number.POSITIVE_INFINITY;
        const vb = Number.isFinite(tb) ? tb : Number.POSITIVE_INFINITY;
        return va - vb;
      }
      return new Date(b.updatedDate) - new Date(a.updatedDate);
    });

    return list;
  }, [store.containers, store.shippingCompanies, scopeTab, statusFilter, companyFilter, search, sortBy]);

  const clearFilters = () => {
    setScopeTab("ACTIVE");
    setSearch("");
    setStatusFilter("ALL");
    setCompanyFilter("ALL");
    setSortBy("UPDATED_DESC");
  };

  const handleStatusFilterChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    if (nextStatus === "Archived") {
      setScopeTab("ARCHIVED");
    } else if (nextStatus === "Delivered" && (scopeTab === "ARCHIVED" || scopeTab === "DELAYED")) {
      setScopeTab("ACTIVE");
    } else if (scopeTab === "ARCHIVED") {
      setScopeTab(nextStatus === "ALL" ? "ALL" : "ACTIVE");
    }
  };

  const cascadeTrackingCount = deletingContainer
    ? deletingContainer.trackingCount ??
      store.trackingHistory.filter((t) => t.containerId === deletingContainer.containerId).length
    : 0;
  const cascadeSyncCount = deletingContainer
    ? deletingContainer.syncJobCount ??
      store.rpaJobs.filter((j) => j.containerId === deletingContainer.containerId).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Top Scope Tabs + Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-2xl border border-slate-200 bg-white p-1 shadow-2xs">
          {[
            { id: "ACTIVE", label: "Active Containers" },
            { id: "DELAYED", label: "Delayed ETA" },
            { id: "ARCHIVED", label: "Archived" },
            { id: "ALL", label: "All Records" },
          ].map((tab) => {
            const active = scopeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScopeTab(tab.id);
                  setStatusFilter(tab.id === "ARCHIVED" ? "Archived" : "ALL");
                }}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  active ? "text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="containersScopePill"
                    className="absolute inset-0 rounded-xl bg-slate-900"
                    transition={{ type: "spring", stiffness: 360, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden xl:inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-lg transition ${
                viewMode === "table"
                  ? "bg-sky-50 text-sky-700"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Table View"
              aria-label="Table view"
            >
              <Table2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`p-1.5 rounded-lg transition ${
                viewMode === "cards"
                  ? "bg-sky-50 text-sky-700"
                  : "text-slate-400 hover:text-slate-700"
              }`}
              title="Card View"
              aria-label="Card view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <Link
            href="/operations/containers/new"
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Container</span>
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2.5 sm:gap-3 shadow-xs">
        <div className="sm:col-span-2 xl:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="ops-containers-search"
            name="containersSearch"
            aria-label="Search Container ID, Customer, Cargo, or Port"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Container ID, Customer, Cargo, or Port..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
          />
        </div>
        <div className="xl:col-span-2">
          <CustomDropdown
            value={statusFilter}
            onChange={handleStatusFilterChange}
            options={statusDropdownOptions}
          />
        </div>
        <div className="xl:col-span-3">
          <CustomDropdown
            value={companyFilter}
            onChange={setCompanyFilter}
            options={companyDropdownOptions}
          />
        </div>
        <div className="sm:col-span-2 xl:col-span-3">
          <CustomDropdown
            value={sortBy}
            onChange={setSortBy}
            options={SORT_OPTIONS}
          />
        </div>
      </div>

      {/* Empty State */}
      {filteredContainers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <p className="text-base font-bold text-slate-900">
            No containers match these filters
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Clear search or status filters, or register a new container shipment to start tracking.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
            >
              <FilterX className="w-3.5 h-3.5" />
              Reset Filters
            </button>
            <Link
              href="/operations/containers/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-bold text-white"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add Container
            </Link>
          </div>
        </div>
      ) : (
        <>
        {viewMode === "table" && (
        <div className="hidden xl:block rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-3.5">Container ID</th>
                  <th className="py-3.5 px-2.5">Carrier</th>
                  <th className="py-3.5 px-3">Route</th>
                  <th className="py-3.5 px-2.5">ETA</th>
                  <th className="py-3.5 px-3">Customer &amp; Cargo</th>
                  <th className="py-3.5 px-2.5">Status</th>
                  <th className="py-3.5 px-2.5 hidden 2xl:table-cell">Last Update</th>
                  <th className="py-3.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredContainers.map((row) => {
                  const src = splitPortLabel(row.sourcePort);
                  const dst = splitPortLabel(row.destinationPort);
                  return (
                    <tr
                      key={row.containerId}
                      onClick={() => router.push(`/operations/containers/${row.containerId}`)}
                      className="hover:bg-sky-50/45 cursor-pointer transition group"
                    >
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <span className="font-mono text-[13px] font-bold text-sky-700 underline decoration-sky-300 underline-offset-2 group-hover:text-sky-800">
                          {row.containerId}
                        </span>
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          <Globe
                            className={`w-3 h-3 shrink-0 ${
                              row.company?.onlineTrackingAvailable && row.company?.status === "Active"
                                ? "text-emerald-600"
                                : "text-slate-400"
                            }`}
                          />
                          <span className="max-w-[92px] truncate" title={row.company?.name}>
                            {row.company?.name?.split(" (")[0] || row.shippingCompanyId}
                          </span>
                        </div>
                      </td>

                      <td
                        className="py-3.5 px-3 whitespace-nowrap"
                        title={`${row.sourcePort} → ${row.destinationPort}`}
                      >
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <span className="inline-flex items-center gap-1">
                            <span>{getPortFlag(src.code)}</span>
                            <span className="font-mono font-bold text-slate-900">{src.code}</span>
                            <span className="text-slate-500 hidden 2xl:inline max-w-[95px] truncate">
                              {src.name}
                            </span>
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="inline-flex items-center gap-1">
                            <span>{getPortFlag(dst.code)}</span>
                            <span className="font-mono font-bold text-slate-900">{dst.code}</span>
                            <span className="text-slate-500 hidden 2xl:inline max-w-[95px] truncate">
                              {dst.name}
                            </span>
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">
                          {formatShortDate(row.eta)}
                        </p>
                        <div className="mt-1">
                          <DelayBadge delayInfo={row.delay} hasEta={Boolean(row.eta)} />
                        </div>
                      </td>

                      <td className="py-3.5 px-3 max-w-[180px]">
                        <p className="font-bold text-slate-900 truncate" title={row.customerName}>
                          {row.customerName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5" title={row.itemName}>
                          {row.itemName || "—"}
                        </p>
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap">
                        <StatusBadge status={row.status} size="sm" />
                      </td>

                      <td className="py-3.5 px-2.5 whitespace-nowrap hidden 2xl:table-cell">
                        <ActorBadge updatedBy={row.updatedBy} />
                        <p className="text-[10px] font-mono text-slate-400 mt-1">
                          {formatDateTime(row.updatedDate)}
                        </p>
                      </td>

                      <td
                        className="py-3.5 px-3.5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/operations/containers/${row.containerId}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2 py-1.5 text-[11px] font-bold text-sky-700 transition"
                            title="View Journey"
                          >
                            <GitBranch className="w-3.5 h-3.5" />
                            <span>Journey</span>
                          </Link>
                          <Link
                            href={`/operations/containers/${row.containerId}/edit`}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
                            title="Edit Container Details"
                            aria-label={`Edit ${row.containerId}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeletingContainer(row)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition"
                            title="Delete Container"
                            aria-label={`Delete ${row.containerId}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{filteredContainers.length}</strong>{" "}
              containers • Click any row to open its full shipment journey &amp; tracking history
            </span>
            <span className="text-[11px] text-slate-400">
              Showing non-archived shipments by default
            </span>
          </div>
        </div>
        )}
        <div className={viewMode === "cards" ? "grid sm:grid-cols-2 xl:grid-cols-3 gap-4" : "grid sm:grid-cols-2 gap-4 xl:hidden"}>
          {filteredContainers.map((row) => {
            const src = splitPortLabel(row.sourcePort);
            const dst = splitPortLabel(row.destinationPort);
            return (
              <div
                key={row.containerId}
                onClick={() => router.push(`/operations/containers/${row.containerId}`)}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-sky-300 hover:shadow-md cursor-pointer transition space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-extrabold text-sky-700">
                    {row.containerId}
                  </span>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <StatusBadge status={row.status} size="sm" />
                    <Link
                      href={`/operations/containers/${row.containerId}/edit`}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
                      title="Edit Container Details"
                      aria-label={`Edit ${row.containerId}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeletingContainer(row)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      aria-label={`Delete ${row.containerId}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                  <span>
                    {getPortFlag(src.code)} {src.code}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {getPortFlag(dst.code)} {dst.code}
                  </span>
                  <span className="ml-auto">
                    <DelayBadge delayInfo={row.delay} hasEta={Boolean(row.eta)} />
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {row.customerName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {row.itemName || "No item name"}
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{row.company?.name?.split(" (")[0] || row.shippingCompanyId}</span>
                  <span className="font-bold text-sky-700 flex items-center gap-1">
                    <GitBranch className="w-3 h-3" /> View Journey →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deletingContainer)}
        onClose={() => setDeletingContainer(null)}
        onConfirm={async () => {
          if (deletingContainer) {
            await deleteContainer(deletingContainer.containerId);
            setDeletingContainer(null);
          }
        }}
        title={`Delete container ${deletingContainer?.containerId || ""}?`}
        description="This permanently removes the shipment and cascades cleanup across all tracking history and carrier sync logs."
        confirmLabel="Delete Container"
        impactItems={[
          `${cascadeTrackingCount} tracking timeline ${cascadeTrackingCount === 1 ? "entry" : "entries"} will be removed`,
          `${cascadeSyncCount} carrier sync ${cascadeSyncCount === 1 ? "record" : "records"} will be removed`,
        ]}
      />
    </div>
  );
}

function KeyedContainersGrid() {
  const searchParams = useSearchParams();
  return <ContainersGridContent key={searchParams.toString()} />;
}

export default function OperationsContainersPage() {
  return (
    <DashboardShell
      requiredRole="OperationManager"
      pageTitle="All Active Containers"
      pageSubtitle="Live container shipments — click any container to inspect its timeline and update status"
    >
      <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading containers...</div>}>
        <KeyedContainersGrid />
      </Suspense>
    </DashboardShell>
  );
}
