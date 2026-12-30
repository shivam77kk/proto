"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Anchor, Ship, CheckCircle2, ArrowLeft } from "lucide-react";

export function AuthSplitLayout({ mode = "login", children }) {
  return (
    <div className="min-h-dvh w-full overflow-x-clip grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Action Zone */}
      <div className="min-w-0 lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-5 sm:p-8 lg:px-8 lg:py-6 xl:p-10 lg:border-r border-slate-200">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0B1D36] flex items-center justify-center shrink-0">
              <Anchor className="w-5 h-5 text-sky-400" />
            </div>
            <div className="min-w-0">
              <span className="text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
                ClearPort <span className="text-sky-600">CHA</span>
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400 truncate">
                Customs Operations
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>
        </div>

        {/* Mode Switch Tabs + Active Form */}
        <div className="max-w-md w-full mx-auto my-6 lg:my-5 min-w-0">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 mb-5 border border-slate-200/70">
            <Link
              href="/login"
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                mode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Create Account
            </Link>
          </div>

          {children}
        </div>

        <p className="text-[11px] text-slate-400 max-w-md mx-auto w-full text-center lg:text-left">
          ClearPort Customs &amp; Container Management • Role-based team workspaces
        </p>
      </div>

      {/* Right Context Zone: Product UI Crop (Laptop & Desktop — never overflows!) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 min-w-0 bg-[#0B1D36] bg-navy-grid text-white p-6 lg:p-8 xl:p-12 flex-col justify-between relative overflow-hidden">
        <div className="max-w-xl mx-auto w-full my-auto space-y-6 xl:space-y-8 relative z-10 min-w-0">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
              Live Customs &amp; Freight Visibility
            </span>
            <h2 className="text-2xl xl:text-3xl font-extrabold leading-tight tracking-tight">
              One timeline from origin depot to consignee warehouse.
            </h2>
            <p className="text-xs xl:text-sm text-slate-300 leading-relaxed">
              Manage active containers, track real-time carrier milestones, and catch customs
              clearance holds days before port demurrage starts.
            </p>
          </div>

          {/* Crisp Cropped Product Window Preview — Flexible Layout with Zero Clipping */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full min-w-0 rounded-2xl border border-slate-700/80 bg-white text-slate-900 shadow-2xl overflow-hidden"
          >
            {/* OS Window Chrome */}
            <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
              </div>
              <span className="text-[11px] font-mono text-slate-500 truncate">
                Sample Journey Preview
              </span>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                On Time
              </span>
            </div>

            <div className="p-4 xl:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-sky-50 text-sky-600 shrink-0">
                    <Ship className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      MSC VIDHI • MT435R
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      Libreville GALBV → Genova ITGOA
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-[11px] text-slate-400">Expected Arrival</p>
                  <p className="text-xs font-bold text-slate-900">Scheduled</p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                {[
                  { port: "Container Yard", desc: "Empty container picked up", time: "Day 1", done: true },
                  { port: "Libreville GALBV", desc: "Gate in & Loaded on vessel", time: "Day 3", done: true },
                  { port: "Lome TGLFW", desc: "Transshipment departed", time: "Day 5", done: true },
                  { port: "Genova ITGOA", desc: "Scheduled port discharge", time: "ETA", done: false },
                ].map((step) => (
                  <div key={step.port} className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        step.done ? "bg-sky-600" : "border-2 border-slate-300"
                      }`}
                    />
                    <div className="flex-1 min-w-0 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="font-semibold text-slate-800 truncate">{step.port}</span>
                      <span className="text-[11px] text-slate-500 truncate">{step.desc}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                      {step.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Enterprise Proof Quote */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs text-slate-200 leading-relaxed">
                &ldquo;ClearPort keeps every container milestone, carrier update, and clearance
                note organized in one workspace for our entire operations desk.&rdquo;
              </p>
              <p className="text-[11px] text-slate-400 mt-1.5 font-semibold">
                ClearPort Customs &amp; Container Operations
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
