"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Ship,
  Anchor,
  ShieldCheck,
  Briefcase,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Globe,
  ChevronDown,
  Bell,
  Users,
  MapPin,
  Package,
  RefreshCw,
  TrendingUp,
  XCircle,
  Sparkles,
  Phone,
  Mail,
} from "lucide-react";
import { useCHAStore } from "@/context/CHAStoreContext";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { AnimeRouteVisualizer } from "@/components/ui/AnimeRouteVisualizer";
import { StatusBadge } from "@/components/ui/StatusBadge";

const FAQ_ITEMS = [
  {
    q: "How does ClearPort help Custom House Agencies prevent port demurrage?",
    a: "ClearPort continuously tracks container arrival windows against port free-days, automatically surfacing overdue shipments and customs holds in priority queues before detention penalties accumulate.",
  },
  {
    q: "How do Operations Managers and Administrators use different workspaces?",
    a: "When you sign in or create an account, ClearPort directs Operations Managers to shipment tracking, arrival monitoring, and customer clearance notes, while Administrators govern team seats, carrier portals, and automated carrier sync.",
  },
  {
    q: "How does Automated Carrier Tracking work across slow shipping line portals?",
    a: "Once an Administrator connects a carrier tracking portal, our background sync checks sailing schedules and port discharge updates automatically—even on complex carrier portals—posting verified milestones straight onto the shipment timeline.",
  },
  {
    q: "Can we still track carriers that don’t provide an online tracking website?",
    a: "Yes. Operations Managers can post customs clearances, vessel notices, and delivery notes directly on any shipment, preserving a complete chronological timeline for importers and clearing teams.",
  },
];

const JOURNEY_PREVIEWS = [
  {
    id: "CONTAINER-A (Preview)",
    carrier: "Ocean Carrier — Online Portal",
    routeCode: "GALBV → ITGOA",
    origin: "Libreville, GA",
    destination: "Genova, IT",
    eta: "On Schedule",
    delayLabel: "On Time",
    delayTone: "ok",
    status: "InTransit",
    customer: "Sample Industrial Consignee",
    cargo: "Containerized Export Cargo",
    milestones: [
      { port: "Container Yard", event: "Empty picked up", tag: "M", time: "Day 1", done: true },
      { port: "Libreville GALBV", event: "Gate in & Loaded", tag: "A", time: "Day 3", done: true },
      { port: "Lome TGLFW", event: "Transshipment departed", tag: "A", time: "Day 5", done: true },
      { port: "Genova ITGOA", event: "Expected Arrival (POD)", tag: "E", time: "ETA", done: false },
    ],
  },
  {
    id: "CONTAINER-B (Preview)",
    carrier: "Ocean Carrier — Online Portal",
    routeCode: "CNSHA → INNSA",
    origin: "Shanghai, CN",
    destination: "Nhava Sheva, IN",
    eta: "Clearance Pending",
    delayLabel: "Aging Watch",
    delayTone: "warn",
    status: "Arrived",
    customer: "Sample Manufacturing Importer",
    cargo: "Precision Equipment Shipment",
    milestones: [
      { port: "Shanghai CNSHA", event: "Booking confirmed", tag: "M", time: "Day 1", done: true },
      { port: "Shanghai CNSHA", event: "Vessel departed POL", tag: "A", time: "Day 4", done: true },
      { port: "Nhava Sheva INNSA", event: "Discharged at JNPT", tag: "A", time: "Day 14", done: true },
      { port: "Destination Desk", event: "Customs clearance active", tag: "M", time: "Active", done: true },
    ],
  },
];

