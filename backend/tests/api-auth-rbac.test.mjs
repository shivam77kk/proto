import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";
import { closeDatabase, pool } from "../src/config/database.js";
import { SESSION_COOKIE_NAME } from "../src/constants/domainConstants.js";

let server;
let baseUrl;
const createdUserIds = [];

function getCookiePair(res) {
  const setCookie = res.headers.getSetCookie?.() || [];
  const match = setCookie.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return { header: "", raw: "" };
  return {
    raw: match,
    header: match.split(";")[0],
  };
}

async function api(path, { method = "GET", body, cookie = "", headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { res, status: res.status, json, cookie: getCookiePair(res) };
}

before(async () => {
  process.env.NODE_ENV = "test";
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  if (createdUserIds.length > 0) {
    await pool.query(`DELETE FROM users WHERE UserId IN (?)`, [createdUserIds]);
  }
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
});

test("Health endpoint confirms MySQL connectivity without leaking internals", async () => {
  const { status, json } = await api("/api/health");
  assert.equal(status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.status, "ok");
  assert.equal(json.data.database, "connected");
  assert.equal(json.data.automationEnabled, false);
  const serialized = JSON.stringify(json);
  assert.equal(serialized.includes("Shivam"), false);
  assert.equal(serialized.includes("clearport_cha"), false);
});

test("Unauthenticated requests to protected routes return 401", async () => {
  for (const path of [
    "/api/auth/me",
    "/api/users",
    "/api/shipping-companies",
    "/api/containers",
    "/api/tracking",
    "/api/dashboard/admin",
    "/api/dashboard/operations",
    "/api/carrier-sync/jobs",
  ]) {
    const { status, json } = await api(path);
    assert.equal(status, 401, `Expected 401 for ${path}`);
    assert.equal(json.success, false);
    assert.equal(json.code, "AUTH_REQUIRED");
  }
});

test("Public registration blocks Admin self-escalation and allows OperationManager with HttpOnly cookie", async () => {
  const blocked = await api("/api/auth/register", {
    method: "POST",
    body: {
      name: "Escalation Test",
      employeeId: "ADM-998",
      email: "escalate.test@clearport.local",
      role: "Admin",
      password: "Password@123",
    },
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json.code, "ADMIN_SELF_REGISTER_DISABLED");

  const reg = await api("/api/auth/register", {
    method: "POST",
    body: {
      name: "Test Operator",
      employeeId: "OM-901",
      email: "om901.test@clearport.local",
      role: "OperationManager",
      department: "QA Test Desk",
      phone: "+91 90000 00001",
      password: "Password@123",
      remember: true,
    },
  });
  assert.equal(reg.status, 201);
  createdUserIds.push(reg.json.data.user.id);
  assert.equal(reg.json.data.user.role, "OperationManager");
  assert.equal("password" in reg.json.data.user, false);
  assert.equal("passwordHash" in reg.json.data.user, false);
  assert.equal("PasswordHash" in reg.json.data.user, false);

  assert.match(reg.cookie.raw, /HttpOnly/i);
  assert.match(reg.cookie.raw, /SameSite=Lax/i);
  assert.match(reg.cookie.raw, /Max-Age=/i);

  // Duplicate rejected
  const dup = await api("/api/auth/register", {
    method: "POST",
    body: {
      name: "Test Operator Dup",
      employeeId: "OM-901",
      email: "om901.dup@clearport.local",
      role: "OperationManager",
      password: "Password@123",
    },
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.code, "DUPLICATE_USER");

  // Quiet session endpoint returns 200 authenticated=false when logged out (zero 401 console noise)
  const anonSess = await api("/api/auth/session");
  assert.equal(anonSess.status, 200);
  assert.equal(anonSess.json.data.authenticated, false);
  assert.equal(anonSess.json.data.user, null);

  // /me succeeds with cookie
  const me = await api("/api/auth/me", { cookie: reg.cookie.header });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.user.employeeId, "OM-901");

  // /session succeeds with cookie
  const authSess = await api("/api/auth/session", { cookie: reg.cookie.header });
  assert.equal(authSess.status, 200);
  assert.equal(authSess.json.data.authenticated, true);
  assert.equal(authSess.json.data.user.employeeId, "OM-901");

  // Logout immediately revokes DB session; replaying cookie fails with 401 on /me and authenticated=false on /session
  const out = await api("/api/auth/logout", { method: "POST", cookie: reg.cookie.header });
  assert.equal(out.status, 200);

  const replayed = await api("/api/auth/me", { cookie: reg.cookie.header });
  assert.equal(replayed.status, 401);
  assert.equal(replayed.json.code, "SESSION_REVOKED");

  const replayedSess = await api("/api/auth/session", { cookie: reg.cookie.header });
  assert.equal(replayedSess.status, 200);
  assert.equal(replayedSess.json.data.authenticated, false);
});

test("Login supports email & employeeId, remember=false omits Max-Age, and RBAC isolates Admin vs OM", async () => {
  const wrongPw = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "admin@clearportcha.com", password: "wrongpassword" },
  });
  assert.equal(wrongPw.status, 401);
  assert.equal(wrongPw.json.message, "Invalid email, Employee ID, or password.");

  const disabledLogin = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "rohit.om@clearportcha.com", password: "ClearPort@123" },
  });
  assert.equal(disabledLogin.status, 403);
  assert.equal(disabledLogin.json.code, "ACCOUNT_DISABLED");

  const adminLogin = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "ADM-001", password: "ClearPort@123", remember: false },
  });
  assert.equal(adminLogin.status, 200);
  assert.doesNotMatch(adminLogin.cookie.raw, /Max-Age=/i);

  const omLogin = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "priya.om@clearportcha.com", password: "ClearPort@123", remember: true },
  });
  assert.equal(omLogin.status, 200);

  // OperationManager denied on Admin-only endpoints
  assert.equal((await api("/api/users", { cookie: omLogin.cookie.header })).status, 403);
  assert.equal((await api("/api/dashboard/admin", { cookie: omLogin.cookie.header })).status, 403);
  assert.equal((await api("/api/carrier-sync/jobs", { cookie: omLogin.cookie.header })).status, 403);
  assert.equal(
    (
      await api("/api/shipping-companies", {
        method: "POST",
        cookie: omLogin.cookie.header,
        body: { name: "Blocked Line", onlineTrackingAvailable: false, status: "Active" },
      })
    ).status,
    403
  );

  // Admin allowed on /api/users, /api/dashboard/admin, carrier-sync list, denied on OM mutations
  assert.equal((await api("/api/users", { cookie: adminLogin.cookie.header })).status, 200);
  assert.equal((await api("/api/dashboard/admin", { cookie: adminLogin.cookie.header })).status, 200);
  assert.equal((await api("/api/carrier-sync/jobs", { cookie: adminLogin.cookie.header })).status, 200);
  assert.equal((await api("/api/dashboard/operations", { cookie: adminLogin.cookie.header })).status, 403);
  assert.equal(
    (
      await api("/api/containers", {
        method: "POST",
        cookie: adminLogin.cookie.header,
        body: {
          containerId: "ADMN0000001",
          sourcePort: "INNSA - Nhava Sheva",
          destinationPort: "AEJEA - Jebel Ali",
          shippingCompanyId: "SC-01",
          customerName: "Should Fail",
        },
      })
    ).status,
    403
  );

  // Admin disabling an active user immediately revokes that user's live cookie
  const tempUser = await api("/api/users", {
    method: "POST",
    cookie: adminLogin.cookie.header,
    body: {
      name: "Revoke Test",
      employeeId: "OM-902",
      email: "om902.test@clearport.local",
      role: "OperationManager",
      password: "Password@123",
      isActive: true,
    },
  });
  assert.equal(tempUser.status, 201);
  createdUserIds.push(tempUser.json.data.id);

  const tempLogin = await api("/api/auth/login", {
    method: "POST",
    body: { identifier: "om902.test@clearport.local", password: "Password@123" },
  });
  assert.equal(tempLogin.status, 200);

  const disabled = await api(`/api/users/${tempUser.json.data.id}`, {
    method: "PATCH",
    cookie: adminLogin.cookie.header,
    body: { isActive: false },
  });
  assert.equal(disabled.status, 200);

  const afterDisable = await api("/api/auth/me", { cookie: tempLogin.cookie.header });
  assert.equal(afterDisable.status, 401);

  await api("/api/auth/logout", { method: "POST", cookie: adminLogin.cookie.header });
  await api("/api/auth/logout", { method: "POST", cookie: omLogin.cookie.header });
});
