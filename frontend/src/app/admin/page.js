"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Users,
  Building2,
  RefreshCw,
  Package,
  Anchor,
  ArrowRight,
  Globe,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { RoleBadge } from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { formatDateTime } from "@/lib/formatters";

function MiniSparkline({ data, dataKey, color, id }) {
  return (
    <div className="h-9 w-full min-w-0 mt-2.5">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.35} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${id})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function AdminOverviewPage() {
  const { stats } = useCHAStore();
  const recentCarriers = stats.recentCarriers || [];
  const recentUsers = stats.recentUsers || [];

  const carrierLoadData = (stats.carrierLoad || []).map((c) => ({
    ...c,
    name: String(c.name || "").replace(/\s+Shipping Lines$/i, ""),
  }));

  const portalCoveragePct = stats.totalCompanies
    ? Math.round((stats.trackableCompanies / stats.totalCompanies) * 100)
    : 0;
  const activeSeatPct = stats.totalUsers
    ? Math.round((stats.activeUsers / stats.totalUsers) * 100)
    : 0;

  const radialData = [
    { name: "Schedule Health", value: stats.scheduleHealthPct ?? 100, fill: "#10B981" },
    { name: "Active Seats", value: activeSeatPct, fill: "#8B5CF6" },
    { name: "Online Portals", value: portalCoveragePct, fill: "#0284C7" },
    { name: "Sync Reliability", value: stats.syncSuccessRatePct ?? 100, fill: "#2563EB" },
  ];

  const sparkTrend = stats.liveTrend || [];

  return (
    <DashboardShell
      requiredRole="Admin"
      pageTitle="Admin Executive Control Tower"
      pageSubtitle="Team access, shipping carrier connectivity & automated sync telemetry"
    >
      <div className="space-y-6">
        {/* Top KPI Row with Inline Sparklines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 2xl:gap-3.5">
          {[
            {
              title: "Team Members",
              val: stats.totalUsers,
              sub: `${stats.adminCount} Admin • ${stats.omCount} Operations`,
              icon: Users,
              accent: "text-violet-600 bg-violet-50 border-violet-200",
              sparkColor: "#7C3AED",
              sparkKey: "manual",
              href: "/admin/users",
            },
            {
              title: "Shipping Companies",
              val: stats.totalCompanies,
              sub: `${stats.trackableCompanies} connected online`,
              icon: Building2,
              accent: "text-sky-600 bg-sky-50 border-sky-200",
              sparkColor: "#0284C7",
              sparkKey: "inTransit",
              href: "/admin/shipping-companies",
            },
            {
              title: "Carrier Sync Runs",
              val: stats.rpaJobCount,
              sub: `${stats.syncSuccessRatePct ?? 100}% completion rate`,
              icon: RefreshCw,
              accent: "text-indigo-600 bg-indigo-50 border-indigo-200",
              sparkColor: "#4F46E5",
              sparkKey: "autoSynced",
              href: "/admin/automation",
            },
            {
              title: "Managed Containers",
              val: stats.totalContainers,
              sub: `${stats.activeCount} active • ${stats.archivedCount} archived`,
              icon: Package,
              accent: "text-emerald-600 bg-emerald-50 border-emerald-200",
              sparkColor: "#059669",
              sparkKey: "cleared",
              href: "/admin/containers?scope=ALL",
              ctaLabel: "View all",
            },
            {
              title: "Total Arrived",
              val: stats.arrivedCount ?? 0,
              sub:
                (stats.arrivedDelayedCount ?? 0) > 0
                  ? `${stats.arrivedDelayedCount} delayed past ETA`
                  : "All on schedule",
              icon: Anchor,
              accent: "text-amber-600 bg-amber-50 border-amber-200",
              sparkColor: "#D97706",
              sparkKey: "delayed",
              href: "/admin/containers?scope=ARRIVED",
              ctaLabel: "View arrived",
            },
          ].map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="min-w-0 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 2xl:p-4 shadow-xs hover:shadow-md transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1.5 min-h-8">
                    <span className="text-[11px] 2xl:text-xs font-semibold text-slate-500 leading-tight whitespace-nowrap truncate" title={card.title}>
                      {card.title}
                    </span>
                    <div className={`p-1.5 2xl:p-2 rounded-xl border shrink-0 ${card.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-2">
                    <div className="text-3xl font-extrabold text-slate-900 leading-none">
                      <AnimatedCounter value={card.val} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5 whitespace-nowrap truncate" title={card.sub}>
                      {card.sub}
                    </p>
                  </div>
                  <MiniSparkline
                    data={sparkTrend}
                    dataKey={card.sparkKey}
                    color={card.sparkColor}
                    id={`adm-spark-${i}`}
                  />
                </div>
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex justify-end">
                  <Link
                    href={card.href}
                    className="text-xs font-bold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {card.ctaLabel || "Manage"} <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Row 2: Dual-Gradient AreaChart + Radial Gauges */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Automated Carrier Sync vs Manual Updates
                </h2>
                <p className="text-xs text-slate-500">
                  6-week shift toward automated carrier tracking across connected portals
                </p>
              </div>
              <Link
                href="/admin/automation"
                className="text-xs font-bold text-sky-600 hover:underline inline-flex items-center gap-1"
              >
                Open Auto-Sync <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="h-56 sm:h-68 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={sparkTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradAuto" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284C7" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0284C7" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradManual" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="week" tick={{ fontSize: 12, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Area
                    type="monotone"
                    dataKey="autoSynced"
                    name="Automated Carrier Sync"
                    stroke="#0284C7"
                    strokeWidth={2.5}
                    fill="url(#gradAuto)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="manual"
                    name="Manual Operator Updates"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fill="url(#gradManual)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Agency Readiness Gauges
                </h2>
                <p className="text-xs text-slate-500">
                  Portal coverage, active team seats &amp; sync health (%)
                </p>
              </div>
            </div>
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <RadialBarChart
                  cx="50%"
                  cy="50%"
                  innerRadius="26%"
                  outerRadius="95%"
                  barSize={14}
                  data={radialData}
                  startAngle={180}
                  endAngle={-180}
                >
                  <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                  <RadialBar background clockWise dataKey="value" cornerRadius={8} isAnimationActive={false} />
                  <Tooltip
                    formatter={(value) => [`${value}%`, "Score"]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-100 text-xs">
              {radialData.map((r) => (
                <div key={r.name} className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: r.fill }}
                  />
                  <span className="text-slate-600 truncate">{r.name}</span>
                  <span className="font-mono font-bold text-slate-900 ml-auto shrink-0">{r.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 3: Horizontal Stacked Bar (Carrier Load) + Team Directory */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  Shipment Volume by Shipping Company
                </h3>
                <p className="text-xs text-slate-500">
                  Containers split by online-tracked vs manual carriers
                </p>
              </div>
              <Link
                href="/admin/shipping-companies"
                className="text-xs font-bold text-sky-600 hover:underline whitespace-nowrap shrink-0"
              >
                Carriers →
              </Link>
            </div>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={carrierLoadData}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={96}
                    tick={{ fontSize: 11, fill: "#334155", fontWeight: 600 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="AutoSynced" name="Online Tracking" stackId="a" fill="#0284C7" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                  <Bar dataKey="Manual" name="Manual Tracking" stackId="a" fill="#94A3B8" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right Split: Shipping Portals + Team Snapshot */}
          <div className="lg:col-span-6 min-w-0 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-sky-600 shrink-0" />
                  <span className="truncate">Connected Carrier Portals</span>
                </h3>
                <Link
                  href="/admin/shipping-companies"
                  className="text-xs font-semibold text-sky-600 hover:underline whitespace-nowrap shrink-0"
                >
                  Configure
                </Link>
              </div>
              <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto custom-scrollbar">
                {recentCarriers.map((sc) => {
                  const isActive = sc.status === "Active";
                  const isOnlineActive = Boolean(sc.onlineTrackingAvailable && isActive);
                  return (
                    <div key={sc.id} className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">{sc.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {isOnlineActive
                            ? sc.onlineTrackingUrl
                            : !isActive
                            ? "Carrier inactive"
                            : "Manual updates only"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border whitespace-nowrap ${
                          isOnlineActive
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : !isActive
                            ? "bg-zinc-100 text-zinc-600 border-zinc-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {isOnlineActive ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : !isActive ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Globe className="w-3 h-3" />
                        )}
                        {isOnlineActive ? "Online" : !isActive ? "Inactive" : "Manual"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-violet-600 shrink-0" />
                  <span className="truncate">Team Access Directory</span>
                </h3>
                <Link
                  href="/admin/users"
                  className="text-xs font-semibold text-sky-600 hover:underline whitespace-nowrap shrink-0"
                >
                  Manage Users
                </Link>
              </div>
              <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto custom-scrollbar">
                {recentUsers.map((u) => (
                  <div key={u.id} className="px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 min-w-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {u.name}{" "}
                        <span className="font-mono font-normal text-slate-400">
                          ({u.employeeId})
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        Last updated {formatDateTime(u.updatedDate)}
                      </p>
                    </div>
                    <RoleBadge role={u.role} className="shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
