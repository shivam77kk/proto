"use client";

import React, { Suspense, useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  Package,
  Anchor,
  Clock,
  RefreshCw,
  FilterX,
  Globe,
  Eye,
  MapPin,
  Ship,
  User,
  Phone,
  Mail,
  ArrowRight,
  Info,
  AlertCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ModalDrawer } from "@/components/ui/ModalDrawer";
import {
  StatusBadge,
  DelayBadge,
  ActorBadge,
} from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { CONTAINER_STATUSES, formatStatusLabel } from "@/constants/domainConstants";
import { apiRequest } from "@/lib/apiClient";
import {
  formatShortDate,
  formatDateTime,
  splitPortLabel,
  getPortFlag,
  safeDecodePathParam,
} from "@/lib/formatters";

const VALID_SCOPES = ["ACTIVE", "ARRIVED", "DELAYED", "ARCHIVED", "ALL"];

const SORT_OPTIONS = [
  { value: "UPDATED_DESC", label: "Latest Updated" },
  { value: "ETA_ASC", label: "Earliest ETA" },
  { value: "ID_ASC", label: "Container ID (A–Z)" },
];

function isEligibleForAutoSync(container, company) {
  if (!container || container.status === "Archived") return false;
  return Boolean(company?.onlineTrackingAvailable && company?.status === "Active");
}

function getSyncEligibilityNote(container, company, matchingSyncs) {
  if (!container) return "";
  if (container.status === "Archived") {
    return "This shipment is archived and excluded from automated carrier sync.";
  }
  if (!company || company.status !== "Active") {
    return "This shipping company is currently inactive and excluded from automated carrier sync.";
  }
  if (!company.onlineTrackingAvailable) {
    return "This carrier uses manual updates only, so this shipment does not appear in Carrier Auto-Sync.";
  }
  if (matchingSyncs.length === 0) {
    return "Eligible for online sync, with 0 automated check records logged so far.";
  }
  return `${matchingSyncs.length} automated portal check${matchingSyncs.length === 1 ? "" : "s"} recorded for this shipment.`;
}

function AdminContainersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputId = useId();
  const { currentUser, store } = useCHAStore();

  const rawScope = String(searchParams.get("scope") || "").toUpperCase();
  const rawStatus = searchParams.get("status") || "";
  const activeContainerId = safeDecodePathParam(searchParams.get("containerId") || "")
    .trim()
    .toUpperCase();

  const scope = VALID_SCOPES.includes(rawScope)
    ? rawScope
    : rawStatus === "Arrived"
    ? "ARRIVED"
    : rawStatus === "Archived"
    ? "ARCHIVED"
    : "ALL";

  const statusFilter =
    rawStatus && CONTAINER_STATUSES.includes(rawStatus) ? rawStatus : "ALL";

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("UPDATED_DESC");
  const [detailResult, setDetailResult] = useState({
    key: "",
    data: null,
    error: "",
  });

  const detailKey = activeContainerId && currentUser ? `${currentUser.id}:${activeContainerId}` : "";

  useEffect(() => {
    if (!detailKey || !activeContainerId) return;
    let cancelled = false;

    apiRequest(`/containers/${encodeURIComponent(activeContainerId)}`)
      .then((res) => {
        if (cancelled) return;
        if (!res.ok || !res.data?.container) {
          setDetailResult({
            key: detailKey,
            data: null,
            error: res.error || "Shipment record could not be loaded.",
          });
          return;
        }
        setDetailResult({
          key: detailKey,
          data: res.data,
          error: "",
        });
      })
      .catch(() => {
        if (cancelled) return;
        setDetailResult({
          key: detailKey,
          data: null,
          error: "Unable to load shipment details right now.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [activeContainerId, detailKey]);

  const updateQuery = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([k, v]) => {
        if (!v || (v === "ALL" && k === "status")) {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      });
      const qs = next.toString();
      router.replace(qs ? `/admin/containers?${qs}` : "/admin/containers", {
        scroll: false,
      });
    },
    [router, searchParams]
  );

  const handleScopeChange = (nextScope) => {
    updateQuery({ scope: nextScope, status: "", containerId: "" });
  };

  const handleStatusChange = (nextStatus) => {
    updateQuery({
      scope: nextStatus === "Arrived" ? "ARRIVED" : nextStatus === "Archived" ? "ARCHIVED" : scope === "ARRIVED" || scope === "ARCHIVED" ? "ALL" : scope,
      status: nextStatus === "ALL" ? "" : nextStatus,
    });
  };

  const handleOpenDetail = (containerId) => {
    updateQuery({ containerId });
  };

  const handleCloseDetail = () => {
    updateQuery({ containerId: "" });
  };

  const syncJobsByContainer = useMemo(() => {
    const map = {};
    for (const job of store.rpaJobs) {
      if (!map[job.containerId]) map[job.containerId] = [];
      map[job.containerId].push(job);
    }
    return map;
  }, [store.rpaJobs]);

  const enrichedContainers = useMemo(() => {
    return store.containers.map((c) => {
      const company =
        c.company || store.shippingCompanies.find((s) => s.id === c.shippingCompanyId);
      const syncJobs = syncJobsByContainer[c.containerId] || [];
      return {
        ...c,
        company,
        delay: c.delay || {
          isDelayed: false,
          delayDays: 0,
          bucket: "On Schedule",
          severity: "ok",
        },
        syncJobs,
        syncCount: typeof c.syncJobCount === "number" ? c.syncJobCount : syncJobs.length,
        canAutoSync: isEligibleForAutoSync(c, company),
      };
    });
  }, [store.containers, store.shippingCompanies, syncJobsByContainer]);

  const scopeCounts = useMemo(() => {
    let active = 0;
    let arrived = 0;
    let delayed = 0;
    let archived = 0;
    for (const c of enrichedContainers) {
      if (c.status === "Archived") {
        archived += 1;
      } else {
        active += 1;
        if (c.delay.isDelayed) delayed += 1;
      }
      if (c.status === "Arrived") arrived += 1;
    }
    return { active, arrived, delayed, archived, all: enrichedContainers.length };
  }, [enrichedContainers]);

  const filteredContainers = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = enrichedContainers.filter((c) => {
      if (scope === "ACTIVE" && c.status === "Archived") return false;
      if (scope === "ARCHIVED" && c.status !== "Archived") return false;
      if (scope === "ARRIVED" && c.status !== "Arrived") return false;
      if (scope === "DELAYED" && (!c.delay.isDelayed || c.status === "Archived")) {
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
  }, [enrichedContainers, scope, statusFilter, companyFilter, search, sortBy]);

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

  const isLoadingDetail = Boolean(activeContainerId && detailKey && detailResult.key !== detailKey);
  const loadedDetail = detailResult.key === detailKey ? detailResult.data : null;
  const detailError = detailResult.key === detailKey ? detailResult.error : "";

  const drawerContainer = loadedDetail?.container || null;
  const drawerCompany = loadedDetail?.company || null;
  const drawerLogs = loadedDetail?.trackingLogs || [];
  const drawerSyncJobs = activeContainerId ? syncJobsByContainer[activeContainerId] || [] : [];
  const drawerCanAutoSync = isEligibleForAutoSync(drawerContainer, drawerCompany);

  const hasActiveFilters =
    Boolean(search.trim()) || statusFilter !== "ALL" || companyFilter !== "ALL";

  const resetFilters = () => {
    setSearch("");
    setCompanyFilter("ALL");
    setSortBy("UPDATED_DESC");
    if (statusFilter !== "ALL") {
      updateQuery({ status: "" });
    }
  };

  return (
    <div className="space-y-5">
      {/* Read-Only Governance Banner */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <p className="text-xs text-sky-900 leading-relaxed">
            <span className="font-bold">Read-only shipment directory.</span> Shows every live
            container record across all carriers (including manual carriers not listed in Carrier
            Auto-Sync). Shipment creation and status updates are performed by Operations.
          </p>
        </div>
        <Link
          href="/admin/automation"
          className="text-xs font-bold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          Open Carrier Auto-Sync <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Scope Tabs + Quick Counts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-1">
          {[
            { id: "ALL", label: "All Shipments", count: scopeCounts.all, icon: Package },
            { id: "ARRIVED", label: "Arrived", count: scopeCounts.arrived, icon: Anchor },
            { id: "ACTIVE", label: "Active", count: scopeCounts.active, icon: Ship },
            { id: "DELAYED", label: "Delayed ETA", count: scopeCounts.delayed, icon: Clock },
            { id: "ARCHIVED", label: "Archived", count: scopeCounts.archived, icon: Package },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = scope === tab.id;
            const isArrivedActive = active && tab.id === "ARRIVED";
            const isDelayedActive = active && tab.id === "DELAYED";
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleScopeChange(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold border whitespace-nowrap shrink-0 transition ${
                  isArrivedActive
                    ? "bg-amber-50 border-amber-300 text-amber-800 shadow-xs"
                    : isDelayedActive
                    ? "bg-rose-50 border-rose-300 text-rose-700 shadow-xs"
                    : active
                    ? "bg-slate-900 border-slate-900 text-white shadow-xs"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${
                    active && !isArrivedActive && !isDelayedActive
                      ? "bg-white/15 text-white"
                      : isArrivedActive
                      ? "bg-amber-200/70 text-amber-900"
                      : isDelayedActive
                      ? "bg-rose-200/70 text-rose-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
          Showing {filteredContainers.length} of {scopeCounts.all} shipments
        </span>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-2 lg:col-span-5 min-w-0">
          <label
            htmlFor={searchInputId}
            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
          >
            Search Containers
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id={searchInputId}
              name="adminContainerSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Container ID, customer, cargo, port, or carrier..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>
        </div>
        <div className="lg:col-span-2 min-w-0">
          <CustomDropdown
            label="Status"
            value={statusFilter}
            onChange={handleStatusChange}
            options={statusDropdownOptions}
          />
        </div>
        <div className="lg:col-span-3 min-w-0">
          <CustomDropdown
            label="Shipping Company"
            value={companyFilter}
            onChange={setCompanyFilter}
            options={companyDropdownOptions}
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-2 min-w-0 flex items-end gap-2">
          <div className="flex-1 min-w-0">
            <CustomDropdown
              label="Sort"
              value={sortBy}
              onChange={setSortBy}
              options={SORT_OPTIONS}
            />
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition shrink-0"
              aria-label="Reset filters"
              title="Reset filters"
            >
              <FilterX className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results Surface */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {filteredContainers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Package className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-800">No shipments match these filters</p>
            <p className="text-xs text-slate-500">
              Try switching tabs or resetting your search filters.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredContainers.map((c) => {
                const src = splitPortLabel(c.sourcePort);
                const dst = splitPortLabel(c.destinationPort);
                return (
                  <div key={c.containerId} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-sky-700 text-sm">
                          {c.containerId}
                        </p>
                        <p className="font-semibold text-slate-900 truncate mt-0.5">
                          {c.customerName}
                        </p>
                        {c.itemName && (
                          <p className="text-[11px] text-slate-500 truncate">{c.itemName}</p>
                        )}
                      </div>
                      <StatusBadge status={c.status} size="sm" />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
                      <span className="font-mono">
                        {getPortFlag(src.code)} {src.code} → {getPortFlag(dst.code)} {dst.code}
                      </span>
                      <span>•</span>
                      <span>{c.company?.name || c.shippingCompanyId}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] text-slate-500">
                          ETA: {c.eta ? formatShortDate(c.eta) : "No ETA"}
                        </span>
                        <DelayBadge delayInfo={c.delay} hasEta={Boolean(c.eta)} />
                      </div>
                      {c.canAutoSync ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                          <RefreshCw className="w-2.5 h-2.5" />
                          {c.syncCount} sync {c.syncCount === 1 ? "check" : "checks"}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                          {c.status === "Archived" ? "Archived" : "Manual only"}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenDetail(c.containerId)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-700 px-3 py-2 text-xs font-bold text-slate-700 transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Shipment Details
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Container &amp; Customer</th>
                    <th className="py-3 px-4">Route Corridor</th>
                    <th className="py-3 px-4">Shipping Line</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">ETA &amp; Schedule</th>
                    <th className="py-3 px-4">Auto-Sync Checks</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredContainers.map((c) => {
                    const src = splitPortLabel(c.sourcePort);
                    const dst = splitPortLabel(c.destinationPort);
                    return (
                      <motion.tr
                        key={c.containerId}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="hover:bg-sky-50/40 transition"
                      >
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(c.containerId)}
                            className="font-mono font-bold text-sky-700 hover:underline text-left"
                          >
                            {c.containerId}
                          </button>
                          <p className="font-semibold text-slate-900 mt-0.5 truncate max-w-[230px]">
                            {c.customerName}
                          </p>
                          {c.itemName && (
                            <p className="text-[11px] text-slate-500 truncate max-w-[230px]">
                              {c.itemName}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-mono text-slate-800">
                            {getPortFlag(src.code)} {src.code} → {getPortFlag(dst.code)} {dst.code}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[210px] mt-0.5">
                            {dst.name}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-800 whitespace-nowrap">
                            {c.company?.name || c.shippingCompanyId}
                          </p>
                          <div className="mt-0.5">
                            {c.company?.onlineTrackingAvailable && c.company?.status === "Active" ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-700">
                                <Globe className="w-3 h-3" /> Online tracking
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-500">
                                {c.company?.status === "Inactive"
                                  ? "Carrier inactive"
                                  : "Manual updates only"}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={c.status} size="sm" />
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-mono text-slate-800">
                            {c.eta ? formatShortDate(c.eta) : "No ETA"}
                          </p>
                          <div className="mt-1">
                            <DelayBadge delayInfo={c.delay} hasEta={Boolean(c.eta)} />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {c.canAutoSync ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                c.syncCount > 0
                                  ? "bg-sky-50 border-sky-200 text-sky-700"
                                  : "bg-slate-50 border-slate-200 text-slate-600"
                              }`}
                            >
                              <RefreshCw className="w-3 h-3" />
                              {c.syncCount} {c.syncCount === 1 ? "check" : "checks"}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {c.status === "Archived" ? "Archived" : "Manual only"}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(c.containerId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-200 hover:text-sky-700 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Read-Only Container Detail & Timeline Drawer */}
      <ModalDrawer
        open={Boolean(activeContainerId)}
        onClose={handleCloseDetail}
        size="lg"
        title={activeContainerId ? `Shipment ${activeContainerId}` : "Shipment Details"}
        subtitle="Read-only shipment overview, sync coverage, and update timeline"
      >
        {isLoadingDetail ? (
          <div className="py-12 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-sky-600 animate-spin mx-auto" />
            <p className="text-xs font-medium text-slate-500">
              Loading live shipment details...
            </p>
          </div>
        ) : detailError || !drawerContainer ? (
          <div className="py-10 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-bold text-slate-900">Shipment not found</p>
            <p className="text-xs text-slate-500">
              {detailError || "No shipment record exists for this container ID."}
            </p>
          </div>
        ) : (
          <div className="space-y-5 text-xs">
            {/* Header Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={drawerContainer.status} />
                  <DelayBadge
                    delayInfo={drawerContainer.delay}
                    hasEta={Boolean(drawerContainer.eta)}
                  />
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  ETA: {drawerContainer.eta ? formatDateTime(drawerContainer.eta) : "No ETA set"}
                </span>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Route Corridor
                  </p>
                  <p className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>
                      {drawerContainer.sourcePort} → {drawerContainer.destinationPort}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Shipping Company
                  </p>
                  <p className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1.5">
                    <Ship className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>{drawerCompany?.name || drawerContainer.shippingCompanyId}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Customer Profile */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <User className="w-3 h-3" /> Customer &amp; Cargo
                </p>
                <p className="font-bold text-slate-900">{drawerContainer.customerName}</p>
                <p className="text-slate-600">{drawerContainer.itemName || "No cargo description"}</p>
                {drawerContainer.address && (
                  <p className="text-[11px] text-slate-500">{drawerContainer.address}</p>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Contact &amp; Ownership
                </p>
                <p className="flex items-center gap-1.5 text-slate-700">
                  <Phone className="w-3 h-3 text-slate-400" />
                  <span>{drawerContainer.customerPhone || "—"}</span>
                </p>
                <p className="flex items-center gap-1.5 text-slate-700 truncate">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{drawerContainer.customerEmail || "—"}</span>
                </p>
                <p className="text-[11px] text-slate-500 pt-1">
                  Last updated by{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    {drawerContainer.updatedBy}
                  </span>{" "}
                  · {formatDateTime(drawerContainer.updatedDate)}
                </p>
              </div>
            </div>

            {/* Auto-Sync Coverage Explanation */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <RefreshCw className="w-4 h-4 text-sky-600" />
                  <span>Carrier Auto-Sync Coverage</span>
                </div>
                {drawerCanAutoSync && (
                  <Link
                    href={`/admin/automation?containerId=${encodeURIComponent(drawerContainer.containerId)}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-[11px] font-bold text-white transition"
                  >
                    Open in Auto-Sync <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {getSyncEligibilityNote(drawerContainer, drawerCompany, drawerSyncJobs)}
              </p>
              {drawerSyncJobs.length > 0 && (
                <div className="space-y-2 pt-1">
                  {drawerSyncJobs.map((job) => (
                    <div
                      key={job.jobId}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-sky-700">{job.jobId}</span>
                          {job.extractedStatus && (
                            <StatusBadge status={job.extractedStatus} size="sm" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">{job.summary}</p>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {formatDateTime(job.executedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Complete Status Timeline */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Shipment Timeline ({drawerLogs.length})
                </h3>
                <span className="text-[11px] text-slate-400">Newest first</span>
              </div>
              {drawerLogs.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-slate-500">
                  No timeline entries logged yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {drawerLogs.map((log) => (
                    <div
                      key={log.trackingId}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={log.newStatus} size="sm" />
                          <ActorBadge updatedBy={log.updatedBy} />
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">
                          {formatDateTime(log.updatedDate)}
                        </span>
                      </div>
                      {log.milestoneTitle && (
                        <p className="font-bold text-slate-900">{log.milestoneTitle}</p>
                      )}
                      <p className="text-slate-600 leading-relaxed">{log.comment}</p>
                      {(log.location || log.vesselName) && (
                        <p className="text-[11px] text-slate-500">
                          {[log.location, log.vesselName].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDrawer>
    </div>
  );
}

export default function AdminContainersPage() {
  return (
    <DashboardShell
      requiredRole="Admin"
      pageTitle="Containers Overview"
      pageSubtitle="Read-only live directory of all shipments, statuses, and carrier sync coverage"
    >
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            Loading containers overview...
          </div>
        }
      >
        <AdminContainersContent />
      </Suspense>
    </DashboardShell>
  );
}
