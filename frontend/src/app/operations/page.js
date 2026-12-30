"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Package,
  Ship,
  Anchor,
  AlertTriangle,
  ArrowRight,
  PlusCircle,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import {
  StatusBadge,
  DelayBadge,
  ActorBadge,
} from "@/components/ui/StatusBadge";
import { useCHAStore } from "@/context/CHAStoreContext";
import { formatDateTime, splitPortLabel } from "@/lib/formatters";
import { formatStatusLabel } from "@/constants/domainConstants";

const STATUS_COLORS = {
  YetToStart: "#64748B",
  InTransit: "#0284C7",
  Arrived: "#D97706",
  Delivered: "#059669",
  Archived: "#52525B",
};

function SparkCardChart({ data, dataKey, color, id }) {
  return (
    <div className="h-11 w-24 min-w-0">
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

export default function OperationsHomePage() {
  const router = useRouter();
  const { stats } = useCHAStore();
  const recentUpdates = stats.recentUpdates || [];

  const statusChartData = Object.entries(stats.statusCounts).map(([name, value]) => ({
    name,
    label: formatStatusLabel(name),
    value,
    color: STATUS_COLORS[name] || "#0284C7",
  }));

  const agingChartData = [
    { bucket: "On Schedule", count: stats.agingBuckets["On Schedule"], fill: "#10B981" },
    { bucket: "1–2 Days", count: stats.agingBuckets["1–2 Days Delay"], fill: "#F59E0B" },
    { bucket: "3–5 Days", count: stats.agingBuckets["3–5 Days Delay"], fill: "#F97316" },
    { bucket: "6–10 Days", count: stats.agingBuckets["6–10 Days Delay"], fill: "#E11D48" },
    { bucket: "10+ Critical", count: stats.agingBuckets["10+ Days Critical"], fill: "#9F1239" },
  ];

  const portWorkloadData = stats.portWorkload || [];

  const velocityTrend = stats.liveTrend || [];

  return (
    <DashboardShell
      requiredRole="OperationManager"
      pageTitle="Operations Command Dashboard"
      pageSubtitle="Total container volume, status distribution, clearance velocity & delay aging"
    >
      <div className="space-y-6">
        {/* Top Filter Strip & Actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1 sm:pb-0 sm:flex-wrap">
            {Object.entries(stats.statusCounts).map(([st, count]) => (
              <Link
                key={st}
                href={`/operations/containers?status=${st}`}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:border-sky-300 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition whitespace-nowrap shrink-0"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: STATUS_COLORS[st] }}
                />
                <span>{formatStatusLabel(st)}</span>
                <span className="font-mono font-bold text-slate-900">{count}</span>
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/operations/containers"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition"
            >
              Active Containers
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/operations/containers/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1D36] hover:bg-slate-800 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4 text-sky-400" />
              Add Container
            </Link>
          </div>
        </div>

        {/* 4 KPI Cards with Inline Sparklines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            {
              title: "Total Containers",
              value: stats.totalContainers,
              sub: `${stats.activeCount} active • ${stats.archivedCount} archived`,
              icon: Package,
              color: "text-sky-600 bg-sky-50 border-sky-200",
              sparkColor: "#0284C7",
              sparkKey: "cleared",
            },
            {
              title: "In Transit",
              value: stats.statusCounts.InTransit,
              sub: "Active ocean & feeder voyages",
              icon: Ship,
              color: "text-blue-600 bg-blue-50 border-blue-200",
              sparkColor: "#2563EB",
              sparkKey: "inTransit",
            },
            {
              title: "Arrived at Port",
              value: stats.statusCounts.Arrived,
              sub: "Awaiting customs & gate-out",
              icon: Anchor,
              color: "text-amber-600 bg-amber-50 border-amber-200",
              sparkColor: "#D97706",
              sparkKey: "autoSynced",
            },
            {
              title: "Aging Due to Delay",
              value: stats.delayedCount,
              sub: "Past expected arrival date",
              icon: AlertTriangle,
              color: "text-rose-600 bg-rose-50 border-rose-200",
              sparkColor: "#E11D48",
              sparkKey: "delayed",
            },
          ].map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <motion.div
                key={kpi.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:shadow-md transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{kpi.title}</span>
                  <div className={`p-2 rounded-xl border ${kpi.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <div>
                    <div className="text-3xl font-extrabold text-slate-900">
                      <AnimatedCounter value={kpi.value} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{kpi.sub}</p>
                  </div>
                  <SparkCardChart
                    data={velocityTrend}
                    dataKey={kpi.sparkKey}
                    color={kpi.sparkColor}
                    id={`om-spark-${idx}`}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Row 2: Composed Velocity Chart + Interactive Status Donut */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Clearance Velocity &amp; Delay Trend
                </h2>
                <p className="text-xs text-slate-500">
                  Weekly containers cleared vs active transit volume &amp; delayed files
                </p>
              </div>
            </div>
            <div className="h-56 sm:h-68 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={velocityTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="omTransitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284C7" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0284C7" stopOpacity={0} />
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
                    dataKey="inTransit"
                    name="In Transit Volume"
                    fill="url(#omTransitGrad)"
                    stroke="#0284C7"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="cleared"
                    name="Cleared & Delivered"
                    barSize={22}
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="delayed"
                    name="Delayed Beyond ETA"
                    stroke="#E11D48"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Interactive Status-Wise Breakup Donut */}
          <div className="lg:col-span-5 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Status-Wise Container Breakup
              </h2>
              <p className="text-xs text-slate-500">
                Click any slice to open filtered containers
              </p>
            </div>
            <div className="relative h-56 w-full min-w-0 my-1">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="label"
                    innerRadius={58}
                    outerRadius={86}
                    paddingAngle={3}
                    isAnimationActive={false}
                    onClick={(entry) => {
                      if (entry?.name) {
                        router.push(`/operations/containers?status=${entry.name}`);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-extrabold text-slate-900">
                  {stats.totalContainers}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Total
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
              {statusChartData.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => router.push(`/operations/containers?status=${s.name}`)}
                  className="flex items-center gap-1.5 rounded-lg hover:bg-slate-50 p-1 text-left transition"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: s.color }}
                  />
                  <span className="text-slate-600 truncate">{s.label}</span>
                  <span className="font-mono font-bold text-slate-900 ml-auto">{s.value}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Row 3: Aging Due to Delay + Destination Port Load */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Aging Due to Delay (Active Shipments)
                </h2>
                <p className="text-xs text-slate-500">
                  Days overdue relative to expected arrival date
                </p>
              </div>
              <Link
                href="/operations/containers?filter=delayed"
                className="text-xs font-bold text-rose-600 hover:underline"
              >
                View {stats.delayedCount} Delayed →
              </Link>
            </div>
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={agingChartData} barSize={36}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: "#475569" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Containers" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                    {agingChartData.map((entry) => (
                      <Cell key={entry.bucket} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Destination Port Clearance Load
                </h2>
                <p className="text-xs text-slate-500">
                  Active shipments grouped by arrival terminal
                </p>
              </div>
            </div>
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={portWorkloadData} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    type="category"
                    dataKey="port"
                    width={58}
                    tick={{ fontSize: 11, fill: "#0F172A", fontWeight: 700 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar dataKey="YetToStart" name="Yet To Start" stackId="p" fill="#64748B" isAnimationActive={false} />
                  <Bar dataKey="InTransit" name="In Transit" stackId="p" fill="#0284C7" isAnimationActive={false} />
                  <Bar dataKey="Arrived" name="Arrived" stackId="p" fill="#D97706" isAnimationActive={false} />
                  <Bar dataKey="Delivered" name="Delivered" stackId="p" fill="#10B981" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Row 4: Delayed Priority Queue + Recent Updates */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-rose-50/40 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="truncate">Delayed Containers Requiring Attention</span>
              </h3>
              <span className="text-xs font-mono font-bold text-rose-700 whitespace-nowrap shrink-0">
                {stats.delayedList.length} overdue
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto custom-scrollbar">
              {stats.delayedList.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                  All active containers are currently on schedule!
                </div>
              ) : (
                stats.delayedList.map((c) => {
                  const src = splitPortLabel(c.sourcePort);
                  const dst = splitPortLabel(c.destinationPort);
                  return (
                    <Link
                      key={c.containerId}
                      href={`/operations/containers/${c.containerId}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-sky-50/50 transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-700">
                            {c.containerId}
                          </span>
                          <StatusBadge status={c.status} size="sm" />
                        </div>
                        <p className="text-xs font-semibold text-slate-800 mt-1 truncate">
                          {c.customerName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {src.code} → {dst.code}
                        </p>
                      </div>
                      <DelayBadge delayInfo={c.delay} hasEta={Boolean(c.eta)} />
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Recent Status Updates
              </h3>
              <Link
                href="/operations/tracking"
                className="text-xs font-bold text-sky-600 hover:underline"
              >
                View History →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto custom-scrollbar">
              {recentUpdates.map((t) => (
                <Link
                  key={t.trackingId}
                  href={`/operations/containers/${t.containerId}`}
                  className="block px-5 py-3.5 hover:bg-slate-50 transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-700">
                        {t.containerId}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-700">
                        {t.oldStatus
                          ? `${formatStatusLabel(t.oldStatus)} → ${formatStatusLabel(t.newStatus)}`
                          : formatStatusLabel(t.newStatus)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ActorBadge updatedBy={t.updatedBy} />
                      <span className="text-[10px] font-mono text-slate-400">
                        {formatDateTime(t.updatedDate)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 line-clamp-1">{t.comment}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
