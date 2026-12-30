"use client";

import React from "react";
import {
  Clock,
  Ship,
  Anchor,
  CheckCircle2,
  Archive,
  AlertTriangle,
  Bot,
  UserCheck,
  ShieldCheck,
  Briefcase,
} from "lucide-react";
import { cn } from "@/lib/formatters";
import { formatRoleLabel, formatStatusLabel } from "@/constants/domainConstants";

const STATUS_MAP = {
  YetToStart: {
    label: "YetToStart",
    display: "Yet To Start",
    classes: "bg-slate-50 text-slate-700 border-slate-300",
    dot: "bg-slate-500",
    Icon: Clock,
  },
  InTransit: {
    label: "InTransit",
    display: "In Transit",
    classes: "bg-sky-50 text-sky-700 border-sky-300",
    dot: "bg-sky-500",
    Icon: Ship,
  },
  Arrived: {
    label: "Arrived",
    display: "Arrived",
    classes: "bg-amber-50 text-amber-700 border-amber-300",
    dot: "bg-amber-500",
    Icon: Anchor,
  },
  Delivered: {
    label: "Delivered",
    display: "Delivered",
    classes: "bg-emerald-50 text-emerald-700 border-emerald-300",
    dot: "bg-emerald-500",
    Icon: CheckCircle2,
  },
  Archived: {
    label: "Archived",
    display: "Archived",
    classes: "bg-zinc-100 text-zinc-600 border-zinc-300",
    dot: "bg-zinc-500",
    Icon: Archive,
  },
};

export function StatusBadge({ status, showIcon = true, size = "md", className }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.YetToStart;
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        cfg.classes,
        className
      )}
    >
      {showIcon ? (
        <Icon className={size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5"} />
      ) : (
        <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />
      )}
      <span>{formatStatusLabel(status)}</span>
    </span>
  );
}

export function DelayBadge({ delayInfo, hasEta = true, className }) {
  if (!hasEta && (!delayInfo || delayInfo.severity === "ok")) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap",
          className
        )}
      >
        No ETA
      </span>
    );
  }
  if (!delayInfo || delayInfo.severity === "completed") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap",
          className
        )}
      >
        <CheckCircle2 className="w-3 h-3" />
        Completed
      </span>
    );
  }
  if (!delayInfo.isDelayed) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap",
          className
        )}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        On Time
      </span>
    );
  }

  const isCritical = delayInfo.severity === "critical";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        isCritical
          ? "border-rose-300 bg-rose-50 text-rose-700"
          : "border-amber-300 bg-amber-50 text-amber-700",
        className
      )}
    >
      <AlertTriangle className="w-3 h-3" />
      Delayed +{delayInfo.delayDays}d
    </span>
  );
}

export function ActorBadge({ updatedBy, className }) {
  const isSystem = updatedBy === "System";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        isSystem
          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
          : "border-slate-200 bg-slate-100 text-slate-700",
        className
      )}
    >
      {isSystem ? <Bot className="w-3 h-3 text-indigo-600" /> : <UserCheck className="w-3 h-3 text-slate-600" />}
      {isSystem ? "System Sync" : updatedBy || "System"}
    </span>
  );
}

export function RoleBadge({ role, className }) {
  const isAdmin = role === "Admin";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        isAdmin
          ? "border-violet-200 bg-violet-50 text-violet-700"
          : "border-sky-200 bg-sky-50 text-sky-700",
        className
      )}
    >
      {isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <Briefcase className="w-3.5 h-3.5" />}
      {formatRoleLabel(role)}
    </span>
  );
}
