import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";
import { closeDatabase, pool } from "../src/config/database.js";
import { SESSION_COOKIE_NAME } from "../src/constants/domainConstants.js";

let server;
let baseUrl;
let adminCookie;
const createdUserIds = [];

function getCookieHeader(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  const match = setCookie.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  return match ? match.split(";")[0] : "";
}

async function api(path, { method = "GET", body, cookie = "" } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, res };
}

before(async () => {
  process.env.NODE_ENV = "test";
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const adminRes = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "admin@clearportcha.com", password: "ClearPort@123" },
  });
  adminCookie = getCookieHeader(adminRes.res);
});

after(async () => {
  await api("/api/auth/logout", { method: "POST", cookie: adminCookie });
  if (createdUserIds.length > 0) {
    await pool.query(`DELETE FROM users WHERE UserId IN (?)`, [createdUserIds]);
  }
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
});

test("GET /api/public/overview returns live MySQL aggregates with zero PII leakage", async () => {
  const { status, json } = await api("/api/public/overview");
  assert.equal(status, 200);
  assert.equal(json.success, true);

  const d = json.data;
  assert.equal(typeof d.activeContainers, "number");
  assert.equal(typeof d.totalContainers, "number");
  assert.equal(typeof d.activeCarriers, "number");
  assert.equal(typeof d.scheduleHealthPct, "number");
  assert.equal(typeof d.totalMilestones, "number");
  assert.equal(d.automationEnabled, false);
  assert.ok(Array.isArray(d.carrierNames) && d.carrierNames.length >= 4);

  const text = JSON.stringify(json);
  assert.doesNotMatch(text, /clearportcha\.com|@|TRIU7467845|MSCU4829104|\+91|PasswordHash|Shivam/i);
});

test("Password reset, role change, and logout-all immediately revoke live DB sessions", async () => {
  const created = await api("/api/users", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "Session Matrix User",
      employeeId: "OM-905",
      email: "om905.session@clearport.local",
      role: "OperationManager",
      department: "QA Sessions",
      phone: "+91 90000 00905",
      password: "Password@123",
      isActive: true,
    },
  });
  assert.equal(created.status, 201);
  const userId = created.json.data.id;
  createdUserIds.push(userId);

  // Two simultaneous logins
  const s1 = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "om905.session@clearport.local", password: "Password@123" },
  });
  const s2 = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "OM-905", password: "Password@123" },
  });
  const c1 = getCookieHeader(s1.res);
  const c2 = getCookieHeader(s2.res);

  // logout-all revokes BOTH sessions
  assert.equal((await api("/api/auth/logout-all", { method: "POST", cookie: c1 })).status, 200);
  assert.equal((await api("/api/auth/me", { cookie: c1 })).status, 401);
  assert.equal((await api("/api/auth/me", { cookie: c2 })).status, 401);

  // Login again, then reset password via Admin -> revokes active session
  const s3 = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "om905.session@clearport.local", password: "Password@123" },
  });
  const c3 = getCookieHeader(s3.res);
  assert.equal(
    (
      await api(`/api/users/${userId}`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { newPassword: "NewPassword@456" },
      })
    ).status,
    200
  );
  assert.equal((await api("/api/auth/me", { cookie: c3 })).status, 401);

  // Old password rejected, new password accepted
  assert.equal(
    (
      await api("/api/auth/login", {
        method: "POST",
        body: { identifier: "om905.session@clearport.local", password: "Password@123" },
      })
    ).status,
    401
  );
  const s4 = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "om905.session@clearport.local", password: "NewPassword@456" },
  });
  const c4 = getCookieHeader(s4.res);
  assert.equal(s4.status, 200);

  // Role change revokes live session immediately
  assert.equal(
    (
      await api(`/api/users/${userId}`, {
        method: "PATCH",
        cookie: adminCookie,
        body: { role: "Admin" },
      })
    ).status,
    200
  );
  assert.equal((await api("/api/auth/me", { cookie: c4 })).status, 401);

  // Soft-deleting user then re-creating same email/employeeId gives clear removed-account error
  assert.equal((await api(`/api/users/${userId}`, { method: "DELETE", cookie: adminCookie })).status, 200);
  const recreate = await api("/api/users", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "Recreate Check",
      employeeId: "OM-905",
      email: "om905.session@clearport.local",
      role: "OperationManager",
      password: "Password@123",
    },
  });
  assert.equal(recreate.status, 409);
  assert.match(recreate.json.message, /previously removed account/i);
});

