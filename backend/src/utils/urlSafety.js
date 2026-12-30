import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "0.0.0.0",
  "metadata.google.internal",
  "169.254.169.254",
]);

function isPrivateIpv4(ip) {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (net.isIP(mapped) === 4) {
      return isPrivateIpv4(mapped);
    }
    // Hex-encoded IPv4-mapped IPv6 (e.g. ::ffff:7f00:1) — conservatively block private check gaps
    return true;
  }
  return (
    normalized === "::1" ||
    normalized === "::" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:")
  );
}

export function escapeLikePattern(value) {
  return String(value || "").replace(/[\\%_]/g, "\\$&");
}

export function isSafeHttpUrl(rawUrl, { blockPrivateHosts = false } = {}) {
  const value = String(rawUrl || "").trim();
  if (!value) return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }
  if (parsed.username || parsed.password) {
    return false;
  }

  if (blockPrivateHosts) {
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
      return false;
    }
    const ipVersion = net.isIP(hostname);
    if (ipVersion === 4 && isPrivateIpv4(hostname)) return false;
    if (ipVersion === 6 && isPrivateIpv6(hostname)) return false;
  }

  return true;
}

export function toUtcIso(dateValue) {
  if (!dateValue) return "";
  const dt = dateValue instanceof Date ? dateValue : new Date(dateValue);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString();
}

export function toMysqlDatetime(isoInput) {
  if (!isoInput) return null;
  const dt = isoInput instanceof Date ? isoInput : new Date(isoInput);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 23).replace("T", " ");
}
