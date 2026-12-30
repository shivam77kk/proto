"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  BadgeCheck,
  Mail,
  Lock,
  Phone,
  Building,
  Briefcase,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { useCHAStore } from "@/context/CHAStoreContext";

function computeStrength(password) {
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

export default function RegisterPage() {
  const router = useRouter();
  const { register, currentUser } = useCHAStore();

  const [step, setStep] = useState(1);
  const [verifying, setVerifying] = useState(false);
  const [pendingRole, setPendingRole] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const isRedirecting = Boolean(pendingRole && currentUser && currentUser.role === pendingRole);
  const asyncStatus = verifying
    ? "Creating employee profile..."
    : isRedirecting
    ? "Configuring your Operation Manager workspace..."
    : "";

  const [form, setForm] = useState({
    name: "",
    employeeId: "",
    email: "",
    department: "Customs & Container Ops",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const strength = useMemo(() => computeStrength(form.password), [form.password]);

  const goStep2 = (e) => {
    e.preventDefault();
    setError("");
    const cleanEmail = form.email.trim().toLowerCase();
    const cleanEmpId = form.employeeId.trim().toUpperCase();

    if (!form.name.trim() || !cleanEmail || !cleanEmpId) {
      setError("Please complete your Full Name, Work Email, and Employee ID.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid work email address.");
      return;
    }
    if (!/^[A-Za-z0-9_-]{2,30}$/.test(cleanEmpId)) {
      setError("Employee ID may only contain letters, numbers, hyphens, and underscores.");
      return;
    }
    setStep(2);
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setVerifying(true);
    const res = await register(
      {
        ...form,
        employeeId: form.employeeId.trim().toUpperCase(),
      },
      { remember: true }
    );
    setVerifying(false);

    if (!res.ok) {
      setPendingRole("");
      setError(res.error);
      if (res.code === "DUPLICATE_USER") {
        setStep(1);
      }
      return;
    }

    setForm((prev) => ({ ...prev, password: "", confirmPassword: "" }));
    setPendingRole(res.user.role);
    setStep(1);
    router.push(res.user.role === "Admin" ? "/admin" : "/operations");
  };

  return (
    <AuthSplitLayout mode="register">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Create your account
          </h1>
          {!asyncStatus && (
            <span className="text-xs font-mono font-semibold text-slate-400">
              Step {step} of 2
            </span>
          )}
        </div>
        <p className="text-sm text-slate-500 mt-1">
          Register as an Operation Manager to track shipments, ETAs, and clearance notes.
        </p>

        {currentUser && !asyncStatus && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-2 text-emerald-800 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">
                Signed in as <strong>{currentUser.name}</strong>
              </span>
            </span>
            <Link
              href={currentUser.role === "Admin" ? "/admin" : "/operations"}
              className="font-bold text-emerald-700 hover:underline shrink-0"
            >
              Open Dashboard →
            </Link>
          </div>
        )}

        {!asyncStatus && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="h-1.5 rounded-full bg-sky-600" />
            <div
              className={`h-1.5 rounded-full transition-colors ${
                step === 2 ? "bg-sky-600" : "bg-slate-200"
              }`}
            />
          </div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {asyncStatus ? (
            <motion.div
              key="provisioning"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8 text-center space-y-3"
            >
              <Loader2 className="w-7 h-7 text-sky-600 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-900">{asyncStatus}</p>
              <p className="text-xs text-slate-500">
                Directing you to your Operations workspace automatically
              </p>
            </motion.div>
          ) : step === 1 ? (
            <motion.form
              key="step1"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              onSubmit={goStep2}
              noValidate
              className="mt-5 space-y-4"
            >
              {/* Fixed Role Banner — Admin accounts are strictly Admin-provisioned */}
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white border border-sky-200 text-sky-600 shrink-0">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900">
                    Operation Manager Account
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Manage active shipments, status milestones, and consignee updates.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="register-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Work Email <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="name@company.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="register-employee-id"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Employee ID <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <BadgeCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="register-employee-id"
                      name="employeeId"
                      type="text"
                      value={form.employeeId}
                      onChange={(e) =>
                        setForm({ ...form, employeeId: e.target.value.toUpperCase() })
                      }
                      placeholder="e.g. OM-110"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0B1D36] hover:bg-slate-800 text-white text-sm font-bold transition flex items-center justify-center gap-2"
              >
                <span>Continue to Security Setup</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-slate-600">
                <ShieldCheck className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  Need Administrator access? An existing Admin can create an Admin account or
                  promote your profile in Manage Users.
                </p>
              </div>
            </motion.form>
          ) : (
            <motion.form
              key="step2"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleFinalSubmit}
              noValidate
              className="mt-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="register-department"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Department / Port Desk
                  </label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="register-department"
                      name="department"
                      type="text"
                      value={form.department}
                      onChange={(e) =>
                        setForm({ ...form, department: e.target.value })
                      }
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="register-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Contact Phone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="register-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98200 12345"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Create Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="At least 6 characters"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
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
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-1 rounded-full transition-colors ${
                        strength >= level
                          ? strength >= 3
                            ? "bg-emerald-500"
                            : "bg-amber-400"
                          : "bg-slate-200"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-confirm-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-confirm-password"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) =>
                      setForm({ ...form, confirmPassword: e.target.value })
                    }
                    placeholder="Re-enter password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-500/15"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(1);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 py-2.5 px-4 rounded-xl bg-[#0B1D36] hover:bg-slate-800 text-white text-sm font-bold transition flex items-center justify-center gap-2"
                >
                  <span>Complete Registration</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        <p className="mt-5 text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-sky-700 hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
