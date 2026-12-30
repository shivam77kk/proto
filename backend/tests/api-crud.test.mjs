import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";
import { closeDatabase, pool } from "../src/config/database.js";
import { SESSION_COOKIE_NAME } from "../src/constants/domainConstants.js";

let server;
let baseUrl;
let adminCookie;
let omCookie;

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

  const omRes = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "priya.om@clearportcha.com", password: "ClearPort@123" },
  });
  omCookie = getCookieHeader(omRes.res);
});

after(async () => {
  await api("/api/auth/logout", { method: "POST", cookie: adminCookie });
  await api("/api/auth/logout", { method: "POST", cookie: omCookie });
  await pool.query(`DELETE FROM containers WHERE ContainerId LIKE 'TEST%'`);
  await pool.query(`DELETE FROM shipping_companies WHERE CompanyName LIKE 'QA Test Carrier%'`);
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
});

test("Shipping company CRUD validates URLs and supports atomic reassign-and-delete", async () => {
  // Invalid URL scheme blocked
  const badUrl = await api("/api/shipping-companies", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "QA Test Carrier Bad",
      onlineTrackingAvailable: true,
      onlineTrackingUrl: "javascript:alert(1)",
      status: "Active",
    },
  });
  assert.equal(badUrl.status, 400);

  // Create two carriers
  const c1 = await api("/api/shipping-companies", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "QA Test Carrier One",
      onlineTrackingAvailable: true,
      onlineTrackingUrl: "https://track.example.com/one",
      status: "Active",
    },
  });
  assert.equal(c1.status, 201);
  const c1Id = c1.json.data.id;

  const c2 = await api("/api/shipping-companies", {
    method: "POST",
    cookie: adminCookie,
    body: {
      name: "QA Test Carrier Two",
      onlineTrackingAvailable: false,
      status: "Active",
    },
  });
  assert.equal(c2.status, 201);
  const c2Id = c2.json.data.id;

  // Disabling tracking clears URL
  const patched = await api(`/api/shipping-companies/${c1Id}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { onlineTrackingAvailable: false },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.json.data.onlineTrackingUrl, "");

  // Assign a container to c1
  const createdContainer = await api("/api/containers", {
    method: "POST",
    cookie: omCookie,
    body: {
      containerId: "TEST8800101",
      sourcePort: "INNSA - Nhava Sheva",
      destinationPort: "DEHAM - Hamburg",
      shippingCompanyId: c1Id,
      customerName: "QA Reassign Customer",
      itemName: "QA Industrial Gear",
      eta: "2026-12-28T10:00:00.000Z",
      status: "YetToStart",
    },
  });
  assert.equal(createdContainer.status, 201);

  // Delete c1 without replacement returns 409 HAS_CONTAINERS
  const blockedDelete = await api(`/api/shipping-companies/${c1Id}`, {
    method: "DELETE",
    cookie: adminCookie,
  });
  assert.equal(blockedDelete.status, 409);
  assert.equal(blockedDelete.json.code, "HAS_CONTAINERS");

  // Reassign-and-delete atomically moves container to c2
  const reassignedDelete = await api(`/api/shipping-companies/${c1Id}`, {
    method: "DELETE",
    cookie: adminCookie,
    body: { reassignToCompanyId: c2Id },
  });
  assert.equal(reassignedDelete.status, 200);
  assert.equal(reassignedDelete.json.data.reassignedCount, 1);

  const moved = await api("/api/containers/TEST8800101", { cookie: omCookie });
  assert.equal(moved.status, 200);
  assert.equal(moved.json.data.container.shippingCompanyId, c2Id);

  // Cleanup container then c2
  assert.equal((await api("/api/containers/TEST8800101", { method: "DELETE", cookie: omCookie })).status, 200);
  assert.equal((await api(`/api/shipping-companies/${c2Id}`, { method: "DELETE", cookie: adminCookie })).status, 200);
});

test("Container lifecycle, ETA clear, tracking rollback, live dashboards, and disabled automation", async () => {
  const beforeDash = await api("/api/dashboard/operations", { cookie: omCookie });
  assert.equal(beforeDash.status, 200);
  const beforeTotal = beforeDash.json.data.totalContainers;

  // Create container
  const created = await api("/api/containers", {
    method: "POST",
    cookie: omCookie,
    body: {
      containerId: "TEST9900202",
      sourcePort: "INNSA - Nhava Sheva",
      destinationPort: "AEDXB - Jebel Ali",
      eta: "2026-12-30T12:00:00.000Z",
      shippingCompanyId: "SC-01",
      customerName: "Live DB Verification Co",
      itemName: "Medical Imaging Parts",
      address: "Plot 9, Mumbai",
      customerPhone: "+91 22 4000 1000",
      customerEmail: "ops@livedb.example",
      status: "YetToStart",
      initialComment: "Initial booking verified",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.data.trackingEntry.newStatus, "YetToStart");

  // Clear ETA + update status -> auto logs tracking
  const updated = await api("/api/containers/TEST9900202", {
    method: "PATCH",
    cookie: omCookie,
    body: { eta: "", status: "InTransit", statusComment: "Vessel departed berth" },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.data.container.eta, "");
  assert.equal(updated.json.data.statusChanged, true);

  // Explicit status endpoint adds Arrived milestone
  const arrived = await api("/api/containers/TEST9900202/status", {
    method: "PATCH",
    cookie: omCookie,
    body: { newStatus: "Arrived", comment: "Arrived at Jebel Ali Terminal" },
  });
  assert.equal(arrived.status, 200);
  const arrivedTrackId = arrived.json.data.trackingEntry.trackingId;

  // Operations dashboard reflects live +1 immediately
  const afterDash = await api("/api/dashboard/operations", { cookie: omCookie });
  assert.equal(afterDash.status, 200);
  assert.equal(afterDash.json.data.totalContainers, beforeTotal + 1);

  // Deleting newest tracking entry rolls status back from Arrived -> InTransit
  const rolledBack = await api(`/api/tracking/${arrivedTrackId}`, {
    method: "DELETE",
    cookie: omCookie,
  });
  assert.equal(rolledBack.status, 200);
  assert.equal(rolledBack.json.data.rolledBackTo, "InTransit");

  const detail = await api("/api/containers/TEST9900202", { cookie: omCookie });
  assert.equal(detail.json.data.container.status, "InTransit");

  // Triggering disabled AI RPA sync returns 501 cleanly
  const syncTrigger = await api("/api/carrier-sync/jobs", {
    method: "POST",
    cookie: adminCookie,
    body: { containerId: "TEST9900202" },
  });
  assert.equal(syncTrigger.status, 501);
  assert.equal(syncTrigger.json.code, "AUTOMATION_NOT_ENABLED");

  // Admin sync job listing works cleanly
  const syncList = await api("/api/carrier-sync/jobs", { cookie: adminCookie });
  assert.equal(syncList.status, 200);
  assert.equal(syncList.json.data.automationEnabled, false);
  assert.ok(syncList.json.data.jobs.length >= 4);

  // Self-disable / self-delete guards on Admin
  const me = await api("/api/auth/me", { cookie: adminCookie });
  const selfDisable = await api(`/api/users/${me.json.data.user.id}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { isActive: false },
  });
  assert.equal(selfDisable.status, 400);
  assert.equal(selfDisable.json.code, "SELF_DISABLE_BLOCKED");

  const selfDelete = await api(`/api/users/${me.json.data.user.id}`, {
    method: "DELETE",
    cookie: adminCookie,
  });
  assert.equal(selfDelete.status, 400);
  assert.equal(selfDelete.json.code, "SELF_DELETE_BLOCKED");

  // Deleting container cascades linked tracking logs
  const deleted = await api("/api/containers/TEST9900202", {
    method: "DELETE",
    cookie: omCookie,
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.json.data.removedTracking, 2);
});
