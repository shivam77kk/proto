"use client";

import React, { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { ContainerForm } from "@/components/operations/ContainerForm";
import { useCHAStore } from "@/context/CHAStoreContext";
import { safeDecodePathParam } from "@/lib/formatters";

function EditContainerContent({ params }) {
  const resolvedParams = use(params);
  const containerId = safeDecodePathParam(resolvedParams.id);
  const { currentUser, isHydrated, fetchContainerDetail } = useCHAStore();

  const requestKey = currentUser ? `${currentUser.id}:${containerId.toUpperCase()}` : "";
  const [result, setResult] = useState({ key: "", container: null });

  useEffect(() => {
    if (!isHydrated || !requestKey || !containerId) return;
    let active = true;
    fetchContainerDetail(containerId).then((res) => {
      if (!active) return;
      setResult({
        key: requestKey,
        container: res.ok ? res.data?.container || null : null,
      });
    });

    return () => {
      active = false;
    };
  }, [containerId, fetchContainerDetail, isHydrated, requestKey]);

  const isLoading = !isHydrated || !requestKey || result.key !== requestKey;
  const existing = result.key === requestKey ? result.container : null;

  return (
    <DashboardShell
      requiredRole="OperationManager"
      pageTitle={`Edit Container: ${containerId}`}
      pageSubtitle="Update container ports, ETA, customer info, shipping line & status"
    >
      {isLoading ? (
        <div className="max-w-lg mx-auto rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading Container Form...
        </div>
      ) : existing ? (
        <ContainerForm key={existing.containerId} mode="edit" initialContainer={existing} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-bold text-slate-900">Container not found.</p>
          <Link
            href="/operations/containers"
            className="text-xs font-bold text-sky-600 hover:underline mt-2 inline-block"
          >
            Back to Grid
          </Link>
        </div>
      )}
    </DashboardShell>
  );
}

export default function EditContainerPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Loading Container Form...
        </div>
      }
    >
      <EditContainerContent params={params} />
    </Suspense>
  );
}
