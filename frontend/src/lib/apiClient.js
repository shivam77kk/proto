// Same-origin API client backed by Next.js /api/* rewrite -> Express backend.
// Uses server-managed session cookies (credentials: "include") so tokens are never stored in browser JS storage.

export async function apiRequest(path, { method = "GET", body, signal } = {}) {
  const normalizedPath = path.startsWith("/api") ? path : `/api${path.startsWith("/") ? path : `/${path}`}`;

  const options = {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    cache: "no-store",
    ...(signal ? { signal } : {}),
  };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(normalizedPath, options);
    const payload = await response.json().catch(() => null);

    if (!response.ok || payload?.success === false) {
      return {
        ok: false,
        status: response.status,
        code: payload?.code || "REQUEST_FAILED",
        error: payload?.message || "Request could not be completed. Please try again.",
        requestId: payload?.requestId || response.headers.get("x-request-id") || "",
        details: payload?.details || null,
        data: null,
        meta: null,
      };
    }

    return {
      ok: true,
      status: response.status,
      code: "OK",
      error: "",
      message: payload?.message || "",
      data: payload?.data ?? null,
      meta: payload?.meta ?? null,
    };
  } catch (err) {
    if (err?.name === "AbortError") {
      return {
        ok: false,
        status: 0,
        code: "ABORTED",
        error: "Request cancelled.",
        details: null,
        data: null,
        meta: null,
      };
    }
    return {
      ok: false,
      status: 0,
      code: "NETWORK_ERROR",
      error: "Unable to reach the server. Please verify the service is running.",
      details: null,
      data: null,
      meta: null,
    };
  }
}

export function buildQueryString(params = {}) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value) !== "") {
      sp.set(key, String(value));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}
