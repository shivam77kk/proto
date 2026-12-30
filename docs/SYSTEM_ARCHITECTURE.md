# ClearPort CHA — Production System & Security Architecture

This document defines the runtime topology, middleware pipeline, authentication and security controls, RBAC matrix, configuration surface, server timeouts, AI RPA boundary, and production scaling strategy.

---

## 1. Deployment Topology (Local Dev vs Production Blueprint)

```mermaid
flowchart TB
  subgraph Client["Browser Client"]
    Browser["Desktop / Tablet / Mobile Browser"]
  end

  subgraph Prod["Production Edge & Compute (Target Blueprint)"]
    Ingress["TLS Reverse Proxy / LB (Nginx, Caddy, or Cloud ALB) — HTTPS :443"]
    FE["Next.js 16 App Server (:3000) — Proxy /api/*"]
    API1["Express 5 API Instance 1 (:5050)"]
    APIN["Express 5 API Instance N (:5050)"]
    Redis[("Redis (Shared Rate-Limit Store — Future Multi-Replica)")]
    Worker["Async Carrier Sync Worker (Future AI RPA)"]
    DB[("MySQL 8+/26 InnoDB Primary (Private VPC :3306)")]
    Replica[("MySQL Read Replica (Optional Dashboards)")]
  end

  Browser -->|"HTTPS + HttpOnly SameSite Cookie"| Ingress
  Ingress -->|"/* & /api/*"| FE
  FE -->|"Internal HTTP /api/* Rewrite"| API1
  FE -.->|"Load Balanced (when N > 1)"| APIN
  API1 --> DB
  APIN -.-> DB
  API1 -.->|"Future: shared counters"| Redis
  APIN -.->|"Future: shared counters"| Redis
  API1 -.->|"Future: enqueue sync job"| Worker
  Worker -.->|"Update status + sync log"| DB
  DB -.->|"Binlog Replication"| Replica
```

### Local Runtime Topology (Current Verified Setup)
- **Frontend**: `http://localhost:3000` (Next.js `16.5.3` serving SSR/static shell + Turbopack assets, rewriting `/api/:path*` → `BACKEND_INTERNAL_URL` defaulting to `http://127.0.0.1:5050`).
- **Backend**: `http://127.0.0.1:5050` (bound to loopback `HOST=127.0.0.1` so it is not directly exposed on LAN interfaces; note port `5050` avoids conflict with other local services on `:4000`).
- **Database**: MySQL `26.10.0` on `127.0.0.1:3306`, schema `clearport_cha`.

---

## 2. Express 5 Request Processing Pipeline

Middleware order in `backend/src/app.js` is security-critical and executes strictly top-to-bottom:

```mermaid
sequenceDiagram
  autonumber
  participant C as Browser / Proxy
  participant E as Express 5 Pipeline
  participant A as requireAuth + authorizeRoles
  participant V as validateRequest (Zod v4)
  participant S as Controller + Service
  participant M as MySQL Pool (UTC)

  C->>E: HTTP Request (/api/*)
  E->>E: 1. app.disable("x-powered-by"), app.set("etag", false) & trust proxy (prod=1)
  E->>E: 2. attachRequestId (UUID -> X-Request-Id header)
  E->>E: 3. helmet (CSP default-src 'none', DENY frameguard, CORP same-site, HSTS in prod)
  E->>E: 4. cors(corsOptions) (allowlist Origin, credentials: true)
  E->>E: 5. cookieParser()
  E->>E: 6. express.json / urlencoded (100kb strict limit)
  E->>E: 7. Cache-Control: no-store, no-cache, private on /api
  E->>E: 8. csrfOriginMiddleware (Origin / Referer / Sec-Fetch-Site)
  E->>E: 9. requestLoggerMiddleware (morgan, strips query string!)
  E->>E: 10. globalApiLimiter (15m window)
  E->>A: 11. Router match -> requireAuth (JWT + live user_sessions JOIN)
  A->>M: SELECT user_sessions JOIN users WHERE RevokedAt IS NULL AND ExpiresAt > UTC_TIMESTAMP(3)
  M-->>A: Active session + live role + IsActive
  A->>A: 12. authorizeRoles(...) check
  A->>E: 13. mutationLimiter / authLimiter (route-scoped)
  E->>V: 14. validateRequest (params, normalized query, body via .strict())
  V->>S: 15. asyncHandler(controller) -> service (withTransaction)
  S->>M: Parameterized SQL queries
  M-->>S: Rows / Commit
  S-->>C: JSON Envelope { success, message, data, meta? } + X-Request-Id
  Note over E,C: Any error falls through notFoundMiddleware (404) -> errorMiddleware (mapped safe JSON, zero stack/SQL leaks)
```