test("MySQL pool enforces UTC session timezone and shipping_companies SQL containerCount matches containers table", async () => {
  const [tzRows] = await pool.query(`SELECT @@session.time_zone AS stz`);
  assert.equal(tzRows[0].stz, "+00:00");

  const companiesRes = await api("/api/shipping-companies", { cookie: adminCookie });
  assert.equal(companiesRes.status, 200);

  const [dbCounts] = await pool.query(
    `SELECT ShippingCompanyId, COUNT(*) AS cnt FROM containers GROUP BY ShippingCompanyId`
  );
  const countMap = new Map(dbCounts.map((r) => [r.ShippingCompanyId, Number(r.cnt)]));

  for (const sc of companiesRes.json.data) {
    assert.equal(sc.containerCount, countMap.get(sc.id) ?? 0);
  }
});

test("Invalid foreign keys on container create/update and nonexistent reassign target are safely rejected", async () => {
  const omRes = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "priya.om@clearportcha.com", password: "ClearPort@123" },
  });
  const omCookie = getCookieHeader(omRes.res);

  const badFk = await api("/api/containers", {
    method: "POST",
    cookie: omCookie,
    body: {
      containerId: "BADFK000001",
      sourcePort: "INNSA - Nhava Sheva",
      destinationPort: "AEDXB - Jebel Ali",
      shippingCompanyId: "SC-999",
      customerName: "Ghost Carrier Co",
    },
  });
  assert.equal(badFk.status, 400);
  assert.equal(badFk.json.code, "INVALID_COMPANY");

  const badReassign = await api("/api/shipping-companies/SC-01", {
    method: "DELETE",
    cookie: adminCookie,
    body: { reassignToCompanyId: "SC-999" },
  });
  assert.equal(badReassign.status, 404);
  assert.equal(badReassign.json.code, "TARGET_COMPANY_NOT_FOUND");

  await api("/api/auth/logout", { method: "POST", cookie: omCookie });
});

test("Phase 12 regressions: OM activeCompanies parity, exact trackingCount/syncJobCount, inactive carrier guard, LIKE escaping, and IPv4-mapped IPv6 SSRF", async () => {
  const { escapeLikePattern, isSafeHttpUrl } = await import("../src/utils/urlSafety.js");
  assert.equal(escapeLikePattern("50%_test\\x"), "50\\%\\_test\\\\x");
  assert.equal(isSafeHttpUrl("http://[::ffff:172.16.0.1]/admin", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("http://[::ffff:127.0.0.1]/admin", { blockPrivateHosts: true }), false);
  assert.equal(isSafeHttpUrl("http://[::ffff:7f00:1]/admin", { blockPrivateHosts: true }), false);

  const omRes = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "OM-104", password: "ClearPort@123" },
  });
  const omCookie = getCookieHeader(omRes.res);

  // Operations dashboard includes activeCompanies matching /api/public/overview
  const [pubRes, opsRes, adminDashRes, containersRes, pctSearchRes] = await Promise.all([
    api("/api/public/overview"),
    api("/api/dashboard/operations", { cookie: omCookie }),
    api("/api/dashboard/admin", { cookie: adminCookie }),
    api("/api/containers", { cookie: omCookie }),
    api("/api/containers?search=%25", { cookie: omCookie }),
  ]);
  assert.equal(opsRes.status, 200);
  assert.equal(opsRes.json.data.activeCompanies, pubRes.json.data.activeCarriers);

  // Admin dashboard returns exact arrivedCount and arrivedDelayedCount matching containers
  assert.equal(adminDashRes.status, 200);
  const expectedArrived = containersRes.json.data.filter((c) => c.status === "Arrived");
  const expectedArrivedDelayed = expectedArrived.filter((c) => c.delay?.isDelayed);
  assert.equal(adminDashRes.json.data.arrivedCount, expectedArrived.length);
  assert.equal(adminDashRes.json.data.arrivedDelayedCount, expectedArrivedDelayed.length);

  // Exact SQL trackingCount and syncJobCount emitted on container list
  assert.equal(containersRes.status, 200);
  const triu = containersRes.json.data.find((c) => c.containerId === "TRIU7467845");
  assert.ok(triu);
  assert.equal(typeof triu.trackingCount, "number");
  assert.ok(triu.trackingCount >= 4);
  assert.equal(typeof triu.syncJobCount, "number");
  assert.ok(triu.syncJobCount >= 1);

  // Literal '%' search must not match all containers as a wildcard
  assert.equal(pctSearchRes.status, 200);
  assert.equal(pctSearchRes.json.data.length, 0);

  // Creating a container assigned to Inactive carrier SC-06 is rejected
  const inactiveRes = await api("/api/containers", {
    method: "POST",
    cookie: omCookie,
    body: {
      containerId: "INACT000001",
      sourcePort: "INNSA - Nhava Sheva",
      destinationPort: "AEDXB - Jebel Ali",
      shippingCompanyId: "SC-06",
      customerName: "Inactive Carrier Check",
    },
  });
  assert.equal(inactiveRes.status, 400);
  assert.equal(inactiveRes.json.code, "INACTIVE_COMPANY");

  await api("/api/auth/logout", { method: "POST", cookie: omCookie });
});

