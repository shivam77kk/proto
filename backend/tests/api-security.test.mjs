import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";
import { closeDatabase, pool } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import { SESSION_COOKIE_NAME } from "../src/constants/domainConstants.js";
import { isSafeHttpUrl } from "../src/utils/urlSafety.js";

let server;
let baseUrl;
let adminCookie;

function getCookieHeader(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  const match = setCookie.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  return match ? match.split(";")[0] : "";
}

before(async () => {
  process.env.NODE_ENV = "test";
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "admin@clearportcha.com", password: "ClearPort@123" }),
  });
  adminCookie = getCookieHeader(loginRes);
});

after(async () => {
  await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: adminCookie },
  });
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
});

test("Every MySQL table includes all 5 required audit columns", async () => {
  const [rows] = await pool.query(
    `SELECT TABLE_NAME, COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ?`,
    [env.DB_NAME]
  );

  const byTable = new Map();
  for (const row of rows) {
    if (!byTable.has(row.TABLE_NAME)) byTable.set(row.TABLE_NAME, new Set());
    byTable.get(row.TABLE_NAME).add(row.COLUMN_NAME);
  }

  const expectedTables = [
    "users",
    "user_sessions",
    "shipping_companies",
    "containers",
    "container_tracking",
    "carrier_sync_jobs",
    "clearance_trends",
  ];
  const requiredAuditCols = ["CreatedBy", "CreatedDate", "UpdatedBy", "UpdatedDate", "IsActive"];

  for (const table of expectedTables) {
    assert.ok(byTable.has(table), `Missing table ${table}`);
    for (const col of requiredAuditCols) {
      assert.ok(byTable.get(table).has(col), `Missing audit column ${col} in ${table}`);
    }
  }
});

test("Security headers, CSRF Origin guard, malformed JSON, 404, and strict mass-assignment checks", async () => {
  // Headers check
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.headers.get("x-powered-by"), null);
  assert.equal(healthRes.headers.get("etag"), null);
  assert.equal(healthRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(healthRes.headers.get("x-frame-options"), "DENY");
  assert.match(healthRes.headers.get("cache-control") || "", /no-store/i);

  // Cross-origin Origin blocked by CORS policy with 403
  const corsRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: { Origin: "https://evil.example", Cookie: adminCookie },
  });
  assert.equal(corsRes.status, 403);
  const corsJson = await corsRes.json();
  assert.equal(corsJson.code, "CORS_DENIED");

  // Cross-origin Referer without Origin blocked by CSRF middleware with 403
  const csrfRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: { Referer: "https://evil.example/attack", Cookie: adminCookie },
  });
  assert.equal(csrfRes.status, 403);
  const csrfJson = await csrfRes.json();
  assert.equal(csrfJson.code, "CSRF_BLOCKED");

  // Malformed JSON handled safely without stack trace
  const badJsonRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{bad json",
  });
  assert.equal(badJsonRes.status, 400);
  const badJson = await badJsonRes.json();
  assert.equal(badJson.code, "INVALID_JSON");
  assert.equal("stack" in badJson, false);

  // Mass-assignment rejected via Zod .strict()
  const massRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "admin@clearportcha.com",
      password: "ClearPort@123",
      role: "SuperAdmin",
    }),
  });
  assert.equal(massRes.status, 400);
  const massJson = await massRes.json();
  assert.equal(massJson.code, "VALIDATION_ERROR");

  // Unknown route returns safe JSON 404
  const notFoundRes = await fetch(`${baseUrl}/api/non-existent-route`);
  assert.equal(notFoundRes.status, 404);
  const notFoundJson = await notFoundRes.json();
  assert.equal(notFoundJson.code, "NOT_FOUND");
});

test("SQL injection attempts and secret leak checks across endpoints", async () => {
  const sqli = encodeURIComponent(`' OR '1'='1' -- `);
  for (const path of [
    `/api/users?search=${sqli}`,
    `/api/containers?search=${sqli}&sort=UPDATED_DESC`,
    `/api/shipping-companies?search=${sqli}`,
    `/api/tracking?search=${sqli}`,
  ]) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(res.status, 200, `SQLi probe failed safely on ${path}`);
    const text = await res.text();
    assert.doesNotMatch(text, /passwordHash|PasswordHash|tokenHash|TokenHash|SELECT\s+/i);
    if (env.DB_PASSWORD) {
      assert.equal(text.includes(env.DB_PASSWORD), false, `DB password leaked on ${path}`);
    }
  }

  // Bad sort key rejected
  const badSort = await fetch(`${baseUrl}/api/containers?sort=DROP_TABLE`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(badSort.status, 400);

  // Admin dashboard + users contain zero secrets
  for (const path of ["/api/users", "/api/dashboard/admin", "/api/containers", "/api/tracking"]) {
    const res = await fetch(`${baseUrl}${path}`, { headers: { Cookie: adminCookie } });
    const text = await res.text();
    assert.doesNotMatch(text, /passwordHash|PasswordHash|tokenHash|TokenHash|\$2[aby]\$/i);
    if (env.DB_PASSWORD) {
      assert.equal(text.includes(env.DB_PASSWORD), false, `DB password leaked on ${path}`);
    }
  }
});