### Notable Express 5 & Zod v4 Design Choices
- **No wildcard `app.all('*')`:** Uses `app.use(notFoundMiddleware)` directly for Express `5.1.0` compatibility.
- **Read-only `req.query`:** `validateMiddleware.js` copies `req.query` into a clean object (`normalizeQueryObject`), skips prototype-pollution keys (`__proto__`, `constructor`, `prototype`), collapses duplicate array params to the last scalar value, and stores parsed output in `req.validated.query`.
- **Zod v4 APIs:** Uses `z.email()` and `.issues` (not `.errors`), with `.strict()` on every schema to block mass-assignment keys.
- **Safe logging:** `morgan` logs `:request-id :method :safe-path :status :response-time ms` where `:safe-path` strips everything after `?` so sensitive query strings never hit log files. Logging is suppressed in `NODE_ENV=test`.

---

## 3. Authentication, Session & Revocation Architecture

### Login, Token Issuance & Cookie Contract

```mermaid
sequenceDiagram
  autonumber
  participant U as User Browser
  participant FE as Next.js /api Rewrite
  participant Auth as authController / authService
  participant DB as MySQL (users, user_sessions)

  U->>FE: POST /api/auth/login { identifier, password, remember }
  FE->>Auth: Forward request + Origin + User-Agent
  Auth->>DB: SELECT user WHERE (LOWER(Email)=? OR UPPER(EmployeeId)=?) AND DeletedAt IS NULL
  DB-->>Auth: Row or null
  Auth->>Auth: bcrypt.compare(password, row?.PasswordHash || DUMMY_PASSWORD_HASH) [cost 12, timing-safe]
  alt Invalid credentials
    Auth-->>U: 401 INVALID_CREDENTIALS
  else Account disabled (IsActive = 0)
    Auth-->>U: 403 ACCOUNT_DISABLED
  else Valid active user
    Auth->>Auth: Generate UUID sessionId (jti), sign HS256 JWT, compute SHA-256 tokenHash
    Auth->>DB: BEGIN TXN -> UPDATE users.LastLoginDate (preserve UpdatedDate) -> INSERT user_sessions -> COMMIT
    Auth-->>U: 200 OK + Set-Cookie: clearport_session=<jwt>; HttpOnly; SameSite=Lax; Path=/ (+ Max-Age if remember=true, Secure in prod)
  end
```

### Cookie Attributes (`backend/src/config/cookieConfig.js`)

| Attribute | Development | Production | Purpose |
| --- | --- | --- | --- |
| Name | `clearport_session` | `clearport_session` | Single session cookie name |
| `HttpOnly` | `true` | `true` | Blocks `document.cookie` / XSS token theft |
| `Secure` | `false` (`COOKIE_SECURE=false`) | **`true` (enforced by `env.js`)** | HTTPS-only transmission |
| `SameSite` | `lax` | `lax` (or `strict`/`none` w/ `Secure`) | Cross-site cookie send protection |
| `Path` | `/` | `/` | Sent across `/api/*` via rewrite proxy |
| `Domain` | omitted unless set | optional `COOKIE_DOMAIN` | Scoped cleanly to host |
| `Max-Age` | `7d` if `remember=true`, omitted if `false` | `SESSION_REMEMBER_DAYS` if `true`, session cookie if `false` | Remember-me vs browser-session lifetime |

### JWT Claims & Revocation Guarantees
Signed with `HS256`, `issuer: JWT_ISSUER`, `audience: JWT_AUDIENCE`, secret `>= 32` chars (`JWT_ACCESS_SECRET`):
- `sub`: `UserId` (e.g., `USR-001`)
- `employeeId`: `EmployeeId` (e.g., `ADM-001`)
- `role`: `"Admin"` or `"OperationManager"`
- `jti`: `SessionId` (UUID v4)

