"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { useCHAStore } from "@/context/CHAStoreContext";

export default function LoginPage() {
  const router = useRouter();
  const { login, currentUser } = useCHAStore();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [pendingRole, setPendingRole] = useState("");

  // Derive redirecting UI from active session so Next.js 16 <Activity> cache
  // never leaves /login stuck on a stale spinner after signing out.
  const isRedirecting = Boolean(pendingRole && currentUser && currentUser.role === pendingRole);
  const activeStage = verifying
    ? "Verifying employee credentials..."
    : isRedirecting
    ? `Preparing ${
        currentUser.role === "Admin" ? "Administrator" : "Operation Manager"
      } workspace...`
    : "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!identifier.trim() || !password) {
      setError("Please enter your work email or Employee ID and password.");
      return;
    }

    setVerifying(true);
    const res = await login(identifier, password, { remember });
    setVerifying(false);

    if (!res.ok) {
      setPendingRole("");
      setError(res.error);
      return;
    }

    setPassword("");
    setPendingRole(res.user.role);
    router.push(res.user.role === "Admin" ? "/admin" : "/operations");
  };

  return (
    <AuthSplitLayout mode="login">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Welcome back
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Sign in to access your customs clearing &amp; container workspace.
        </p>

        {currentUser && !activeStage && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              Signed in as <strong>{currentUser.name}</strong>
            </span>
            <Link
              href={currentUser.role === "Admin" ? "/admin" : "/operations"}
              className="font-bold text-emerald-700 hover:underline shrink-0"
            >
              Open Dashboard →
            </Link>
          </div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {activeStage ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center space-y-3"
            >
              <Loader2 className="w-7 h-7 text-sky-600 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-900">{activeStage}</p>
              <p className="text-xs text-slate-500">Redirecting automatically</p>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onSubmit={handleSubmit}
              noValidate
              className="mt-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Work Email or Employee ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@company.com or OM-104"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15 transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Password
                  </label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                  <input
                    id="login-remember"
                    name="remember"
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                  />
                  <span>Keep session active (7 days)</span>
                </label>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-[#0B1D36] hover:bg-slate-800 text-white text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 flex items-start gap-2.5 text-[11px] text-slate-600">
          <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Sessions are protected with encrypted, server-verified credentials so your workspace
            stays secure on every request.
          </p>
        </div>

        <p className="mt-6 text-xs text-slate-500">
          New to ClearPort?{" "}
          <Link href="/register" className="font-bold text-sky-700 hover:underline">
            Create an employee account
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
