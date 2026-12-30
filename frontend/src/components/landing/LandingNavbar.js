"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Anchor,
  ChevronDown,
  ShieldCheck,
  Briefcase,
  Menu,
  X,
  ArrowRight,
  LogIn,
  UserPlus,
} from "lucide-react";
import { useCHAStore } from "@/context/CHAStoreContext";

const NAV_LINKS = [
  { href: "#workflow", label: "Why ClearPort" },
  { href: "#capabilities", label: "Capabilities" },
  { href: "#journey-preview", label: "Live Journey" },
  { href: "#teams", label: "For Teams" },
  { href: "#roi", label: "ROI Calculator" },
  { href: "#faq", label: "FAQ" },
];

export function LandingNavbar() {
  const router = useRouter();
  const { currentUser } = useCHAStore();
  const [scrolled, setScrolled] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const portalRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    const onOutside = (e) => {
      if (portalRef.current && !portalRef.current.contains(e.target)) {
        setPortalOpen(false);
      }
    };
    window.addEventListener("scroll", onScroll);
    document.addEventListener("mousedown", onOutside);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mousedown", onOutside);
    };
  }, []);

  const launchPortal = (role) => {
    setPortalOpen(false);
    setMobileOpen(false);
    if (currentUser && currentUser.role === role) {
      router.push(role === "Admin" ? "/admin" : "/operations");
      return;
    }
    router.push("/login");
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs"
          : "bg-white/85 backdrop-blur-md border-b border-slate-200/70"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-[#0B1D36] flex items-center justify-center shadow-sm group-hover:scale-105 transition">
            <Anchor className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              ClearPort <span className="text-sky-600">CHA</span>
            </span>
            <span className="hidden sm:block text-[10px] font-medium uppercase tracking-widest text-slate-400">
              Customs &amp; Freight Visibility
            </span>
          </div>
        </Link>

        {/* Center Anchors */}
        <nav className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {/* Workspace Switcher Dropdown */}
          <div ref={portalRef} className="relative">
            <button
              type="button"
              onClick={() => setPortalOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition"
            >
              <span>Workspaces</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  portalOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            <AnimatePresence>
              {portalOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white shadow-2xl p-2 space-y-1 z-50"
                >
                  <button
                    type="button"
                    onClick={() => launchPortal("OperationManager")}
                    className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-sky-50/70 text-left transition"
                  >
                    <div className="p-2 rounded-lg bg-sky-100 text-sky-700">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">Operations Manager</p>
                      <p className="text-[11px] text-slate-500">
                        Track active shipments, milestone journeys &amp; delays
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchPortal("Admin")}
                    className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-violet-50/70 text-left transition"
                  >
                    <div className="p-2 rounded-lg bg-violet-100 text-violet-700">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">Agency Administrator</p>
                      <p className="text-[11px] text-slate-500">
                        Manage team roles, shipping lines &amp; auto-sync
                      </p>
                    </div>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {currentUser ? (
            <Link
              href={currentUser.role === "Admin" ? "/admin" : "/operations"}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition"
              >
                <LogIn className="w-3.5 h-3.5 text-slate-500" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1D36] hover:bg-slate-800 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
              >
                <UserPlus className="w-3.5 h-3.5 text-sky-400" />
                <span>Create Account</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="md:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden overflow-y-auto max-h-[calc(100dvh-4rem)] border-t border-slate-200 bg-white"
          >
            <div className="p-4 space-y-2">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {link.label}
                </a>
              ))}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center px-3 py-2.5 rounded-xl bg-[#0B1D36] text-xs font-bold text-white"
                >
                  Create Account
                </Link>
                <button
                  type="button"
                  onClick={() => launchPortal("OperationManager")}
                  className="px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-700"
                >
                  Tour Operations
                </button>
                <button
                  type="button"
                  onClick={() => launchPortal("Admin")}
                  className="px-3 py-2 rounded-xl bg-violet-50 border border-violet-200 text-xs font-semibold text-violet-700"
                >
                  Tour Admin
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