**Instant Server-Side Revocation Triggers** (no waiting for JWT expiry):
| Trigger | Mechanism | Resulting API Error |
| --- | --- | --- |
| Single logout (`POST /api/auth/logout`) | Sets `RevokedAt`, `IsActive = 0`, `RevokedReason = 'USER_LOGOUT'` (best-effort even on expired token) + clears cookie | `401 SESSION_REVOKED` |
| Logout all devices (`POST /api/auth/logout-all`) | Revokes all active rows for `UserId` (`USER_LOGOUT_ALL`) + clears cookie | `401 SESSION_REVOKED` |
| Admin disables user (`PATCH /api/users/:id`) | `revokeAllUserSessions(..., 'ACCOUNT_DISABLED')` inside same TXN | `401 SESSION_REVOKED` (existing session) / `403 ACCOUNT_DISABLED` (new login) |
| Admin changes role (`PATCH /api/users/:id`) | `revokeAllUserSessions(..., 'ROLE_CHANGED')` inside same TXN + `row.Role !== claims.role` runtime guard | `401 SESSION_REVOKED` / `ROLE_CHANGED` |
| Admin changes `employeeId` or resets password | `revokeAllUserSessions(..., 'PROFILE_SECURITY_UPDATE' / 'PASSWORD_RESET')` | `401 SESSION_REVOKED` |
| Admin deletes user (`DELETE /api/users/:id`) | `revokeAllUserSessions(..., 'ACCOUNT_DELETED')` + soft-delete (`DeletedAt`, `IsActive = 0`) | `401 SESSION_REVOKED` |

> **Self-Protection & Last-Admin Guards:** Admins cannot disable or delete their own active account (`400 SELF_DISABLE_BLOCKED` / `SELF_DELETE_BLOCKED`), and cannot disable, demote, or delete the last active Admin (`400 LAST_ADMIN_GUARD`, protected with `SELECT COUNT(*) ... FOR UPDATE`).

### Public Registration Hardening
- `POST /api/auth/register` **never** grants `Admin` access.
- `authService.js` unconditionally rejects `role === "Admin"` with `403 ADMIN_SELF_REGISTER_DISABLED` and forces `assignedRole = "OperationManager"`.
- `frontend/src/app/register/page.js` and `CHAStoreContext.js` omit all Admin role cards and invite-code fields.

---

## 4. Defense-in-Depth Security Controls

