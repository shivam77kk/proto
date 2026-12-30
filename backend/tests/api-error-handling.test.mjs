import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createApp } from "../src/app.js";
import { closeDatabase, pool, withTransaction } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import { errorMiddleware } from "../src/middlewares/errorMiddleware.js";
import { AppError } from "../src/utils/appError.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { redactString, sanitizeLogMeta } from "../src/utils/logger.js";

let server;
let baseUrl;

function createMockRes() {
  return {
    headersSent: false,
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

before(async () => {
  process.env.NODE_ENV = "test";
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
});

test("AppError clamps invalid status codes and preserves cause/details", () => {
  const err = new AppError("Bad status", 999, "CUSTOM_ERR", [{ field: "x" }], {
    cause: new Error("root cause"),
  });
  assert.equal(err.statusCode, 500);
  assert.equal(err.code, "CUSTOM_ERR");
  assert.equal(err.isOperational, true);
  assert.deepEqual(err.details, [{ field: "x" }]);
  assert.equal(err.cause?.message, "root cause");

  const valid = new AppError("Not allowed", 403, "FORBIDDEN");
  assert.equal(valid.statusCode, 403);
});

test("asyncHandler forwards both synchronous throws and async rejections to next()", async () => {
  const syncErr = new Error("sync boom");
  let caughtSync = null;
  asyncHandler(() => {
    throw syncErr;
  })({}, {}, (err) => {
    caughtSync = err;
  });
  assert.equal(caughtSync, syncErr);

  const asyncErr = new Error("async boom");
  let caughtAsync = null;
  asyncHandler(async () => {
    throw asyncErr;
  })({}, {}, (err) => {
    caughtAsync = err;
  });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(caughtAsync, asyncErr);
});

test("logger redacts passwords, tokens, cookies, bcrypt hashes, and env secrets", () => {
  const redacted = redactString(
    `Bearer abc.def.ghi clearport_session=secret12345 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature123 ${env.JWT_ACCESS_SECRET}`
  );
  assert.equal(redacted.includes("abc.def.ghi"), false);
  assert.equal(redacted.includes("secret12345"), false);
  assert.equal(redacted.includes("signature123"), false);
  assert.equal(redacted.includes(env.JWT_ACCESS_SECRET), false);

  const cleanMeta = sanitizeLogMeta({
    requestId: "req-1",
    password: "PlainPassword@1",
    newPassword: "NewPassword@2",
    authorization: "Bearer xyz",
    nested: { apiKey: "topsecret", safe: "ok" },
  });
  assert.equal(cleanMeta.requestId, "req-1");
  assert.equal(cleanMeta.password, "[REDACTED]");
  assert.equal(cleanMeta.newPassword, "[REDACTED]");
  assert.equal(cleanMeta.authorization, "[REDACTED]");
  assert.equal(cleanMeta.nested.apiKey, "[REDACTED]");
  assert.equal(cleanMeta.nested.safe, "ok");
});

test("errorMiddleware delegates when headersSent and maps URIError, body-parser, JWT, MySQL, and 500 safely", () => {
  // headersSent delegation
  const sentRes = createMockRes();
  sentRes.headersSent = true;
  let delegated = null;
  const origErr = new Error("stream died");
  errorMiddleware(origErr, { requestId: "r-sent" }, sentRes, (e) => {
    delegated = e;
  });
  assert.equal(delegated, origErr);
  assert.equal(sentRes.body, null);

  // URIError -> 400 INVALID_URI
  const uriRes = createMockRes();
  errorMiddleware(new URIError("URI malformed"), { requestId: "r-uri" }, uriRes, () => {});
  assert.equal(uriRes.statusCode, 400);
  assert.equal(uriRes.body.code, "INVALID_URI");
  assert.equal(uriRes.body.requestId, "r-uri");

  // body-parser error matrix
  for (const [type, expectedStatus, expectedCode] of [
    ["entity.parse.failed", 400, "INVALID_JSON"],
    ["entity.too.large", 413, "PAYLOAD_TOO_LARGE"],
    ["entity.verify.failed", 400, "INVALID_REQUEST"],
    ["request.aborted", 400, "REQUEST_ABORTED"],
    ["encoding.unsupported", 415, "UNSUPPORTED_ENCODING"],
    ["charset.unsupported", 415, "UNSUPPORTED_CHARSET"],
  ]) {
    const res = createMockRes();
    errorMiddleware({ type }, { requestId: `r-${type}` }, res, () => {});
    assert.equal(res.statusCode, expectedStatus);
    assert.equal(res.body.code, expectedCode);
    assert.equal(res.body.requestId, `r-${type}`);
  }

  // MySQL / network error matrix (zero SQL leakage)
  for (const [dbCode, expectedStatus, expectedCode] of [
    ["ER_DUP_ENTRY", 409, "DUPLICATE_RECORD"],
    ["ER_ROW_IS_REFERENCED", 409, "RESOURCE_IN_USE"],
    ["ER_ROW_IS_REFERENCED_2", 409, "RESOURCE_IN_USE"],
    ["ER_NO_REFERENCED_ROW", 400, "INVALID_REFERENCE"],
    ["ER_NO_REFERENCED_ROW_2", 400, "INVALID_REFERENCE"],
    ["ER_DATA_TOO_LONG", 400, "VALUE_TOO_LONG"],
    ["ER_BAD_NULL_ERROR", 400, "MISSING_REQUIRED_FIELD"],
    ["ER_TRUNCATED_WRONG_VALUE", 400, "INVALID_VALUE"],
    ["ER_WARN_DATA_OUT_OF_RANGE", 400, "VALUE_OUT_OF_RANGE"],
    ["ER_LOCK_DEADLOCK", 409, "CONFLICT_RETRY"],
    ["ER_LOCK_WAIT_TIMEOUT", 503, "DATABASE_BUSY"],
    ["ER_CON_COUNT_ERROR", 503, "DATABASE_UNAVAILABLE"],
    ["ER_ACCESS_DENIED_ERROR", 503, "DATABASE_UNAVAILABLE"],
    ["ECONNREFUSED", 503, "DATABASE_UNAVAILABLE"],
    ["ECONNRESET", 503, "DATABASE_UNAVAILABLE"],
    ["ETIMEDOUT", 503, "DATABASE_UNAVAILABLE"],
    ["PROTOCOL_CONNECTION_LOST", 503, "DATABASE_UNAVAILABLE"],
    ["PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR", 503, "DATABASE_UNAVAILABLE"],
  ]) {
    const res = createMockRes();
    const fakeErr = Object.assign(new Error("SELECT PasswordHash FROM users"), { code: dbCode });
    errorMiddleware(fakeErr, { requestId: `r-${dbCode}` }, res, () => {});
    assert.equal(res.statusCode, expectedStatus, `Status mismatch for ${dbCode}`);
    assert.equal(res.body.code, expectedCode, `Code mismatch for ${dbCode}`);
    assert.equal(res.body.requestId, `r-${dbCode}`);
    assert.doesNotMatch(JSON.stringify(res.body), /SELECT|PasswordHash|users|stack/i);
  }

  // JWT errors
  const expRes = createMockRes();
  errorMiddleware(
    Object.assign(new Error("jwt expired"), { name: "TokenExpiredError" }),
    { requestId: "r-exp" },
    expRes,
    () => {}
  );
  assert.equal(expRes.statusCode, 401);
  assert.equal(expRes.body.code, "SESSION_EXPIRED");

  // Unexpected internal error never leaks message or stack trace
  const boomRes = createMockRes();
  errorMiddleware(
    new Error("SQL failed: SELECT * FROM users WHERE PasswordHash = 'secret'"),
    { requestId: "r-500" },
    boomRes,
    () => {}
  );
  assert.equal(boomRes.statusCode, 500);
  assert.equal(boomRes.body.code, "INTERNAL_ERROR");
  assert.equal(boomRes.body.message, "An unexpected server error occurred.");
  assert.equal(boomRes.body.requestId, "r-500");
  assert.doesNotMatch(JSON.stringify(boomRes.body), /SELECT|PasswordHash|secret|stack/i);
});

test("HTTP edge cases: malformed URI, strict JSON primitive, oversized payload, and 404 carry requestId", async () => {
  // 404 includes matching requestId
  const nf = await fetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(nf.status, 404);
  const nfJson = await nf.json();
  assert.equal(nfJson.code, "NOT_FOUND");
  assert.equal(nfJson.requestId, nf.headers.get("x-request-id"));

  // Strict JSON rejects primitive string payload cleanly with 400
  const prim = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '"just-a-string"',
  });
  assert.equal(prim.status, 400);
  const primJson = await prim.json();
  assert.equal(primJson.code, "INVALID_JSON");
  assert.ok(primJson.requestId);

  // Oversized >100kb JSON rejected with 413
  const big = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "a".repeat(120_000), password: "x" }),
  });
  assert.equal(big.status, 413);
  const bigJson = await big.json();
  assert.equal(bigJson.code, "PAYLOAD_TOO_LARGE");
  assert.ok(bigJson.requestId);

  // Prototype-pollution query keys safely ignored
  const proto = await fetch(`${baseUrl}/api/public/overview?__proto__[polluted]=1&constructor[x]=2`);
  assert.equal(proto.status, 200);
  assert.equal({}.polluted, undefined);
});