test("urlSafety blocks dangerous schemes and private SSRF hosts", () => {
  assert.equal(isSafeHttpUrl("https://www.maersk.com/tracking"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isSafeHttpUrl("ftp://carrier.example/file"), false);
  assert.equal(isSafeHttpUrl("https://user:pass@carrier.example/"), false);

  assert.equal(isSafeHttpUrl("http://127.0.0.1:5050/internal", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("http://169.254.169.254/latest/meta-data", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("http://10.0.0.5/api", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("http://192.168.1.10/api", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("http://localhost:3306/", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("https://api.example.com/rpa", { blockPrivateHosts: true }), true);
});

test("Phase 10 security regressions: login CSRF Sec-Fetch-Site, private carrier SSRF, delete query validation, summary PII minimization, and concurrent tracking IDs", async () => {
  // 1. Cookie-less cross-site login attempt carrying Sec-Fetch-Site: cross-site is blocked
  const loginCsrf = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Sec-Fetch-Site": "cross-site",
    },
    body: JSON.stringify({ identifier: "admin@clearportcha.com", password: "ClearPort@123" }),
  });
  assert.equal(loginCsrf.status, 403);
  assert.equal((await loginCsrf.json()).code, "CSRF_BLOCKED");

  // 2. Private/metadata carrier URL rejected on write (SSRF guard)
  const ssrfCarrier = await fetch(`${baseUrl}/api/shipping-companies`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      name: "SSRF Test Carrier",
      onlineTrackingAvailable: true,
      onlineTrackingUrl: "http://169.254.169.254/latest/meta-data",
      status: "Active",
    }),
  });
  assert.equal(ssrfCarrier.status, 400);

  // 3. Invalid DELETE query parameter reassignToCompanyId rejected by Zod
  const badQueryDelete = await fetch(
    `${baseUrl}/api/shipping-companies/SC-01?reassignToCompanyId=${encodeURIComponent("SC-02;DROP")}`,
    {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    }
  );
  assert.equal(badQueryDelete.status, 400);
  assert.equal((await badQueryDelete.json()).code, "VALIDATION_ERROR");

  // 4. GET /api/dashboard/summary omits sensitive customer PII (email, phone, address)
  const summaryRes = await fetch(`${baseUrl}/api/dashboard/summary`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(summaryRes.status, 200);
  const summaryJson = await summaryRes.json();
  for (const item of summaryJson.data.delayedList) {
    assert.equal("customerEmail" in item, false);
    assert.equal("customerPhone" in item, false);
    assert.equal("address" in item, false);
    assert.equal(typeof item.containerId, "string");
  }

  // 5. Concurrent status updates serialize safely without duplicate TrackingId collisions
  const omLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "priya.om@clearportcha.com", password: "ClearPort@123" }),
  });
  const omCookie = getCookieHeader(omLoginRes);

  const created = await fetch(`${baseUrl}/api/containers`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: omCookie },
    body: JSON.stringify({
      containerId: "CONC0000001",
      sourcePort: "INNSA - Nhava Sheva",
      destinationPort: "DEHAM - Hamburg",
      shippingCompanyId: "SC-01",
      customerName: "Concurrency Test Corp",
      status: "YetToStart",
    }),
  });
  assert.equal(created.status, 201);

  const concurrent = await Promise.all(
    [1, 2, 3].map((i) =>
      fetch(`${baseUrl}/api/containers/CONC0000001/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: omCookie },
        body: JSON.stringify({ newStatus: "InTransit", comment: `Concurrent check ${i}` }),
      })
    )
  );
  for (const r of concurrent) {
    assert.equal(r.status, 200, "Concurrent status update failed with collision/deadlock");
  }

  const cleanup = await fetch(`${baseUrl}/api/containers/CONC0000001`, {
    method: "DELETE",
    headers: { Cookie: omCookie },
  });
  assert.equal(cleanup.status, 200);
  await fetch(`${baseUrl}/api/auth/logout`, { method: "POST", headers: { Cookie: omCookie } });
});