| Control | Implementation | Details |
| --- | --- | --- |
| **Security Headers** | `helmet` (`backend/src/app.js`) | `X-Powered-By` disabled; `etag: false`; `CSP: default-src 'none'; frame-ancestors 'none'`; `X-Frame-Options: DENY`; `X-Content-Type-Options: nosniff`; `CORP: same-site`; `Referrer-Policy: strict-origin-when-cross-origin`; `HSTS` (1 year, `includeSubDomains`) in production |
| **Next.js Security Headers** | `frontend/next.config.mjs` | `poweredByHeader: false`; `X-Content-Type-Options: nosniff`; `X-Frame-Options: DENY`; `Referrer-Policy: strict-origin-when-cross-origin`; `Cross-Origin-Opener-Policy: same-origin`; restrictive `Permissions-Policy`; `CSP` (`frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`); prod `HSTS` |
| **Response Cache Control** | Express middleware on `/api` | `Cache-Control: no-store, no-cache, must-revalidate, private` + `Pragma: no-cache` |
| **CORS Allowlist** | `config/corsConfig.js` | Exact normalized origin matching against `ALLOWED_ORIGINS`; denies unknown origins with `403 CORS_DENIED`; `credentials: true`; exposes `X-Request-Id` |
| **CSRF Defense** | `csrfOriginMiddleware.js` | On `POST`/`PUT`/`PATCH`/`DELETE`: checks `Origin`, falls back to `Referer` origin, denies mismatches with `403 CSRF_BLOCKED`; enforces `Sec-Fetch-Site` ∈ `{same-origin, same-site, none}` when present even on cookie-less login/register mutations (blocks login CSRF; skips `Authorization: Bearer` API clients) |
| **Rate Limiting** | `rateLimitMiddleware.js` | Global `/api`: `300/15m` prod (`1200` dev); Auth `/register`, `/login`: `20/15m` prod (`100` dev); Mutations: `120/5m` prod (`500` dev); returns `429 RATE_LIMITED` with standard headers |
| **Payload Limits** | `express.json` / `urlencoded` | `100kb` max body; strict JSON parsing (`400 INVALID_JSON`, `413 PAYLOAD_TOO_LARGE`) |
| **Password Security** | `passwordUtils.js` | `bcryptjs` cost factor `12`; dummy hash comparison on unknown accounts blocks username-enumeration timing attacks |
| **Token Extraction** | `authMiddleware.js` | Cookie-first (`clearport_session`), optional `Authorization: Bearer <token>` fallback for CLI/API clients |
| **SQL Injection Defense** | `mysql2/promise` | 100% parameterized `?` placeholders; dynamic sort columns strictly whitelisted via `CONTAINER_SORT_MAP`; `multipleStatements: false` on runtime pool |
| **Mass-Assignment Defense** | Zod v4 `.strict()` | Unknown keys rejected with `400 VALIDATION_ERROR` on every endpoint |
| **SSRF / URL Safety** | `utils/urlSafety.js`, `shippingCompanyService.js` | Restricts URLs to `http:` / `https:`, forbids embedded credentials (`user:pass@`), enforces **`blockPrivateHosts: true`** on carrier URL creates/updates (blocking RFC1918, loopback, link-local, metadata `169.254.169.254`, `.local`, `.internal`, IPv6 ULA/mapped private addresses) |
| **Error Handling & Logging Hygiene** | `utils/logger.js`, `utils/appError.js`, `utils/asyncHandler.js`, `errorMiddleware.js`, `userDto.js` | Zero-dependency structured JSON logger redacts sensitive keys/JWTs/Bearer/`clearport_session=`/bcrypt/env secrets and omits stack traces in `production`; `asyncHandler` catches sync throws & async rejections; `res.headersSent` delegates cleanly; maps `URIError`, 6 `body-parser` types, 24 MySQL/network codes, and JWT errors to safe `requestId`-tagged envelopes |
| **Bearer/Cookie Safety in FE** | `frontend/tests/frontend-contracts.test.mjs` | Asserts zero `localStorage`, `sessionStorage`, or unsigned JWTs anywhere in `frontend/src/` |

---

## 5. Complete Role-Based Access Control (RBAC) Matrix

| Route | Public | `OperationManager` | `Admin` | Notes |
| --- | :---: | :---: | :---: | --- |
| `GET /api/health` | Allow | Allow | Allow | DB ping + `automationEnabled` |
| `GET /api/public/overview` | Allow | Allow | Allow | Strictly non-PII aggregates + active carrier names |
| `POST /api/auth/register` | Allow (OM only) | Allow (OM only) | Allow (OM only) | `role: "Admin"` returns `403 ADMIN_SELF_REGISTER_DISABLED` |
| `POST /api/auth/login` | Allow | Allow | Allow | Rate-limited (`authLimiter`); accepts email or `employeeId` |
| `POST /api/auth/logout` | Allow | Allow | Allow | Best-effort revocation + clears cookie |
| `POST /api/auth/logout-all` | `401` | Allow | Allow | Revokes all active sessions for caller |
| `GET /api/auth/session` | Allow | Allow | Allow | Quiet hydration check (`200 { authenticated: false }` when unauth; propagates `503`/`500` on DB/system outages) |
| `GET /api/auth/me` | `401` | Allow | Allow | Returns public user DTO + session timestamps |
| `GET /api/users/*` | `401` | `403` | Allow | Includes `/next-employee-id`, `/`, `/:id` |
| `POST/PATCH/DELETE /api/users/*` | `401` | `403` | Allow | Self & last-Admin protected |
| `GET /api/shipping-companies/*` | `401` | Allow | Allow | Includes SQL `containerCount` |
| `POST/PATCH/DELETE /api/shipping-companies/*` | `401` | `403` | Allow | Delete supports atomic reassignment |
| `GET /api/containers/*` | `401` | Allow | Allow | List + detail (w/ logs, company, delay, `syncJobCount`) |
| `POST/PATCH/DELETE /api/containers/*` | `401` | Allow | `403` | Includes `PATCH /:containerId/status` |
| `GET /api/tracking` | `401` | Allow | Allow | Filterable ledger (`limit <= 500`) |
| `DELETE /api/tracking/:trackingId` | `401` | Allow | `403` | Rolls back container status to latest remaining log |
| `GET /api/dashboard/summary` | `401` | Allow | Allow | Header alerts & recent updates |
| `GET /api/dashboard/admin` | `401` | `403` | Allow | Team, carrier load, sync metrics, trends |
| `GET /api/dashboard/operations` | `401` | Allow | `403` | Status counts, aging buckets, port load, trends |
| `GET /api/carrier-sync/jobs` | `401` | Scoped (`?containerId=`) | Allow (all) | Controller returns `403` if OM omits `containerId` |
| `POST /api/carrier-sync/jobs` | `401` | `501` (when disabled) | `501` (when disabled) | Returns `202` when future AI RPA enabled |
| `DELETE /api/carrier-sync/jobs/:jobId` | `401` | `403` | Allow | Removes sync job log only |

