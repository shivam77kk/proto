"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, AlertCircle, Building2 } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { useCHAStore } from "@/context/CHAStoreContext";
import { CONTAINER_STATUSES, formatStatusLabel } from "@/constants/domainConstants";
import { toDatetimeLocalValue } from "@/lib/formatters";

export function ContainerForm({ mode = "create", initialContainer = null }) {
  const router = useRouter();
  const { store, addContainer, updateContainer } = useCHAStore();

  const activeCarriers = store.shippingCompanies.filter((sc) => sc.status === "Active");
  const availableCarriers =
    mode === "create"
      ? activeCarriers
      : store.shippingCompanies.filter(
          (sc) => sc.status === "Active" || sc.id === initialContainer?.shippingCompanyId
        );
  const carrierOptions = availableCarriers.map((sc) => ({
    value: sc.id,
    label: sc.status === "Inactive" ? `${sc.name} (Inactive)` : sc.name,
    subtitle: sc.onlineTrackingAvailable
      ? `Online Tracking • ${sc.status}`
      : `Manual Tracking • ${sc.status}`,
    icon: Building2,
  }));

  const statusOptions = CONTAINER_STATUSES.map((st) => ({
    value: st,
    label: formatStatusLabel(st),
  }));

  const [form, setForm] = useState({
    containerId: initialContainer?.containerId || "",
    sourcePort: initialContainer?.sourcePort || "",
    destinationPort: initialContainer?.destinationPort || "",
    eta: initialContainer?.eta ? toDatetimeLocalValue(initialContainer.eta) : "",
    shippingCompanyId:
      initialContainer?.shippingCompanyId || activeCarriers[0]?.id || "",
    customerName: initialContainer?.customerName || "",
    itemName: initialContainer?.itemName || "",
    address: initialContainer?.address || "",
    customerPhone: initialContainer?.customerPhone || "",
    customerEmail: initialContainer?.customerEmail || "",
    status: initialContainer?.status || "YetToStart",
    initialComment: "",
  });

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");

    if (
      !form.containerId.trim() ||
      !form.sourcePort.trim() ||
      !form.destinationPort.trim() ||
      !form.shippingCompanyId ||
      !form.customerName.trim() ||
      !form.status
    ) {
      setError("Please complete all required fields marked with *.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "create") {
        const res = await addContainer(form);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push(`/operations/containers/${res.container.containerId}`);
      } else {
        const res = await updateContainer(initialContainer.containerId, {
          sourcePort: form.sourcePort.trim(),
          destinationPort: form.destinationPort.trim(),
          eta: form.eta,
          shippingCompanyId: form.shippingCompanyId,
          customerName: form.customerName.trim(),
          itemName: form.itemName.trim(),
          address: form.address.trim(),
          customerPhone: form.customerPhone.trim(),
          customerEmail: form.customerEmail.trim(),
          status: form.status,
          statusComment: form.initialComment,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.push(`/operations/containers/${initialContainer.containerId}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={
            mode === "edit" && initialContainer
              ? `/operations/containers/${initialContainer.containerId}`
              : "/operations/containers"
          }
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Link>
        <span className="text-[11px] font-mono text-slate-400">
          Required fields marked *
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-8 shadow-xs space-y-6"
      >
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {mode === "create" && activeCarriers.length === 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              No active shipping companies are available. Ask an Administrator to activate a
              carrier before registering a new container.
            </span>
          </div>
        )}

        {/* Section 1: Core Container & Route */}
        <div>
          <h2 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2 mb-4">
            1. Container Identity &amp; Route Schedule
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cf-container-id" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Container ID <span className="text-rose-500">*</span>
              </label>
              <input
                id="cf-container-id"
                name="containerId"
                type="text"
                disabled={mode === "edit"}
                value={form.containerId}
                onChange={(e) =>
                  setForm({ ...form, containerId: e.target.value.toUpperCase() })
                }
                placeholder="e.g. MSCU4829104"
                className={`w-full px-3.5 py-2.5 rounded-xl border font-mono text-sm focus:outline-none ${
                  mode === "edit"
                    ? "bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed"
                    : "border-slate-200 text-slate-900 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                }`}
              />
            </div>

            <CustomDropdown
              label="Shipping Company"
              required
              value={form.shippingCompanyId}
              onChange={(shippingCompanyId) =>
                setForm({ ...form, shippingCompanyId })
              }
              options={carrierOptions}
            />

            <div>
              <label htmlFor="cf-source-port" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Source Port <span className="text-rose-500">*</span>
              </label>
              <input
                id="cf-source-port"
                name="sourcePort"
                type="text"
                value={form.sourcePort}
                onChange={(e) => setForm({ ...form, sourcePort: e.target.value })}
                placeholder="e.g. CNSHA - Shanghai Yangshan"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="cf-dest-port" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Destination Port <span className="text-rose-500">*</span>
              </label>
              <input
                id="cf-dest-port"
                name="destinationPort"
                type="text"
                value={form.destinationPort}
                onChange={(e) =>
                  setForm({ ...form, destinationPort: e.target.value })
                }
                placeholder="e.g. INNSA - Nhava Sheva (JNPT)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="cf-eta" className="block text-xs font-semibold text-slate-700">
                  ETA (Expected Time of Arrival)
                </label>
                {form.eta && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, eta: "" })}
                    className="text-[11px] font-semibold text-sky-700 hover:underline"
                  >
                    Clear ETA
                  </button>
                )}
              </div>
              <input
                id="cf-eta"
                name="eta"
                type="datetime-local"
                value={form.eta}
                onChange={(e) => setForm({ ...form, eta: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <CustomDropdown
              label="Status"
              required
              value={form.status}
              onChange={(status) => setForm({ ...form, status })}
              options={statusOptions}
            />
          </div>
        </div>

        {/* Section 2: Customer & Cargo */}
        <div>
          <h2 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2 mb-4">
            2. Customer &amp; Cargo Details
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cf-customer-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="cf-customer-name"
                name="customerName"
                type="text"
                autoComplete="organization"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="e.g. Bharat Precision Robotics Pvt. Ltd."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="cf-item-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Cargo / Item Name
              </label>
              <input
                id="cf-item-name"
                name="itemName"
                type="text"
                value={form.itemName}
                onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                placeholder="e.g. Industrial CNC Servo Drives"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="cf-customer-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Customer Phone
              </label>
              <input
                id="cf-customer-phone"
                name="customerPhone"
                type="tel"
                autoComplete="off"
                value={form.customerPhone}
                onChange={(e) =>
                  setForm({ ...form, customerPhone: e.target.value })
                }
                placeholder="+91 20 6721 8840"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="cf-customer-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Customer Email
              </label>
              <input
                id="cf-customer-email"
                name="customerEmail"
                type="email"
                autoComplete="off"
                value={form.customerEmail}
                onChange={(e) =>
                  setForm({ ...form, customerEmail: e.target.value })
                }
                placeholder="imports@company.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cf-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Address
              </label>
              <textarea
                id="cf-address"
                name="address"
                rows={2}
                autoComplete="off"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Full customer / warehouse delivery address"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cf-initial-comment" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {mode === "create"
                  ? "Initial Status Note (Optional)"
                  : "Status Update Comment (Recorded if Status Changes)"}
              </label>
              <input
                id="cf-initial-comment"
                name="initialComment"
                type="text"
                value={form.initialComment}
                onChange={(e) =>
                  setForm({ ...form, initialComment: e.target.value })
                }
                placeholder="Notes recorded in this container's tracking history..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
              {mode === "edit" && initialContainer && form.status === initialContainer.status && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Recorded only when Status changes. To add a note without changing status, use the
                  Status panel on the shipment overview page.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-4 border-t border-slate-100">
          <Link
            href={
              mode === "edit" && initialContainer
                ? `/operations/containers/${initialContainer.containerId}`
                : "/operations/containers"
            }
            className="w-full sm:w-auto text-center px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || (mode === "create" && activeCarriers.length === 0)}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition"
          >
            <Save className="w-4 h-4" />
            {submitting
              ? "Saving..."
              : mode === "create"
              ? "Save Container & View Journey"
              : "Update Container"}
          </button>
        </div>
      </form>
    </div>
  );
}
