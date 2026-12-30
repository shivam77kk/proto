"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { animate, createScope } from "animejs";
import {
  Ship,
  Anchor,
  MapPin,
  User,
  Package,
  Phone,
  Mail,
  Clock,
  Globe,
  ExternalLink,
  Edit3,
  ArrowLeft,
  ChevronDown,
  CheckCircle2,
  Bot,
  UserCheck,
  Trash2,
} from "lucide-react";
import { StatusBadge, DelayBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  formatDateTime,
  formatFullTimestamp,
  getPortFlag,
  getSafeExternalUrl,
  splitPortLabel,
} from "@/lib/formatters";
import { CONTAINER_STATUSES, formatStatusLabel } from "@/constants/domainConstants";

export function ContainerTreeView({
  container,
  company,
  trackingLogs,
  delayInfo,
  syncJobCount = 0,
  onDeleteContainer,
  onDeleteTrackingLog,
}) {
  const timelineRef = useRef(null);
  const prevCountRef = useRef(trackingLogs.length);
  const [expandedComments, setExpandedComments] = useState({});
  const [confirmDeleteContainer, setConfirmDeleteContainer] = useState(false);
  const [deletingLog, setDeletingLog] = useState(null);

  // Chronological timeline oldest -> newest so vertical flow reads naturally top to bottom like Image 3
  const chronologicalLogs = [...trackingLogs].reverse();

  const sortedLatestFirst = [...trackingLogs].sort((a, b) => {
    const diff = new Date(b.updatedDate) - new Date(a.updatedDate);
    return diff !== 0 ? diff : String(b.trackingId).localeCompare(String(a.trackingId));
  });
  const deleteLogImpactItems = (() => {
    if (!deletingLog) return [];
    if (sortedLatestFirst[0]?.trackingId !== deletingLog.trackingId) return [];
    const previous = sortedLatestFirst[1];
    if (!previous) {
      return ["This is the only tracking entry for this container; current status stays unchanged."];
    }
    if (previous.newStatus === deletingLog.newStatus) {
      return [
        `Status remains ${formatStatusLabel(deletingLog.newStatus)}; latest update timestamp syncs to ${previous.trackingId}.`,
      ];
    }
    return [
      `Container status will roll back from ${formatStatusLabel(deletingLog.newStatus)} to ${formatStatusLabel(previous.newStatus)}.`,
    ];
  })();

  useEffect(() => {
    if (!timelineRef.current) return;
    if (trackingLogs.length <= prevCountRef.current) {
      prevCountRef.current = trackingLogs.length;
      return;
    }
    prevCountRef.current = trackingLogs.length;

    const scope = createScope({ root: timelineRef }).add(() => {
      animate(".latest-milestone-row", {
        scale: [0.98, 1],
        backgroundColor: ["rgba(224, 242, 254, 0.85)", "rgba(255, 255, 255, 0)"],
        duration: 1100,
        ease: "outExpo",
      });
    });

    return () => scope.revert();
  }, [trackingLogs.length]);

  const src = splitPortLabel(container.sourcePort);
  const dst = splitPortLabel(container.destinationPort);
  const currentStageIndex = CONTAINER_STATUSES.indexOf(container.status);

  const initials = container.customerName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const toggleNote = (id) => {
    setExpandedComments((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const upcomingStages = [];
  if (container.status === "YetToStart") {
    upcomingStages.push(
      { port: src.code, sub: src.name, label: "Expected Vessel Departure", time: "Pending" },
      { port: dst.code, sub: dst.name, label: "Expected Arrival (POD)", time: formatDateTime(container.eta) }
    );
  } else if (container.status === "InTransit") {
    upcomingStages.push(
      { port: dst.code, sub: dst.name, label: "Expected Arrival (POD)", time: formatDateTime(container.eta) },
      { port: "Delivery", sub: "Consignee", label: "Customs Release & Delivery", time: "Upcoming" }
    );
  } else if (container.status === "Arrived") {
    upcomingStages.push({
      port: "Delivery",
      sub: "Consignee",
      label: "Out-of-Charge & Gate-Out",
      time: "In Clearance",
    });
  }

  return (
    <div className="grid xl:grid-cols-12 gap-6 items-start">
      {/* LEFT SIDEBAR (3 cols on xl): Consignee & Cargo Profile (matching Image 3 left column) */}
      <div className="xl:col-span-4 space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-extrabold text-slate-900">Customer &amp; Consignment</h2>
            <Link
              href="/operations/containers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Containers
            </Link>
          </div>

          {/* Customer Profile */}
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Consignee / Customer
            </p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-600 to-blue-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 leading-snug">
                  {container.customerName}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Primary Consignee</p>
              </div>
            </div>

            <div className="space-y-2 pt-1 text-xs text-slate-600">
              <div className="flex items-center gap-2.5">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-mono">{container.customerPhone || "Not provided"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate text-sky-700">
                  {container.customerEmail || "Not provided"}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  {container.address || "No delivery address recorded"}
                </span>
              </div>
            </div>
          </div>

          {/* Cargo Item & Shipping Carrier */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Cargo &amp; Carrier Details
            </p>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1">
              <p className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-sky-600" />
                Cargo / Item Name
              </p>
              <p className="text-xs font-bold text-slate-900">
                {container.itemName || "General Containerized Cargo"}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                  <Ship className="w-3.5 h-3.5 text-blue-600" />
                  Shipping Line
                </p>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    company?.onlineTrackingAvailable
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-200/70 text-slate-600"
                  }`}
                >
                  {company?.onlineTrackingAvailable ? "Online Tracking" : "Manual Carrier"}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900">
                {company?.name || "Unassigned Carrier"}
              </p>
              {company?.onlineTrackingAvailable && getSafeExternalUrl(company?.onlineTrackingUrl) && (
                <a
                  href={getSafeExternalUrl(company.onlineTrackingUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 hover:underline"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Open Carrier Portal
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Origin & Destination Summary */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Origin Port</p>
                <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                  <span>{getPortFlag(src.code)}</span>
                  <span className="font-mono">{src.code}</span>
                </p>
                <p className="text-[11px] text-slate-500 truncate">{src.name}</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-2.5">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Destination</p>
                <p className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                  <span>{getPortFlag(dst.code)}</span>
                  <span className="font-mono">{dst.code}</span>
                </p>
                <p className="text-[11px] text-slate-500 truncate">{dst.name}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CENTER TIMELINE CARD (8 cols on xl): BuyCo-Style Vertical Shipment Journey (Image 3) */}
      <div
        ref={timelineRef}
        className="xl:col-span-8 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
      >
        {/* Header Bar matching Image 3 */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0">
              <Ship className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-mono font-extrabold text-slate-900">
                  {container.containerId}
                </h2>
                <StatusBadge status={container.status} size="sm" />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {company?.name?.split(" (")[0] || "Carrier"} • {src.code} → {dst.code}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
            <div className="text-left sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                ETA
              </p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 whitespace-nowrap">
                {formatFullTimestamp(container.eta)}
              </p>
              <div className="mt-1 flex sm:justify-end">
                <DelayBadge delayInfo={delayInfo} hasEta={Boolean(container.eta)} />
              </div>
            </div>

            <div className="flex items-center gap-2">

            <Link
              href={`/operations/containers/${container.containerId}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </Link>
            {onDeleteContainer && (
              <button
                type="button"
                onClick={() => setConfirmDeleteContainer(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 px-3 py-2 text-xs font-bold text-slate-600 transition"
                title="Delete Container"
                aria-label="Delete Container"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
            </div>
          </div>
        </div>

        {/* 5-Stage Lifecycle Progress Strip */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50/70 border-b border-slate-100 overflow-x-auto custom-scrollbar">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 min-w-[320px]">
            {CONTAINER_STATUSES.map((st, idx) => {
              const reached = idx <= currentStageIndex;
              const isCurrent = idx === currentStageIndex;
              return (
                <div key={st} className="space-y-1">
                  <div
                    className={`h-1.5 rounded-full transition-all ${
                      isCurrent
                        ? "bg-sky-600"
                        : reached
                        ? "bg-emerald-500"
                        : "bg-slate-200"
                    }`}
                  />
                  <p
                    className={`text-[10px] font-semibold truncate text-center ${
                      isCurrent
                        ? "text-sky-700 font-bold"
                        : reached
                        ? "text-emerald-700"
                        : "text-slate-400"
                    }`}
                  >
                    {formatStatusLabel(st)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Vertical Timeline Tree Body */}
        <div className="p-4 sm:p-6 space-y-1">
          {chronologicalLogs.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500 mb-2">
              No milestones recorded yet — add a status update below to begin this shipment&apos;s timeline.
            </div>
          )}
          {chronologicalLogs.map((log, idx) => {
            const isLastLog = idx === chronologicalLogs.length - 1;
            const isSystem = log.updatedBy === "System";
            const portShort = (log.location || "").split(" ")[0];
            const flag = getPortFlag(portShort);
            const showVesselBar =
              idx === 1 || (chronologicalLogs.length === 1 && idx === 0);
            const noteOpen = expandedComments[log.trackingId] ?? isLastLog;

            return (
              <React.Fragment key={log.trackingId}>
                <div
                  className={`relative rounded-xl transition ${
                    isLastLog ? "latest-milestone-row" : ""
                  }`}
                >
                  <div className="flex sm:grid sm:grid-cols-12 items-start gap-2.5 sm:gap-3 py-2.5">
                    {/* Left Column: Location / Port Anchor (desktop/tablet) */}
                    <div className="hidden sm:block sm:col-span-3 text-right pr-2 pt-0.5">
                      <p className="text-xs font-bold text-slate-800 leading-tight truncate">
                        {flag !== "⚓" && <span className="mr-1">{flag}</span>}
                        {log.location || src.code}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                        {log.oldStatus
                          ? `${formatStatusLabel(log.oldStatus)} → ${formatStatusLabel(log.newStatus)}`
                          : formatStatusLabel(log.newStatus)}
                      </p>
                    </div>

                    {/* Vertical Trunk Rail + Dot */}
                    <div className="w-4 sm:w-auto sm:col-span-1 flex flex-col items-center relative self-stretch shrink-0">
                      <span
                        className={`w-3 h-3 rounded-full z-10 mt-1 shrink-0 ${
                          isLastLog
                            ? "bg-sky-600 ring-4 ring-sky-100"
                            : "bg-emerald-500 ring-4 ring-white"
                        }`}
                      />
                      {(!isLastLog || upcomingStages.length > 0) && (
                        <span
                          className={`w-0.5 flex-1 mt-1 -mb-3 ${
                            isLastLog && upcomingStages.length > 0
                              ? "border-l-2 border-dashed border-slate-300 bg-transparent"
                              : "bg-sky-500/50"
                          }`}
                        />
                      )}
                    </div>

                    {/* Right Column: Milestone Title + Dotted Leader + Badge + Timestamp */}
                    <div className="flex-1 sm:col-span-8 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleNote(log.trackingId)}
                        className="w-full text-left group"
                      >
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1">
                          <span className="text-xs sm:text-[13px] font-bold text-slate-900 group-hover:text-sky-700 transition truncate max-w-full">
                            {log.milestoneTitle || `Moved to ${formatStatusLabel(log.newStatus)}`}
                          </span>
                          <span className="hidden sm:block flex-1 border-b border-dotted border-slate-300" />
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              isSystem
                                ? "bg-sky-50 text-sky-700 border border-sky-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                            title={isSystem ? "Automated Carrier Sync" : `Updated by ${log.updatedBy}`}
                          >
                            {isSystem ? (
                              <Bot className="w-3 h-3" />
                            ) : (
                              <UserCheck className="w-3 h-3" />
                            )}
                            {isSystem ? "A" : "M"}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                            {formatDateTime(log.updatedDate)}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ml-auto sm:ml-0 ${
                              noteOpen ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                        <p className="sm:hidden text-[11px] text-slate-500 mt-0.5 truncate">
                          {flag !== "⚓" && <span className="mr-1">{flag}</span>}
                          {log.location || src.code} •{" "}
                          {log.oldStatus
                            ? `${formatStatusLabel(log.oldStatus)} → ${formatStatusLabel(log.newStatus)}`
                            : formatStatusLabel(log.newStatus)}
                        </p>
                      </button>

                      <AnimatePresence initial={false}>
                        {noteOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2.5 text-xs text-slate-600 space-y-1">
                              <p className="leading-relaxed text-slate-700">{log.comment}</p>
                              <div className="flex items-center justify-between gap-2 pt-1">
                                <p className="text-[10px] text-slate-400">
                                  Recorded by{" "}
                                  <span className="font-semibold text-slate-600">
                                    {isSystem ? "System (Automated Carrier Sync)" : log.updatedBy}
                                  </span>
                                </p>
                                {onDeleteTrackingLog && (
                                  <button
                                    type="button"
                                    onClick={() => setDeletingLog(log)}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-rose-600 transition whitespace-nowrap shrink-0"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Delete note
                                  </button>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Highlighted Carrier / Vessel Pill spanning the Trunk (Image 3 Signature Element) */}
                {showVesselBar && (
                  <div className="sm:grid sm:grid-cols-12 items-center gap-2 py-2 flex">
                    <div className="hidden sm:block sm:col-span-3" />
                    <div className="w-4 sm:hidden shrink-0" />
                    <div className="flex-1 min-w-0 sm:col-span-9">
                      <div className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-2xl sm:rounded-full bg-gradient-to-r from-[#0284C7] to-[#0369A1] text-white px-3.5 sm:px-4 py-1.5 text-xs font-bold shadow-sm">
                        <Ship className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {log.vesselName || company?.name?.split(" (")[0] || "Ocean Carrier"}
                        </span>
                        {company?.onlineTrackingAvailable && getSafeExternalUrl(company?.onlineTrackingUrl) && (
                          <a
                            href={getSafeExternalUrl(company.onlineTrackingUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-white/20 hover:bg-white/30 px-2.5 py-0.5 text-[11px] font-semibold transition"
                          >
                            Track on Carrier Site
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {/* Upcoming Projected Milestones (Dashed Rail) */}
          {upcomingStages.map((up, idx) => (
            <div key={idx} className="flex sm:grid sm:grid-cols-12 items-start gap-2.5 sm:gap-3 py-2.5 opacity-75">
              <div className="hidden sm:block sm:col-span-3 text-right pr-2 pt-0.5">
                <p className="text-xs font-bold text-slate-600 truncate">
                  {getPortFlag(up.port) !== "⚓" && (
                    <span className="mr-1">{getPortFlag(up.port)}</span>
                  )}
                  {up.port}
                </p>
                <p className="text-[10px] text-slate-400 truncate">{up.sub}</p>
              </div>
              <div className="w-4 sm:w-auto sm:col-span-1 flex flex-col items-center relative self-stretch shrink-0">
                <span className="w-3 h-3 rounded-full border-2 border-slate-300 bg-white z-10 mt-1 shrink-0" />
                {idx < upcomingStages.length - 1 && (
                  <span className="w-0.5 flex-1 mt-1 -mb-3 border-l-2 border-dashed border-slate-300" />
                )}
              </div>
              <div className="flex-1 sm:col-span-8 flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-0.5 pt-0.5 min-w-0">
                <span className="text-xs font-semibold text-slate-600 truncate">
                  <span className="sm:hidden">{up.port} • </span>
                  {up.label}
                </span>
                <span className="hidden sm:block flex-1 border-b border-dotted border-slate-200" />
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-mono text-[10px] font-bold">
                  E
                </span>
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                  {up.time}
                </span>
              </div>
            </div>
          ))}

          {container.status === "Delivered" && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Shipment cleared and delivered to consignee.
            </div>
          )}
          {container.status === "Archived" && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs font-semibold text-zinc-600">
              <CheckCircle2 className="w-4 h-4" />
              Shipment archived; historical timeline preserved.
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteContainer}
        onClose={() => setConfirmDeleteContainer(false)}
        onConfirm={() => {
          setConfirmDeleteContainer(false);
          onDeleteContainer?.(container.containerId);
        }}
        title={`Delete container ${container.containerId}?`}
        description="This permanently removes this container and cleans up all linked tracking entries and carrier sync runs."
        confirmLabel="Delete Container"
        impactItems={[
          `${trackingLogs.length} milestone ${trackingLogs.length === 1 ? "entry" : "entries"} will be removed`,
          `${syncJobCount} carrier sync ${syncJobCount === 1 ? "record" : "records"} will be removed`,
        ]}
      />

      <ConfirmDialog
        open={Boolean(deletingLog)}
        onClose={() => setDeletingLog(null)}
        onConfirm={() => {
          if (deletingLog) {
            onDeleteTrackingLog?.(deletingLog.trackingId);
            setDeletingLog(null);
          }
        }}
        title={`Delete milestone ${deletingLog?.trackingId || ""}?`}
        description="Removing this tracking note updates the container status to match the latest remaining milestone."
        confirmLabel="Delete Entry"
        impactItems={deleteLogImpactItems}
      />
    </div>
  );
}