---

## 6. Environment Configuration Reference

Validated fail-fast at startup via Zod v4 in `backend/src/config/env.js`.

| Variable | Type / Constraint | Default | Prod Requirement / Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` \| `test` \| `production` | `development` | Enables `trust proxy = 1`, HSTS, strict rate limits |
| `PORT` | int `1..65535` | `5050` | Loopback API port |
| `HOST` | non-empty string | `127.0.0.1` | Bind address |
| `DB_HOST` | non-empty string | `127.0.0.1` | MySQL host |
| `DB_PORT` | int `1..65535` | `3306` | MySQL port |
| `DB_USER` | non-empty string | *(required)* | Use least-privilege app user in prod |
| `DB_PASSWORD` | string | `""` | Secret (never commit) |
| `DB_NAME` | `/^[A-Za-z0-9_]+$/` | *(required)* | Regex-locked for safe `CREATE DATABASE` |
| `DB_CONNECTION_LIMIT` | int `1..50` | `10` | Pool size per API instance |
| `JWT_ACCESS_SECRET` | string `>= 32` chars | *(required)* | Use 64+ random hex chars in prod |
| `JWT_ISSUER` | non-empty string | `clearport-cha-api` | Verified on every JWT |
| `JWT_AUDIENCE` | non-empty string | `clearport-cha-web` | Verified on every JWT |
| `SESSION_REMEMBER_DAYS` | int `1..30` | `7` | TTL when `remember=true` |
| `SESSION_TAB_HOURS` | int `1..48` | `12` | TTL when `remember=false` |
| `COOKIE_SECURE` | boolean string | `false` | **Startup throws if `false` in `production` or with `SameSite=none`** |
| `COOKIE_SAME_SITE` | `lax` \| `strict` \| `none` | `lax` | Use `lax` for same-origin proxy |
| `COOKIE_DOMAIN` | string | `""` | Optional cookie domain |
| `ALLOWED_ORIGINS` | comma-separated URLs | `http://localhost:3000,http://127.0.0.1:3000` | Exact HTTPS origins in prod |
| `RPA_ENABLED` | boolean string | `false` | Gate for future AI RPA integration |
| `RPA_SERVICE_URL` | string | `""` | Validated w/ `blockPrivateHosts: true` when enabled |
| `RPA_API_KEY` | string | `""` | Sent as `X-API-Key` when enabled |
| `RPA_TIMEOUT_MS` | int `5000..900000` | `300000` | Also governs HTTP `requestTimeout` |
| `SEED_DEFAULT_PASSWORD` | string | dev fallback only | **Required** if running `seed.js` in `production` |
| `BACKEND_INTERNAL_URL` *(frontend)* | URL | `http://127.0.0.1:5050` | Used in `frontend/next.config.mjs` `/api/:path*` rewrite |

> Legacy unused keys (`JWT_ACCESS_TTL`, `ADMIN_INVITE_CODE`) were removed in Phase 10.

---