test("carrierLoad excludes inactive carriers from AutoSynced even when onlineTrackingAvailable is true", async () => {
  const omRes = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "OM-104", password: "ClearPort@123" },
  });
  const omCookie = getCookieHeader(omRes.res);
  let companyId = null;
  const containerId = "INACTLOAD01";

  try {
    const createdCarrier = await api("/api/shipping-companies", {
      method: "POST",
      cookie: adminCookie,
      body: {
        name: "Temp Active Carrier",
        onlineTrackingAvailable: true,
        onlineTrackingUrl: "https://example.com/track",
        status: "Active",
      },
    });
    assert.equal(createdCarrier.status, 201);
    companyId = createdCarrier.json.data.id;

    const createdContainer = await api("/api/containers", {
      method: "POST",
      cookie: omCookie,
      body: {
        containerId,
        sourcePort: "INNSA - Nhava Sheva",
        destinationPort: "AEDXB - Jebel Ali",
        shippingCompanyId: companyId,
        customerName: "Temp Load Customer",
      },
    });
    assert.equal(createdContainer.status, 201);

    const activeDash = await api("/api/dashboard/admin", { cookie: adminCookie });
    assert.equal(activeDash.status, 200);
    const activeEntry = activeDash.json.data.carrierLoad.find((c) => c.id === companyId);
    assert.deepEqual(
      { AutoSynced: activeEntry?.AutoSynced, Manual: activeEntry?.Manual, total: activeEntry?.total },
      { AutoSynced: 1, Manual: 0, total: 1 }
    );

    const deactivated = await api(`/api/shipping-companies/${companyId}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { status: "Inactive" },
    });
    assert.equal(deactivated.status, 200);

    const inactiveDash = await api("/api/dashboard/admin", { cookie: adminCookie });
    assert.equal(inactiveDash.status, 200);
    const inactiveEntry = inactiveDash.json.data.carrierLoad.find((c) => c.id === companyId);
    assert.deepEqual(
      { AutoSynced: inactiveEntry?.AutoSynced, Manual: inactiveEntry?.Manual, total: inactiveEntry?.total },
      { AutoSynced: 0, Manual: 1, total: 1 }
    );
    assert.equal(inactiveDash.json.data.trackableCompanies, activeDash.json.data.trackableCompanies - 1);
  } finally {
    await api(`/api/containers/${containerId}`, { method: "DELETE", cookie: omCookie });
    if (companyId) {
      await api(`/api/shipping-companies/${companyId}`, { method: "DELETE", cookie: adminCookie });
    }
    await api("/api/auth/logout", { method: "POST", cookie: omCookie });
  }
});
