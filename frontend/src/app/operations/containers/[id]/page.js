"use client";

import React, { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertTriangle } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ContainerTreeView } from "@/components/operations/ContainerTreeView";
import { ContainerActionPanel } from "@/components/operations/ContainerActionPanel";
import { useCHAStore } from "@/context/CHAStoreContext";
import { safeDecodePathParam } from "@/lib/formatters";

function ContainerDetailContent({ params }) {
  const router = useRouter();
  const resolvedParams = use(params);
  const containerId = safeDecodePathParam(resolvedParams.id);
  const {
    currentUser,
    isHydrated,
    fetchContainerDetail,
    deleteContainer,
    deleteTrackingLog,
    updateContainerStatus,
  } = useCHAStore();

  const requestKey = currentUser ? `${currentUser.id}:${containerId.toUpperCase()}` : "";
  const [result, setResult] = useState({ key: "", detail: null, notFound: false });

  const loadDetail = useCallback(async () => {
    if (!requestKey || !containerId) return;
    const res = await fetchContainerDetail(containerId);
    if (res.ok && res.data?.container) {
      setResult({ key: requestKey, detail: res.data, notFound: false });
    } else {
      setResult({ key: requestKey, detail: null, notFound: true });
    }
  }, [containerId, fetchContainerDetail, requestKey]);

  useEffect(() => {
    if (!isHydrated || !requestKey) return;
    let active = true;
    fetchContainerDetail(containerId).then((res) => {
      if (!active) return;
      if (res.ok && res.data?.container) {
        setResult({ key: requestKey, detail: res.data, notFound: false });
      } else {
        setResult({ key: requestKey, detail: null, notFound: true });
      }
    });
    return () => {
      active = false;
    };
  }, [containerId, fetchContainerDetail, isHydrated, requestKey]);

  const handleStatusUpdated = useCallback(
    async (cid, newStatus, comment, milestoneMeta) => {
      const res = await updateContainerStatus(cid, newStatus, comment, milestoneMeta);
      if (res.ok) {
        await loadDetail();
      }
      return res;
    },
    [loadDetail, updateContainerStatus]
  );

  const handleDeleteTrackingLog = useCallback(
    async (trackingId) => {
      const res = await deleteTrackingLog(trackingId);
      if (res.ok) {
        await loadDetail();
      }
      return res;
    },
    [deleteTrackingLog, loadDetail]
  );

  const handleDeleteContainer = useCallback(
    async (id) => {
      const res = await deleteContainer(id);
      if (res.ok) {
        router.push("/operations/containers");
      }
    },
    [deleteContainer, router]
  );

  const isLoading = !isHydrated || !requestKey || result.key !== requestKey;
  const detail = result.key === requestKey ? result.detail : null;
  const notFoundError = result.key === requestKey && result.notFound;

  if (isLoading) {
    return (
      <DashboardShell
        requiredRole="OperationManager"
        pageTitle={`Shipment Overview: ${containerId}`}
        pageSubtitle="Retrieving live shipment details and milestone timeline"
      >
        <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading Shipment Overview...
        </div>
      </DashboardShell>
    );
  }

  if (notFoundError || !detail?.container) {
    return (
      <DashboardShell
        requiredRole="OperationManager"
        pageTitle="Container Not Found"
        pageSubtitle="The requested container record could not be located"
      >
        <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">
            Container &ldquo;{containerId}&rdquo; Not Found
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Verify the container number or return to the active containers grid.
          </p>
          <Link
            href="/operations/containers"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Active Containers
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const { container, company, trackingLogs, delay, syncJobCount } = detail;

  return (
    <DashboardShell
      requiredRole="OperationManager"
      pageTitle={`Shipment Overview: ${container.containerId}`}
      pageSubtitle={`${container.sourcePort} → ${container.destinationPort} • ${container.customerName}`}
    >
      <div className="space-y-6">
        <ContainerTreeView
          container={container}
          company={company}
          trackingLogs={trackingLogs || []}
          delayInfo={delay}
          syncJobCount={Number(syncJobCount ?? 0)}
          onDeleteContainer={handleDeleteContainer}
          onDeleteTrackingLog={handleDeleteTrackingLog}
        />
        <ContainerActionPanel
          key={`${container.containerId}:${container.status}`}
          container={container}
          company={company}
          onStatusUpdated={handleStatusUpdated}
        />
      </div>
    </DashboardShell>
  );
}

export default function ContainerDetailTreePage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Loading Shipment Overview...
        </div>
      }
    >
      <ContainerDetailContent params={params} />
    </Suspense>
  );
}