## 7. Server Timeouts, Error Handling, Shutdown & Future AI RPA Boundary

### HTTP Timeout & Error Resilience (`backend/src/server.js`, `backend/src/config/database.js`)
- `keepAliveTimeout = 65_000 ms` (exceeds common LB idle timeout of 60s to avoid `502` races).
- `headersTimeout = 66_000 ms` (strictly greater than `keepAliveTimeout`).
- `requestTimeout = Math.max(RPA_TIMEOUT_MS + 30_000, 120_000) ms` (default `330_000 ms` / 5.5 min to allow future slow carrier checks).
- `server.on("clientError")` responds cleanly with raw HTTP `400 Bad Request` JSON (`BAD_REQUEST`) instead of hanging sockets on malformed HTTP traffic.
- `database.js` enforces `connectTimeout: 10_000 ms`, logs UTC `SET time_zone = '+00:00'` errors via `logger.error`, retries transient `ER_LOCK_DEADLOCK` / `ER_LOCK_WAIT_TIMEOUT` up to `maxRetries` (clamped `>= 1`), logs rollback failures, and calls `connection.destroy()` on `err.fatal === true` so dead sockets never re-enter the pool.
- `purgeStaleSessions()` runs asynchronously on startup and every `24h` (`.unref()` timer) to keep `user_sessions` bounded.
- `authController.getSession` catches **only** expected operational auth codes (`AUTH_REQUIRED`, `SESSION_EXPIRED`, `INVALID_TOKEN`, `SESSION_REVOKED`, `ACCOUNT_DISABLED`, `ROLE_CHANGED`) and rethrows DB/system failures so outages surface loudly as `503`/`500`.

### Graceful Shutdown
- Traps `SIGINT` and `SIGTERM` with idempotent `shuttingDown` guard (`exitCode = 0`): stops the session purge interval, calls `server.closeIdleConnections?.()`, drains HTTP connections via `server.close()`, closes the MySQL pool via `closeDatabase()`, and exits.
- `unhandledRejection` and `uncaughtException` log structured `fatal` entries via `logger.fatal` and trigger `gracefulShutdown(..., 1)`.
- A bounded **`10_000 ms`** force-exit timer invokes `server.closeAllConnections?.()` and exits `1` if in-flight sockets refuse to drain.

### Future AI RPA Integration Blueprint (`carrierSyncService.js`)
When external AI RPA carrier scraping is provisioned:
1. Prefer **async queue + worker** (returning `202 Accepted` with `JobId` status `'Queued'`) rather than holding HTTP connections open for 300s.
2. Enforce `isSafeHttpUrl(url, { blockPrivateHosts: true })` on **both** `RPA_SERVICE_URL` and carrier `OnlineTrackingUrl` (plus DNS rebinding check at egress proxy).
3. Wrap `fetch` in `AbortController` with `RPA_TIMEOUT_MS`.
4. Atomically update container status via `updateContainerStatus(..., "System")` and insert `carrier_sync_jobs` row with duration, summary, and extracted status.
5. Set `RPA_ENABLED=true` only after configuring upstream TLS, API key rotation, and retry/dead-letter handling.

---

## 8. Production Scaling & Observability Recommendations
- **Multi-replica rate limiting:** Replace default in-memory `express-rate-limit` store with Redis (`rate-limit-redis`).
- **Structured JSON logging & telemetry:** `backend/src/utils/logger.js` emits secret-redacted structured JSON lifecycle/error logs; upgrade path is centralized log shipping (stdout collector), replacing `morgan` plain text access lines with JSON access entries, and adding OpenTelemetry traces.
- **Suggested SLIs/SLOs:**
  - Availability (`/api/health` 200): `>= 99.9%`
  - Read latency p95 (`/api/containers`, `/api/dashboard/*`): `< 250 ms`
  - Mutation latency p95 (excluding bcrypt `/auth/*`): `< 300 ms`
  - Auth login latency p95 (bcrypt cost 12): `< 600 ms`
  - Error rate (`5xx` / total requests): `< 0.5%`
- **Database read scaling:** Push dashboard aggregations down into SQL `GROUP BY` queries (or materialized daily rollups) and route heavy reads to a read replica before exceeding ~50k containers / ~250k tracking rows.
