# ClearPort CHA — Production Operations, Testing & Hardening Runbook

---

## 1. CI/CD Build & Release Pipeline

```mermaid
flowchart LR
  Commit["PR / Release Branch"] --> Install["npm ci (backend/ & frontend/)"]
  Install --> Lint["npm run lint (ESLint 0 errors)"]
  Lint --> FETest["npm run test:frontend (4/4 contract & hygiene tests)"]
  FETest --> BETest["npm run test:backend (23/23 live MySQL integration, security & error-handling tests)"]
  BETest --> Build["npm run build (Next.js 16 Turbopack — 17 routes)"]
  Build --> Scan["Static bundle scan (0 secrets/mocks in frontend/.next/static/)"]
  Scan --> Migrate["Run versioned DB migration (backup first!)"]
  Migrate --> Deploy["Rolling start: API (:5050) -> Web (:3000)"]
  Deploy --> Smoke["Smoke check: /api/health (200), /api/public/overview (200), /api/auth/register Admin (403)"]
```

---

## 2. Automated Verification Matrix

| Suite | Command | Count | Coverage |
| --- | --- | --- | --- |
| **Backend Auth & RBAC** (`api-auth-rbac.test.mjs`) | `npm run test:backend` | Included in 23 | Health check, unauthenticated `401` across all protected routes, `ADMIN_SELF_REGISTER_DISABLED`, `OperationManager` registration + `HttpOnly` cookie, duplicate collision, email/`employeeId` login, `remember=false` omits `Max-Age`, disabled login `403`, Admin vs OM RBAC isolation |
| **Backend CRUD & Lifecycle** (`api-crud.test.mjs`) | `npm run test:backend` | Included in 23 | Shipping company URL validation + atomic reassign-and-delete (`409 HAS_CONTAINERS` → `200`), container create/edit/ETA clear/status update/tracking rollback/cascade delete, `501 AUTOMATION_NOT_ENABLED`, self & last-Admin guards |
| **Backend Extended Contracts** (`api-extended-contracts.test.mjs`) | `npm run test:backend` | Included in 23 | `GET /api/public/overview` zero-PII check, `logout-all` / password reset / role change instant DB session revocation, soft-deleted user collision error, UTC pool timezone & exact SQL `containerCount`, invalid FK rejection, `activeCompanies` parity, exact `trackingCount`/`syncJobCount`, `LIKE` escaping, inactive carrier guard, IPv4-mapped IPv6 SSRF |
| **Backend Security** (`api-security.test.mjs`) | `npm run test:backend` | Included in 23 | Helmet headers (`X-Frame-Options: DENY`, `nosniff`, `no-store`), CORS `CORS_DENIED`, cross-origin `Referer` `CSRF_BLOCKED`, malformed JSON `400`, `404`, Zod `.strict()` mass assignment, SQLi attempts, zero leaked secrets, SSRF `urlSafety` |
| **Backend Error Handling** (`api-error-handling.test.mjs`) | `npm run test:backend` | Included in 23 | `AppError` clamping/cause, `asyncHandler` sync throws + rejections, `logger` redaction, `errorMiddleware` matrix (`headersSent`, `URIError`, 6 body-parser types, 18 MySQL/network codes, JWT, 500 non-leakage), HTTP `404`/`400`/`413` `requestId`, `GET /api/auth/session` `503` DB-outage propagation, `withTransaction` deadlock retry + fatal `destroy()` |
| **Frontend Contracts** (`frontend-contracts.test.mjs`) | `npm run test:frontend` | `4/4` | Pure enums/display labels, live `Date.now()` delay buckets, formatter/query safety, zero mock/seed files, zero `localStorage`/`sessionStorage`, zero `adminInviteCode`/`id: "Admin"` in `/register`, zero leaked developer jargon |
| **Lint & Build** | `npm run lint && npm run build` | `17/17` routes | ESLint (`0` errors/warnings) + Turbopack production build |

---

## 3. Production Pre-Flight Security Checklist

