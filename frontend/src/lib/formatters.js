import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatShortDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatFullTimestamp(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function toDatetimeLocalValue(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function splitPortLabel(portString) {
  if (!portString) return { code: "PORT", name: "Unknown Port" };
  const parts = portString.split(" - ");
  if (parts.length >= 2) {
    return { code: parts[0].trim(), name: parts.slice(1).join(" - ").trim() };
  }
  return { code: portString.slice(0, 5).toUpperCase(), name: portString };
}

export function getPortFlag(portCode) {
  const code = String(portCode || "").trim().toUpperCase();
  if (!code || code.length > 5) return "⚓";
  if (code.startsWith("IN")) return "🇮🇳";
  if (code.startsWith("AE")) return "🇦🇪";
  if (code.startsWith("IT")) return "🇮🇹";
  if (code.startsWith("DE")) return "🇩🇪";
  if (code.startsWith("NL")) return "🇳🇱";
  if (code.startsWith("CN")) return "🇨🇳";
  if (code.startsWith("SG")) return "🇸🇬";
  if (code.startsWith("US")) return "🇺🇸";
  if (code.startsWith("KR")) return "🇰🇷";
  if (code.startsWith("JP")) return "🇯🇵";
  if (code.startsWith("GB")) return "🇬🇧";
  if (code.startsWith("GA")) return "🇬🇦";
  if (code.startsWith("TG")) return "🇹🇬";
  if (code.startsWith("ES")) return "🇪🇸";
  return "⚓";
}

export function getSafeExternalUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    if (parsed.username || parsed.password) {
      return "";
    }
    return parsed.href;
  } catch {
    return "";
  }
}

export function safeDecodePathParam(rawValue) {
  const value = String(rawValue || "");
  if (!value) return "";
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Returns "" for empty, ISO UTC string for valid date, or null for invalid date input. */
export function toSafeIsoString(rawDate) {
  const value = String(rawDate ?? "").trim();
  if (!value) return "";
  const dt = new Date(value);
  if (!Number.isFinite(dt.getTime())) return null;
  return dt.toISOString();
}