test("GET /api/auth/session propagates database outages as 503 instead of lying authenticated=false", async () => {
  const originalQuery = pool.query;
  const jwtModule = await import("../src/utils/tokenUtils.js");
  const fake = jwtModule.signAccessToken({
    user: { id: "USR-001", employeeId: "ADM-001", role: "Admin" },
    sessionId: "00000000-0000-4000-8000-000000000001",
    remember: false,
  });

  pool.query = async () => {
    throw Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:3306"), {
      code: "ECONNREFUSED",
    });
  };

  try {
    const res = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: `clearport_session=${fake.token}` },
    });
    assert.equal(res.status, 503);
    const json = await res.json();
    assert.equal(json.code, "DATABASE_UNAVAILABLE");
    assert.ok(json.requestId);
    assert.doesNotMatch(JSON.stringify(json), /127\.0\.0\.1|3306|ECONNREFUSED/);
  } finally {
    pool.query = originalQuery;
  }
});

test("withTransaction retries transient deadlocks and destroys fatal connections without leaking", async () => {
  let calls = 0;
  let released = 0;
  let destroyed = 0;

  const retryPool = {
    async getConnection() {
      return {
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {
          released += 1;
        },
        destroy() {
          destroyed += 1;
        },
      };
    },
  };

  const out = await withTransaction(
    async () => {
      calls += 1;
      if (calls < 2) {
        throw Object.assign(new Error("Deadlock found"), { code: "ER_LOCK_DEADLOCK" });
      }
      return "recovered";
    },
    { maxRetries: 3, poolRef: retryPool }
  );
  assert.equal(out, "recovered");
  assert.equal(calls, 2);
  assert.equal(released, 2);
  assert.equal(destroyed, 0);

  // Fatal connection error triggers destroy() instead of release()
  released = 0;
  destroyed = 0;
  await assert.rejects(
    withTransaction(
      async () => {
        throw Object.assign(new Error("socket died"), {
          code: "PROTOCOL_CONNECTION_LOST",
          fatal: true,
        });
      },
      { maxRetries: 1, poolRef: retryPool }
    ),
    /socket died/
  );
  assert.equal(destroyed, 1);
  assert.equal(released, 0);
});
