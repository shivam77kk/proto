"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  RefreshCw,
  Play,
  Clock,
  CheckCircle2,
  Globe,
  ShieldCheck,
  Ship,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { formatDateTime } from "@/lib/formatters";

function AdminAutomationContent() {
  const searchParams = useSearchParams();
  const initialContainerParam = (searchParams.get("containerId") || "").toUpperCase();
  const { store, activeSyncJobs, automationEnabled, runCarrierSync, deleteSyncJob } = useCHAStore();
  const [deletingJob, setDeletingJob] = useState(null);

  const trackableContainers = useMemo(() => {
    return store.containers.filter((c) => {
      if (c.status === "Archived") return false;
      const sc = store.shippingCompanies.find((s) => s.id === c.shippingCompanyId);
      return Boolean(sc?.onlineTrackingAvailable && sc?.status === "Active");
    });
  }, [store.containers, store.shippingCompanies]);

  const [selectedContainerId, setSelectedContainerId] = useState(initialContainerParam);

  // Always derive a valid active container ID so deleting/archiving never leaves stale state
  const effectiveContainerId = trackableContainers.some(
    (c) => c.containerId === selectedContainerId
  )
    ? selectedContainerId
    : trackableContainers[0]?.containerId || "";

  const selectedContainer = trackableContainers.find(
    (c) => c.containerId === effectiveContainerId
  );
  const selectedCompany = store.shippingCompanies.find(
    (s) => s.id === selectedContainer?.shippingCompanyId
  );

  const liveJob = effectiveContainerId ? activeSyncJobs[effectiveContainerId] : null;

  const containerOptions = trackableContainers.map((c) => ({
    value: c.containerId,
    label: `${c.containerId} — ${c.customerName}`,
    subtitle: `${c.sourcePort} → ${c.destinationPort}`,
  }));

  return (
    <>
      <div className="space-y-6">
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: On-Demand Sync Runner */}
          <div className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-600">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Run On-Demand Carrier Portal Sync
                </h2>
                <p className="text-xs text-slate-500">
                  Select an active shipment with online portal access to fetch the latest status
                </p>
              </div>
            </div>

            {!automationEnabled && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                Automated carrier sync is currently offline in this environment. Historical sync
                activity below remains live and manageable, and status updates can be logged from
                Operations.
              </div>
            )}

            {trackableContainers.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
                <p className="text-sm font-bold text-slate-800">
                  No active shipments eligible for online sync
                </p>
                <p className="text-xs text-slate-500">
                  Enable Online Tracking on a shipping company or add an active container.
                </p>
                <Link
                  href="/admin/shipping-companies"
                  className="inline-block mt-2 text-xs font-bold text-sky-700 hover:underline"
                >
                  Configure Shipping Companies →
                </Link>
              </div>
            ) : (
              <>
                <CustomDropdown
                  label="Select Active Container (Online Tracking Connected)"
                  value={effectiveContainerId}
                  onChange={setSelectedContainerId}
                  options={containerOptions}
                />

                {selectedContainer && selectedCompany && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <Ship className="w-4 h-4 text-sky-600" />
                        <span>{selectedCompany.name}</span>
                      </div>
                      <StatusBadge status={selectedContainer.status} size="sm" />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-slate-400 font-semibold">Route Corridor</p>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {selectedContainer.sourcePort} → {selectedContainer.destinationPort}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400 font-semibold">Connected Portal</p>
                        <p className="font-mono text-[11px] text-sky-700 truncate mt-0.5">
                          {selectedCompany.onlineTrackingUrl}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {liveJob && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-sky-200 bg-sky-50/80 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-sky-900">
                      <span className="flex items-center gap-2">
                        <RefreshCw className={`w-3.5 h-3.5 ${liveJob.running ? "animate-spin" : ""}`} />
                        {liveJob.stage}
                      </span>
                      <span className="font-mono">{liveJob.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-sky-100 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 transition-all duration-500 rounded-full"
                        style={{ width: `${liveJob.progress}%` }}
                      />
                    </div>
                  </motion.div>
                )}

                <button
                  type="button"
                  disabled={!effectiveContainerId || !automationEnabled || liveJob?.running}
                  onClick={() => {
                    void runCarrierSync(effectiveContainerId);
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-bold text-white shadow-sm transition"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {!automationEnabled
                      ? "Auto-Sync Offline"
                      : liveJob?.running
                      ? "Syncing Carrier Portal..."
                      : "Sync Carrier Status Now"}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Right: Sync Schedule Guarantees */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Automated Tracking Reliability
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Complex shipping line websites can take several minutes to respond. ClearPort runs
              carrier checks in the background so operator workflows stay fast and uninterrupted.
            </p>
            <div className="space-y-3">
              {[
                {
                  icon: Clock,
                  title: "Extended Carrier Check Window",
                  desc: "Multi-minute background monitoring ensures slow shipping portals finish checking without interruptions.",
                },
                {
                  icon: Globe,
                  title: "Automatic Portal Routing",
                  desc: "Only shipments assigned to carriers with Online Tracking enabled are queued for auto-sync.",
                },
                {
                  icon: ShieldCheck,
                  title: "Seamless Timeline Updates",
                  desc: "Confirmed vessel and arrival updates appear automatically on the shipment timeline under System Sync.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start gap-3"
                  >
                    <Icon className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent Sync Activity Table */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Recent Carrier Sync Activity
                </h3>
                {!automationEnabled && (
                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full whitespace-nowrap">
                    Historical records • Live sync offline
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Shows past automated portal check runs only (not all shipments).{" "}
                <Link
                  href="/admin/containers?scope=ALL"
                  className="font-semibold text-sky-700 hover:underline"
                >
                  View all containers →
                </Link>
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">{store.rpaJobs.length} checks</span>
          </div>
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {store.rpaJobs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No carrier sync runs recorded yet.
              </div>
            ) : (
              store.rpaJobs.map((job) => (
                <div key={job.jobId} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-sky-700">{job.jobId}</span>
                      <span className="font-mono font-bold text-slate-900 truncate">
                        {job.containerId}
                      </span>
                    </div>
                    {job.extractedStatus ? (
                      <StatusBadge status={job.extractedStatus} size="sm" />
                    ) : (
                      <span className="text-slate-400 font-medium">—</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{job.summary}</p>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-mono">
                      {job.durationSec}s • {formatDateTime(job.executedAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeletingJob(job)}
                      aria-label={`Delete sync record ${job.jobId}`}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="hidden md:block overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Sync ID</th>
                  <th className="py-3 px-4">Container</th>
                  <th className="py-3 px-4">Carrier Portal &amp; Summary</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Verified Status</th>
                  <th className="py-3 px-4">Completed At</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {store.rpaJobs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No carrier sync runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  store.rpaJobs.map((job) => (
                    <tr key={job.jobId} className="hover:bg-slate-50 transition">
                      <td className="py-3.5 px-5 font-mono font-bold text-sky-700 whitespace-nowrap">
                        {job.jobId}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {job.containerId}
                      </td>
                      <td className="py-3.5 px-4 max-w-sm">
                        <p className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-700 truncate max-w-[260px]">
                          <Globe className="w-3 h-3 shrink-0" />
                          {job.portalUrl}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{job.summary}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono font-semibold text-slate-800">
                          {job.durationSec}s
                        </span>
                        <p className="text-[11px] text-emerald-600 flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3 h-3" /> {job.status}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {job.extractedStatus ? (
                          <StatusBadge status={job.extractedStatus} size="sm" />
                        ) : (
                          <span className="text-slate-400 font-medium">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-500 whitespace-nowrap">
                        {formatDateTime(job.executedAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setDeletingJob(job)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-400 transition"
                          aria-label={`Delete sync record ${job.jobId}`}
                          title="Delete sync record"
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
        open={Boolean(deletingJob)}
        onClose={() => setDeletingJob(null)}
        onConfirm={async () => {
          if (deletingJob) {
            await deleteSyncJob(deletingJob.jobId);
            setDeletingJob(null);
          }
        }}
        title={`Remove sync record ${deletingJob?.jobId || ""}?`}
        description="This removes the sync log entry from the Carrier Auto-Sync history without deleting the container."
        confirmLabel="Remove Record"
      />
    </>
  );
}

function KeyedAdminAutomation() {
  const searchParams = useSearchParams();
  return <AdminAutomationContent key={searchParams.toString()} />;
}

export default function AdminAutomationPage() {
  return (
    <DashboardShell
      requiredRole="Admin"
      pageTitle="Carrier Auto-Sync Center"
      pageSubtitle="Automated schedule verification across connected shipping line portals"
    >
      <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading carrier sync center...</div>}>
        <KeyedAdminAutomation />
      </Suspense>
    </DashboardShell>
  );
}