export function LandingContent() {
  const router = useRouter();
  const { currentUser, stats, publicOverview } = useCHAStore();

  const [selectedJourneyId, setSelectedJourneyId] = useState(JOURNEY_PREVIEWS[0].id);
  const [roleTab, setRoleTab] = useState("OperationManager");
  const [monthlyVolume, setMonthlyVolume] = useState(180);
  const [openFaq, setOpenFaq] = useState(0);

  const selectedJourney =
    JOURNEY_PREVIEWS.find((j) => j.id === selectedJourneyId) || JOURNEY_PREVIEWS[0];

  const liveMetrics = {
    activeShipments: currentUser ? stats.activeCount : publicOverview?.activeContainers ?? 0,
    activeCarriers: currentUser ? stats.activeCompanies : publicOverview?.activeCarriers ?? 0,
    scheduleHealthPct: currentUser ? stats.scheduleHealthPct : publicOverview?.scheduleHealthPct ?? 0,
    totalMilestones: publicOverview?.totalMilestones ?? 0,
    carrierNames: publicOverview?.carrierNames || [],
  };

  const estimatedHoursSaved = Math.round(monthlyVolume * 0.65);
  const estimatedDemurrageSaved = (monthlyVolume * 145).toLocaleString();

  const handleTour = (role) => {
    if (currentUser && currentUser.role === role) {
      router.push(role === "Admin" ? "/admin" : "/operations");
      return;
    }
    router.push("/login");
  };

  return (
    <div className="flex-1 bg-slate-50 overflow-x-clip">
      {/* SECTION 1: EDITORIAL HERO + LIVE TELEMETRY */}
      <section className="relative overflow-hidden bg-[#0B1D36] bg-navy-grid text-white pt-10 pb-20 sm:pt-14 sm:pb-24 lg:pt-20 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-5 sm:space-y-6 min-w-0"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-sky-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>The Operating System for Custom House Agencies</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-[54px] font-extrabold tracking-tight leading-[1.09]">
              Stop Chasing Carrier Portals.{" "}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-blue-400 bg-clip-text text-transparent">
                Clear Containers Faster.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Unite vessel arrivals, port clearance milestones, and automated carrier updates in one
              calm workspace—helping customs teams catch delays early and keep consignees informed.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-sky-500/25 transition"
              >
                <span>Create Free Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-900/60 hover:bg-slate-800 px-5 py-3.5 text-sm font-semibold text-slate-100 transition"
              >
                <span>Sign In</span>
              </Link>
              <button
                type="button"
                onClick={() => handleTour("OperationManager")}
                className="text-xs font-bold text-sky-300 hover:text-sky-200 px-2 py-2 underline underline-offset-4 transition"
              >
                Explore Workspaces →
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Live Port-to-Door Milestones
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Delay Aging Protection
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Automated Carrier Sync
              </span>
            </div>
          </motion.div>

          {/* Right Live Telemetry Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6 min-w-0"
          >
            <div className="rounded-2xl border border-slate-700/80 bg-[#0F2442]/95 backdrop-blur-md p-4 sm:p-6 shadow-2xl overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                    Active Ocean Corridor Preview
                  </p>
                  <h2 className="text-base font-bold text-white mt-0.5">
                    Libreville → Genova (GALBV → ITGOA)
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  On Schedule
                </span>
              </div>

              <div className="my-4">
                <AnimeRouteVisualizer />
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5 sm:gap-3 pt-2 border-t border-slate-700/70 text-xs">
                <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
                  <p className="text-slate-400 text-[11px]">Shipping Line</p>
                  <p className="font-bold text-white mt-0.5 truncate">MSC Line</p>
                </div>
                <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
                  <p className="text-slate-400 text-[11px]">Port Clearance</p>
                  <p className="font-bold text-sky-300 mt-0.5">Pre-Filed BOE</p>
                </div>
                <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3">
                  <p className="text-slate-400 text-[11px]">Next Milestone</p>
                  <p className="font-bold text-emerald-300 mt-0.5">Discharge ITGOA</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 2: CREDIBILITY & OPERATIONAL METRICS STRIP */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 sm:-mt-12 relative z-20">
        <div className="grid grid-cols-1 min-[400px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: "Active Shipments", val: liveMetrics.activeShipments, suffix: "", sub: "Live containers excluding archive", icon: Package, color: "text-sky-600 bg-sky-50" },
            { label: "Active Carriers", val: liveMetrics.activeCarriers, suffix: "", sub: "Configured shipping companies", icon: Ship, color: "text-blue-600 bg-blue-50" },
            { label: "Logged Milestones", val: liveMetrics.totalMilestones, suffix: "", sub: "Tracked port & status updates", icon: Bell, color: "text-amber-600 bg-amber-50" },
            { label: "Schedule Health", val: liveMetrics.scheduleHealthPct, suffix: "%", sub: "On-time & delivered active share", icon: TrendingUp, color: "text-emerald-600 bg-emerald-50" },
          ].map((m, idx) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={m.label}
                initial={{ opacity: 0.92, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ delay: idx * 0.06 }}
                whileHover={{ y: -3 }}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-900/5 transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{m.label}</span>
                  <div className={`p-2 rounded-xl ${m.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 text-3xl font-extrabold text-slate-900 tracking-tight">
                  <AnimatedCounter value={m.val} suffix={m.suffix} />
                </div>
                <p className="text-xs text-slate-500 mt-1">{m.sub}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: OLD WAY VS CLEARPORT COMPARISON */}
      <section id="workflow" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-widest text-sky-600">
            Built For Modern Clearing Teams
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-2">
            Leave Spreadsheets and 10 Carrier Tabs Behind
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3">
            Stop manually refreshing shipping line websites every morning. ClearPort keeps every
            shipment, customer note, and delay warning synchronized automatically.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0.92, x: -10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: "some" }}
            className="rounded-3xl border border-slate-200 bg-white p-7 space-y-4"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-bold text-rose-700">
              <XCircle className="w-3.5 h-3.5" />
              Legacy Manual Tracking
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">
              Fragmented Portals &amp; Costly Surprises
            </h3>
            <ul className="space-y-3 text-sm text-slate-600">
              {[
                "Operators copy-pasting container numbers across 6+ shipping carrier portals daily",
                "Missed vessel transshipment delays discovered only after free-days expire",
                "Scattered WhatsApp & email updates with zero chronological clearance trail",
                "Manual follow-ups with importers asking where their cargo currently sits",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0.92, x: 10 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: "some" }}
            className="rounded-3xl border border-sky-200 bg-gradient-to-br from-white to-sky-50/70 p-7 space-y-4 shadow-md"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              With ClearPort CHA
            </div>
            <h3 className="text-xl font-extrabold text-slate-900">
              Unified Visibility &amp; Proactive Clearance
            </h3>
            <ul className="space-y-3 text-sm text-slate-700">
              {[
                "Every active container organized in one scannable grid from booking to delivery",
                "Visual port-to-port milestone journeys showing completed legs and current vessel",
                "Automated background carrier sync keeping ETAs fresh without manual checks",
                "Instant aging-by-delay alerts so customs queries clear before demurrage hits",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* SECTION 4: BENTO CAPABILITIES GRID */}
      <section id="capabilities" className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">
              Platform Capabilities
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-1">
              Every Workflow Your Clearing Desk Needs
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Ship,
                title: "Active Shipments Grid",
                desc: "Filter live containers by shipping line, port corridor, status, or delayed ETA—keeping completed archives out of daily view.",
                accent: "bg-sky-50 text-sky-600 border-sky-200",
              },
              {
                icon: MapPin,
                title: "Visual Milestone Timeline",
                desc: "Inspect every port leg, vessel transfer, customs note, and timestamp along a clean vertical shipment journey.",
                accent: "bg-blue-50 text-blue-600 border-blue-200",
              },
              {
                icon: AlertTriangle,
                title: "Demurrage & Delay Aging",
                desc: "Automatically bucket overdue shipments (1–2 days, 3–5 days, 6+ days critical) so priority files get immediate attention.",
                accent: "bg-rose-50 text-rose-600 border-rose-200",
              },
              {
                icon: RefreshCw,
                title: "Automated Carrier Sync",
                desc: "Connect carrier tracking portals once and let scheduled background checks pull vessel departures and terminal arrivals.",
                accent: "bg-indigo-50 text-indigo-600 border-indigo-200",
              },
              {
                icon: Users,
                title: "Customer Consignment Profiles",
                desc: "Keep consignee name, cargo description, delivery address, phone, and email linked directly alongside every shipment.",
                accent: "bg-emerald-50 text-emerald-600 border-emerald-200",
              },
              {
                icon: ShieldCheck,
                title: "Role-Focused Workspaces",
                desc: "Dedicated environments for Operation Managers and Agency Administrators with clear accountability on every status note.",
                accent: "bg-violet-50 text-violet-600 border-violet-200",
              },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0.92, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ delay: i * 0.05 }}
                  whileHover={{ y: -4 }}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white p-6 transition-all hover:shadow-lg hover:shadow-slate-900/5"
                >
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 ${item.accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{item.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: INTERACTIVE GRID -> SHIPMENT JOURNEY PREVIEW */}
      <section id="journey-preview" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">
              Interactive Product Tour
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-1">
              Click Any Container to Explore Its Full Journey
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">
              Select a shipment row on the left to inspect its customer profile, port milestones,
              and live ETA timeline on the right.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleTour("OperationManager")}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-white transition shrink-0"
          >
            Open Full Operations Workspace
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Shipment Selector List */}
          <div className="lg:col-span-5 space-y-3">
            {JOURNEY_PREVIEWS.map((sample) => {
              const active = sample.id === selectedJourneyId;
              return (
                <motion.button
                  key={sample.id}
                  type="button"
                  whileHover={{ scale: 1.01 }}
                  onClick={() => setSelectedJourneyId(sample.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition ${
                    active
                      ? "border-sky-500 bg-white shadow-lg shadow-sky-900/5 ring-2 ring-sky-500/15"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-extrabold text-sky-700">
                      {sample.id}
                    </span>
                    <StatusBadge status={sample.status} size="sm" />
                  </div>
                  <p className="text-xs font-bold text-slate-900 mt-2">{sample.customer}</p>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                    <span>{sample.routeCode}</span>
                    <span
                      className={`font-semibold ${
                        sample.delayTone === "warn" ? "text-rose-600" : "text-emerald-600"
                      }`}
                    >
                      {sample.delayLabel}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Right Mini BuyCo-Style Journey Timeline */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5">
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedJourney.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600 border border-sky-100">
                      <Ship className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-mono text-base font-extrabold text-slate-900">
                        {selectedJourney.id}
                      </h3>
                      <p className="text-xs text-slate-500">{selectedJourney.carrier}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-700">
                      ETA: {selectedJourney.eta}
                    </p>
                    <span
                      className={`inline-block mt-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        selectedJourney.delayTone === "warn"
                          ? "bg-rose-50 text-rose-600"
                          : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {selectedJourney.delayLabel}
                    </span>
                  </div>
                </div>

                {/* Vertical Milestone Tree */}
                <div className="mt-5 space-y-3.5 sm:space-y-4">
                  {selectedJourney.milestones.map((m, idx) => (
                    <div key={idx} className="flex sm:grid sm:grid-cols-12 items-start sm:items-center gap-2.5 sm:gap-2 text-xs">
                      <span
                        className={`sm:hidden w-2.5 h-2.5 rounded-full shrink-0 mt-1 ${
                          m.done
                            ? "bg-sky-600 ring-4 ring-sky-100"
                            : "border-2 border-slate-300 bg-white"
                        }`}
                      />
                      <div className="hidden sm:block sm:col-span-4 font-semibold text-slate-700 truncate">
                        {m.port}
                      </div>
                      <div className="hidden sm:flex sm:col-span-1 justify-center">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            m.done
                              ? "bg-sky-600 ring-4 ring-sky-100"
                              : "border-2 border-slate-300 bg-white"
                          }`}
                        />
                      </div>
                      <div className="flex-1 min-w-0 sm:col-span-4 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
                        <span className="sm:hidden font-semibold text-slate-800">{m.port}</span>
                        <span className="text-slate-600 sm:truncate">{m.event}</span>
                        <span className="hidden sm:block flex-1 border-b border-dotted border-slate-300" />
                      </div>
                      <div className="sm:col-span-3 text-right font-mono text-[11px] text-slate-500 flex items-center justify-end gap-1.5 shrink-0">
                        <span className="w-4 h-4 rounded bg-slate-100 text-slate-700 font-bold text-[10px] inline-flex items-center justify-center">
                          {m.tag}
                        </span>
                        <span className="whitespace-nowrap">{m.time}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Customer Strip */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">{selectedJourney.customer}</span>
                  <span>{selectedJourney.cargo}</span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* SECTION 6: ROLE-BASED WORKSPACE SWITCHER */}
      <section id="teams" className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-widest text-sky-600">
              Built For Every Role
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 mt-1">
              Tailored Workspaces for Operations &amp; Administration
            </h2>
          </div>

          <div className="mt-8 flex justify-center">
            <div className="inline-flex flex-wrap justify-center rounded-2xl border border-slate-200 bg-slate-100 p-1 gap-1 max-w-full">
              {[
                { id: "OperationManager", label: "Operation Manager", icon: Briefcase },
                { id: "Admin", label: "Agency Administrator", icon: ShieldCheck },
              ].map((t) => {
                const Icon = t.icon;
                const active = roleTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRoleTab(t.id)}
                    className={`relative inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold transition ${
                      active ? "text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="teamRolePill"
                        className="absolute inset-0 rounded-xl bg-[#0B1D36]"
                        transition={{ type: "spring", stiffness: 360, damping: 32 }}
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10" />
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={roleTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="mt-8 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-10 grid md:grid-cols-2 gap-8 items-center"
            >
              {roleTab === "OperationManager" ? (
                <>
                  <div className="space-y-4">
                    <h3 className="text-2xl font-extrabold text-slate-900">
                      Clear Containers On Time, Every Time
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Monitor port arrivals, update customs milestones with clear comments, and act
                      immediately on overdue shipments before port storage charges accrue.
                    </p>
                    <ul className="space-y-2.5 text-sm text-slate-700">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-sky-600" />
                        Interactive status &amp; delay aging analytics
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-sky-600" />
                        Full shipment journey timeline with consignee contacts
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-sky-600" />
                        One-click status logging across the 5 clearance stages
                      </li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => handleTour("OperationManager")}
                      className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 px-5 py-2.5 text-xs font-bold text-white transition"
                    >
                      Tour Operations Dashboard
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 border-b border-slate-100 pb-3">
                      <span>Consignment Profile Fields</span>
                      <StatusBadge status="Arrived" size="sm" />
                    </div>
                    <div className="space-y-2 text-xs text-slate-600">
                      <p className="font-bold text-slate-900">Sign in to view live consignee records</p>
                      <p className="flex items-center gap-2">
                        <Package className="w-3.5 h-3.5 text-slate-400" /> Cargo / Item Name &amp; Route Corridor
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" /> Consignee Contact Number
                      </p>
                      <p className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400" /> Clearance Email &amp; Delivery Address
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-4">
                    <h3 className="text-2xl font-extrabold text-slate-900">
                      Manage Your Team &amp; Connected Shipping Lines
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Onboard clearing managers, control account access, configure carrier tracking
                      portals, and monitor automated schedule synchronization across your agency.
                    </p>
                    <ul className="space-y-2.5 text-sm text-slate-700">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-violet-600" />
                        Provision Admin &amp; Operation Manager team accounts
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-violet-600" />
                        Enable online tracking portals per shipping company
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-violet-600" />
                        Monitor automated carrier sync throughput &amp; latency
                      </li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => handleTour("Admin")}
                      className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-700 px-5 py-2.5 text-xs font-bold text-white transition"
                    >
                      Tour Admin Console
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-2.5">
                    <p className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2.5">
                      Active Shipping Lines
                    </p>
                    {liveMetrics.carrierNames.length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">Loading connected carriers...</p>
                    ) : (
                      liveMetrics.carrierNames.slice(0, 5).map((carrier) => (
                        <div
                          key={carrier}
                          className="flex items-center justify-between gap-2 text-xs py-1.5"
                        >
                          <span className="font-semibold text-slate-800 flex items-center gap-2 truncate">
                            <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span className="truncate">{carrier}</span>
                          </span>
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full shrink-0">
                            Active
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* SECTION 7: INTERACTIVE ROI & SAVINGS ESTIMATOR */}
      <section id="roi" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#0B1D36] text-white p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-2xl">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 border border-sky-400/30 px-3 py-1 text-xs font-bold text-sky-300">
              <Clock className="w-3.5 h-3.5" />
              Operational ROI Calculator
            </span>
            <h2 className="text-3xl font-extrabold leading-tight">
              Estimate Your Monthly Clearance Savings
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Slide to match your agency&apos;s monthly container volume and see how automated portal
              sync and early delay alerts protect your margins.
            </p>
            <div className="pt-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-slate-300">Monthly Container Volume</span>
                <span className="font-mono text-sky-300 text-sm font-bold whitespace-nowrap shrink-0">
                  {monthlyVolume} Containers / mo
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={1000}
                step={10}
                value={monthlyVolume}
                onChange={(e) => setMonthlyVolume(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
                aria-label="Monthly container volume"
              />
            </div>
          </div>

          <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-6">
              <p className="text-xs font-semibold text-slate-400">Operator Hours Saved / Month</p>
              <p className="text-4xl font-extrabold text-sky-300 mt-2">
                {estimatedHoursSaved} hrs
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Eliminates manual portal lookups and status spreadsheets
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-6">
              <p className="text-xs font-semibold text-slate-400">Demurrage Exposure Avoided</p>
              <p className="text-4xl font-extrabold text-emerald-300 mt-2">
                ${estimatedDemurrageSaved}
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Through proactive arrival aging alerts &amp; pre-clearance
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8: FAQ ACCORDION, FINAL CONVERSION & FOOTER */}
      <section id="faq" className="pb-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="text-xs font-bold uppercase tracking-widest text-sky-600">
            Questions &amp; Answers
          </span>
          <h2 className="text-3xl font-extrabold text-slate-900 mt-1">
            Everything Your Clearing Team Needs to Know
          </h2>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, i) => {
            const isOpen = openFaq === i;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : i)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-900 hover:bg-slate-50 transition"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      isOpen ? "rotate-180 text-sky-600" : ""
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Final Conversion Block */}
        <div className="mt-12 rounded-3xl bg-gradient-to-r from-sky-600 to-blue-700 p-8 sm:p-10 text-center text-white shadow-xl">
          <h3 className="text-2xl sm:text-3xl font-extrabold">
            Start Tracking Every Container With Zero Blind Spots
          </h3>
          <p className="text-sm text-sky-100 mt-2 max-w-xl mx-auto">
            Create your Operation Manager workspace in seconds, or sign in to access your assigned
            portal. Administrators can add or promote Admin accounts from Manage Users.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/register"
              className="rounded-xl bg-white text-sky-700 hover:bg-sky-50 px-6 py-3 text-sm font-bold transition shadow-sm"
            >
              Create Account
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-white/40 hover:bg-white/10 px-6 py-3 text-sm font-bold text-white transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0B1D36] text-slate-300 border-t border-slate-800 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-white font-bold">
            <Anchor className="w-4 h-4 text-sky-400" />
            <span>ClearPort CHA — Customs &amp; Container Visibility</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/login" className="hover:text-white transition">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-white transition">
              Create Account
            </Link>
            <button
              type="button"
              onClick={() => handleTour("OperationManager")}
              className="hover:text-white transition"
            >
              Operations Workspace
            </button>
            <button
              type="button"
              onClick={() => handleTour("Admin")}
              className="hover:text-white transition"
            >
              Admin Console
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            © 2026 ClearPort Logistics Software
          </p>
        </div>
      </footer>
    </div>
  );
}
