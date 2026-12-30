"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Anchor,
  LayoutDashboard,
  Users,
  Building2,
  RefreshCw,
  Package,
  PlusCircle,
  History,
  Bell,
  Search,
  LogOut,
  ChevronDown,
  Menu,
  X,
  ShieldAlert,
  ChevronRight,
  Ship,
  ExternalLink,
} from "lucide-react";
import { useCHAStore } from "@/context/CHAStoreContext";
import { RoleBadge, DelayBadge } from "@/components/ui/StatusBadge";
import { formatDateTime, cn } from "@/lib/formatters";
import { formatStatusLabel } from "@/constants/domainConstants";

const ADMIN_NAV = [
  { href: "/admin", label: "Admin Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Manage Users", icon: Users },
  { href: "/admin/shipping-companies", label: "Shipping Companies", icon: Building2 },
  { href: "/admin/containers", label: "Containers", icon: Package },
  { href: "/admin/automation", label: "Carrier Auto-Sync", icon: RefreshCw },
];

const OM_NAV = [
  { href: "/operations", label: "Operations Dashboard", icon: LayoutDashboard },
  { href: "/operations/containers", label: "All Active Containers", icon: Package },
  { href: "/operations/containers/new", label: "Add Container", icon: PlusCircle },
  { href: "/operations/tracking", label: "Tracking History", icon: History },
];