- [ ] `NODE_ENV=production` and `COOKIE_SECURE=true` (behind HTTPS TLS ingress).
- [ ] `JWT_ACCESS_SECRET` replaced with a fresh 64+ character CSPRNG hex string (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
- [ ] Dedicated least-privilege MySQL app user (`SELECT, INSERT, UPDATE, DELETE` only on `clearport_cha`; DDL separated to migration user).
- [ ] `ALLOWED_ORIGINS` set strictly to exact HTTPS frontend domain(s) (no wildcards, no `localhost`).
- [ ] `BACKEND_INTERNAL_URL` points to private internal API address/LB; port `5050` NOT exposed publicly.
- [ ] `RPA_ENABLED=false` unless external AI RPA endpoint, TLS, API key, and async worker are fully provisioned.
- [ ] Automated daily `mysqldump` + binary log PITR enabled and restore drill verified.
- [ ] Scheduled daily purge of expired/revoked `user_sessions` configured.
- [ ] First production Admin seeded via secure one-time script (never via public `/register`, which is locked to `OperationManager`).

---

## 4. Operational Troubleshooting Runbook

| Symptom | Likely Cause | Diagnostic / Resolution |
| --- | --- | --- |
| Backend fails startup: `EADDRINUSE` | Another process holds port `5050` | Check `lsof -i :5050` and adjust `PORT` + `BACKEND_INTERNAL_URL` if needed |
| Backend fails startup: `Invalid environment configuration` | Missing/invalid var in `backend/.env` | Compare against `backend/.env.example`; confirm `JWT_ACCESS_SECRET >= 32` chars and `COOKIE_SECURE=true` in prod |
| `503 DATABASE_UNAVAILABLE` | MySQL down or wrong credentials | Verify MySQL service & `DB_HOST`/`DB_PORT`/`DB_USER`/`DB_PASSWORD`/`DB_NAME`; run `GET /api/health` |
| `403 CORS_DENIED` or `403 CSRF_BLOCKED` | Browser `Origin` not listed in `ALLOWED_ORIGINS` | Add exact scheme + host + port to `ALLOWED_ORIGINS` and restart backend |
| `401 SESSION_REVOKED` / `ROLE_CHANGED` | Admin disabled user, changed role, reset password, or `logout-all` fired | Expected security behavior — user must sign in again |
| Login shows `Invalid email, Employee ID, or password` | Wrong casing (`ClearPort` vs `clearport`), trailing space, or disabled account (`OM-098` returns `403`) | Check password with eye icon; verify `IsActive = 1` & `DeletedAt IS NULL` in `users` |
| Old `/register` UI still appears after deploy | Browser tab cached stale bundle before rebuild | Hard refresh (`Cmd+Shift+R` / `Ctrl+Shift+R`) and ensure Next.js server was restarted after `npm run build` |
| `501 AUTOMATION_NOT_ENABLED` on Auto-Sync | Intentional while `RPA_ENABLED=false` | Expected until external AI RPA service is provisioned; log status manually in Operations |
| Timestamps appear shifted by host timezone | Raw SQL queried outside app pool | Remember host OS may run `SYSTEM` TZ (`IST +05:30`); pool enforces `SET time_zone = '+00:00'` |

---

## 5. Production Hardening Status (Open Backlog & Resolved Items)

### Remaining Open Backlog
| Priority | Area | Observed In | Recommended Fix |
| --- | --- | --- | --- |
| **High** | Multi-replica rate limiting | `backend/src/middlewares/rateLimitMiddleware.js` | Configure Redis store (`rate-limit-redis`) before running `>1` backend instance |
| **Medium** | Dashboard full-table aggregation scaling | `backend/src/services/dashboardService.js` (`loadCoreSnapshot`) | Push status/aging/carrier counts into SQL `GROUP BY` + add nightly rollup for `clearance_trends` |
| **Low** | Node ESM test warning in frontend | `frontend/package.json` | Add `"type": "module"` (verify Next.js/ESLint config compatibility) to silence `MODULE_TYPELESS_PACKAGE_JSON` warning |
| **Low** | Ultra-narrow / wide laptop viewport sweep | Frontend UI | Optional DOM-geometry audit at `360×800` and `1366×768` |

### Resolved in Phases 10–11
| Area | Resolution |
| --- | --- |
| Concurrent ID sequence locking | `idGenerator.js` uses `FOR UPDATE` locking + `database.js` deadlock retry (`maxRetries = 3`) |
| Scheduled session cleanup | `purgeStaleSessions()` runs on startup and every `24h` in `server.js` |
| Private-host SSRF guard | `shippingCompanyService.js` passes `{ blockPrivateHosts: true }` to `isSafeHttpUrl` on create/update |
| Missing tracking date index | Added `idx_tracking_updated_date (UpdatedDate DESC, TrackingId DESC)` to live MySQL & `schema.sql` |
| `DELETE` query param Zod validation | `shippingCompanyController.js` reads Zod-validated `req.validated.query?.reassignToCompanyId` |
| Structured logging & error resilience | Added secret-redacting JSON `utils/logger.js`, `requestId` in all error responses, `res.headersSent` guard, 24 MySQL/network + 6 body-parser + `URIError` mappings, `clientError` `400`, bounded `10s` graceful shutdown, fatal socket `destroy()`, and `GET /api/auth/session` DB-outage propagation |
| Dead deps / legacy config | Removed `hpp`, `ADMIN_INVITE_CODE`, `JWT_ACCESS_TTL`, and `safeEqualStrings` |
| Default initial tracking note | `containerService.js` formats `STATUS_LABELS[payload.status]` instead of raw enum string |
| Quiet hydration & Next.js headers | Added `GET /api/auth/session`, `etag: false`, Next.js `headers()` + `poweredByHeader: false`, and login-CSRF `Sec-Fetch-Site` check |