export function DashboardShell({ requiredRole, pageTitle, pageSubtitle, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    currentUser,
    isHydrated,
    automationEnabled,
    store,
    stats,
    logout,
  } = useCHAStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const headerSearchId = useId();
  const mobileSearchId = useId();

  useEffect(() => {
    const closeAll = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (mobileSearchRef.current && !mobileSearchRef.current.contains(e.target)) {
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", closeAll);
    return () => document.removeEventListener("mousedown", closeAll);
  }, []);

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 animate-pulse flex items-center justify-center text-white">
            <Anchor className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-500">Loading ClearPort Workspace...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated guard
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 bg-maritime-grid flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-xl text-center"
        >
          <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center mx-auto mb-4">
            <Anchor className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Sign In Required</h2>
          <p className="text-sm text-slate-500 mt-2">
            Please sign in with your{" "}
            <span className="font-semibold text-slate-700">
              {requiredRole === "Admin" ? "Administrator" : "Operation Manager"}
            </span>{" "}
            credentials to access this workspace.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/login"
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
            >
              Go to Sign In
            </Link>
            {requiredRole !== "Admin" && (
              <Link
                href="/register"
                className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition"
              >
                Create Account
              </Link>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  // Role Mismatch Guard
  if (requiredRole && currentUser.role !== requiredRole) {
    const homeTarget = currentUser.role === "Admin" ? "/admin" : "/operations";
    return (
      <div className="min-h-screen bg-slate-50 bg-maritime-grid flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg w-full bg-white border border-amber-200 rounded-2xl p-8 shadow-xl"
        >
          <div className="flex items-center gap-3 text-amber-600 mb-3">
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Workspace Access Restricted</h2>
              <p className="text-xs text-slate-500">
                This portal is dedicated to{" "}
                <span className="font-semibold">
                  {requiredRole === "Admin" ? "Administrators" : "Operation Managers"}
                </span>
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed mt-2">
            You are currently signed in as <span className="font-semibold">{currentUser.name}</span>{" "}
            (<span className="font-mono text-xs">{currentUser.employeeId}</span>) with{" "}
            <RoleBadge role={currentUser.role} className="mx-1" /> access.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={homeTarget}
              className="flex-1 text-center py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition"
            >
              Return to My Dashboard
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold transition"
            >
              Sign Out &amp; Switch Account
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const navItems = currentUser.role === "Admin" ? ADMIN_NAV : OM_NAV;

  const searchResults = searchTerm.trim()
    ? store.containers
      .filter((c) => {
        const q = searchTerm.toLowerCase();
        return (
          c.containerId.toLowerCase().includes(q) ||
          c.customerName.toLowerCase().includes(q) ||
          c.sourcePort.toLowerCase().includes(q) ||
          c.destinationPort.toLowerCase().includes(q)
        );
      })
      .slice(0, 6)
    : [];

  const recentSystemEvents = store.trackingHistory.slice(0, 5);

  const handleSignOut = async () => {
    await logout();
    router.push("/login");
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B1D36] text-slate-100 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-slate-800/80 shrink-0">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/20 shrink-0">
            <Anchor className="w-5 h-5 text-white" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white truncate">ClearPort CHA</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-sky-300 truncate">
                {currentUser.role === "Admin" ? "Admin Console" : "Operations Hub"}
              </p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setSidebarCollapsed((s) => !s)}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronRight
            className={cn(
              "w-4 h-4 transition-transform duration-200",
              !sidebarCollapsed && "rotate-180"
            )}
          />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto dark-scrollbar px-3 py-4 space-y-1">
        {!sidebarCollapsed && (
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            {currentUser.role === "Admin" ? "Organization & Carriers" : "Shipment Operations"}
          </p>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/admin" || item.href === "/operations"
              ? pathname === item.href
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "text-white"
                  : "text-slate-300 hover:text-white hover:bg-slate-800/60"
              )}
              title={sidebarCollapsed ? item.label : undefined}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebarActivePill"
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-600/90 to-blue-600/90 shadow-md shadow-sky-900/30"
                  transition={{ type: "spring", stiffness: 360, damping: 32 }}
                />
              )}
              <Icon className="w-4 h-4 relative z-10 shrink-0" />
              {!sidebarCollapsed && <span className="relative z-10 truncate">{item.label}</span>}
            </Link>
          );
        })}

        {/* Quick Shipment Jump for Operation Manager */}
        {currentUser.role === "OperationManager" && !sidebarCollapsed && (
          <div className="pt-5">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Active Shipments
            </p>
            <div className="space-y-1">
              {store.containers
                .filter((c) => c.status !== "Archived")
                .slice(0, 4)
                .map((c) => {
                  const isCurrent = pathname === `/operations/containers/${c.containerId}`;
                  return (
                    <Link
                      key={c.containerId}
                      href={`/operations/containers/${c.containerId}`}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition",
                        isCurrent
                          ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
                      )}
                    >
                      <span className="flex items-center gap-2 font-mono truncate">
                        <Ship className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        {c.containerId}
                      </span>
                      <span className="text-[10px] text-slate-400 truncate max-w-[82px]">
                        {formatStatusLabel(c.status)}
                      </span>
                    </Link>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Workspace Switcher */}
      <div className="p-3 border-t border-slate-800/80 space-y-2 shrink-0">
        {!sidebarCollapsed && (
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
            <div className="flex items-center justify-between">
              <span
                className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                  automationEnabled ? "text-emerald-400" : "text-amber-300"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    automationEnabled ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                Carrier Auto-Sync
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {stats.trackableCompanies} connected
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {automationEnabled
                ? "Scheduled tracking monitor active"
                : "Offline in this environment"}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 transition"
          title="Sign out of your workspace"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          {!sidebarCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-slate-50 flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 sticky top-0 h-dvh transition-all duration-200 z-30",
          sidebarCollapsed ? "w-[74px]" : "w-64"
        )}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="relative z-10 w-[280px] max-w-[85vw] h-dvh"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute top-3.5 right-3 z-20 p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
              {renderSidebarContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 min-h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-sm sm:text-lg font-bold text-slate-900 truncate">
                  {pageTitle}
                </h1>
                <RoleBadge role={currentUser.role} className="hidden xl:inline-flex shrink-0" />
              </div>
              {pageSubtitle && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">
                  {pageSubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Mobile & Compact Laptop Quick Search Toggle */}
            <div ref={mobileSearchRef} className="xl:hidden relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen(false);
                  setMobileSearchOpen((o) => !o);
                }}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
                aria-label="Search containers"
              >
                <Search className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {mobileSearchOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="fixed left-3 right-3 top-[4.25rem] sm:absolute sm:left-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50 p-3 space-y-2"
                  >
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id={mobileSearchId}
                        name="mobileContainerSearch"
                        type="text"
                        autoFocus
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Find Container ID or Customer..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-sky-500"
                      />
                    </div>
                    {searchTerm.trim() && (
                      <div className="max-h-56 overflow-y-auto custom-scrollbar divide-y divide-slate-100 rounded-xl border border-slate-100">
                        {searchResults.length === 0 ? (
                          <div className="p-3 text-xs text-slate-400 text-center">
                            No container matching &ldquo;{searchTerm}&rdquo;
                          </div>
                        ) : (
                          searchResults.map((c) => {
                            const targetHref =
                              currentUser.role === "Admin"
                                ? `/admin/containers?containerId=${encodeURIComponent(c.containerId)}`
                                : `/operations/containers/${c.containerId}`;
                            return (
                              <Link
                                key={c.containerId}
                                href={targetHref}
                                onClick={() => {
                                  setMobileSearchOpen(false);
                                  setSearchTerm("");
                                }}
                                className="px-3 py-2.5 hover:bg-sky-50 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-mono font-bold text-sky-700">
                                    {c.containerId}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">
                                    {c.customerName}
                                  </p>
                                </div>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                                  {formatStatusLabel(c.status)}
                                </span>
                              </Link>
                            );
                          })
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Desktop Quick Container Search */}
            <div ref={searchRef} className="relative hidden xl:block w-60 2xl:w-64">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  id={headerSearchId}
                  name="containerSearch"
                  aria-label="Find Container ID or Customer"
                  value={searchTerm}
                  onFocus={() => {
                    setNotifOpen(false);
                    setProfileOpen(false);
                    setSearchOpen(true);
                  }}
                  onChange={(e) => {
                    setNotifOpen(false);
                    setProfileOpen(false);
                    setSearchTerm(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Find Container ID or Customer..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 transition"
                />
              </div>

              <AnimatePresence>
                {searchOpen && searchTerm.trim() && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-50"
                  >
                    <div className="px-3 py-2 border-b border-slate-100 text-[11px] font-semibold text-slate-500 flex justify-between">
                      <span>Container Search</span>
                      <span>{searchResults.length} found</span>
                    </div>
                    <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                      {searchResults.length === 0 ? (
                        <div className="p-4 text-xs text-slate-400 text-center">
                          No container matching &ldquo;{searchTerm}&rdquo;
                        </div>
                      ) : (
                        searchResults.map((c) => {
                          const isAdmin = currentUser.role === "Admin";
                          const targetHref = isAdmin
                            ? `/admin/containers?containerId=${encodeURIComponent(c.containerId)}`
                            : `/operations/containers/${c.containerId}`;
                          return (
                            <Link
                              key={c.containerId}
                              href={targetHref}
                              onClick={() => {
                                setSearchOpen(false);
                                setSearchTerm("");
                              }}
                              className="w-full text-left px-3 py-2.5 hover:bg-sky-50/70 transition flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-mono font-bold text-sky-700">
                                  {c.containerId}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {c.customerName}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-0.5 shrink-0">
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                                  {formatStatusLabel(c.status)}
                                </span>
                                {isAdmin && (
                                  <span className="text-[9px] font-medium text-sky-600">
                                    View Details
                                  </span>
                                )}
                              </div>
                            </Link>
                          );
                        })
                      )}
                    </div>
                    {currentUser.role === "Admin" && searchResults.length > 0 && (
                      <div className="px-3 py-2 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
                        <span className="text-[10px] text-slate-500">
                          Read-only overview of all shipments
                        </span>
                        <Link
                          href="/admin/containers?scope=ALL"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchTerm("");
                          }}
                          className="text-[10px] font-bold text-sky-600 hover:underline"
                        >
                          View All Containers
                        </Link>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notifications Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setProfileOpen(false);
                  setNotifOpen((o) => !o);
                }}
                className="relative p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {stats.delayedCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {stats.delayedCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="fixed left-3 right-3 top-[4.25rem] sm:absolute sm:left-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                      <span className="text-xs font-bold text-slate-900">
                        Shipment Alerts &amp; Updates
                      </span>
                      <span className="text-[11px] font-semibold text-rose-600">
                        {stats.delayedCount} Delayed ETA
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                      {stats.delayedList.slice(0, 3).map((item) => {
                        const targetHref =
                          currentUser.role === "Admin"
                            ? `/admin/containers?containerId=${encodeURIComponent(item.containerId)}`
                            : `/operations/containers/${item.containerId}`;
                        return (
                          <Link
                            key={item.containerId}
                            href={targetHref}
                            onClick={() => setNotifOpen(false)}
                            className="block p-3 hover:bg-slate-50 transition"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-slate-900">
                                {item.containerId}
                              </span>
                              <DelayBadge delayInfo={item.delay} hasEta={Boolean(item.eta)} />
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1 truncate">
                              {item.customerName} • {item.destinationPort}
                            </p>
                          </Link>
                        );
                      })}
                      {recentSystemEvents.map((ev) => {
                        const targetHref =
                          currentUser.role === "Admin"
                            ? `/admin/containers?containerId=${encodeURIComponent(ev.containerId)}`
                            : `/operations/containers/${ev.containerId}`;
                        return (
                          <Link
                            key={ev.trackingId}
                            href={targetHref}
                            onClick={() => setNotifOpen(false)}
                            className="block p-3 hover:bg-slate-50 transition"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-mono font-semibold text-sky-700">
                                {ev.containerId} ({formatStatusLabel(ev.newStatus)})
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {formatDateTime(ev.updatedDate)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                              {ev.comment}
                            </p>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setNotifOpen(false);
                  setProfileOpen((o) => !o);
                }}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 transition"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-600 to-blue-700 text-white text-xs font-bold flex items-center justify-center">
                  {currentUser.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-bold text-slate-800 leading-tight">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 leading-tight">
                    {currentUser.employeeId}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className="fixed left-3 right-3 top-[4.25rem] sm:absolute sm:left-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-64 bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50"
                  >
                    <div className="p-3.5 border-b border-slate-100 bg-slate-50/70">
                      <p className="text-xs font-bold text-slate-900">{currentUser.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <RoleBadge role={currentUser.role} />
                        <span className="text-[10px] font-mono text-slate-500">
                          {currentUser.employeeId}
                        </span>
                      </div>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <Link
                        href="/"
                        onClick={() => setProfileOpen(false)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Public Home Page
                      </Link>
                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileOpen(false);
                          await handleSignOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
