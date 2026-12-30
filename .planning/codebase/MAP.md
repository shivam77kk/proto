# Codebase Map — ClearPort CHA Full-Stack Monolith

## Workspace Structure
- `package.json` — Root orchestrator scripts (`dev:backend`, `dev:frontend`, `build`, `lint`, `db:migrate`, `db:seed`, `test:backend`, `test:frontend`, `test`)
- `backend/` — Node.js + Express `5.1.0` + MySQL (`mysql2/promise`) monolith on `127.0.0.1:5050`
- `frontend/` — Next.js `16.5.3` App Router (`cacheComponents: true`, `partialPrefetching: true`, Turbopack) on `localhost:3000` with same-origin `/api/:path*` rewrite proxy -> `http://127.0.0.1:5050/api/:path*`

## Backend Architecture (`backend/src/`)
- `server.js` — Startup DB ping, `purgeStaleSessions()` startup + 24h interval, HTTP long-running timeouts (`requestTimeout >= 330s`), `clientError` raw `400`, bounded `10s` graceful shutdown on `SIGINT`/`SIGTERM`/`unhandledRejection`/`uncaughtException`
- `app.js` — Express 5 security stack (`helmet` w/ `frameguard: deny`, `etag: false`, strict allowlist CORS, `cookieParser`, `100kb` strict JSON limit, `Cache-Control: no-store`, `csrfOriginMiddleware` w/ login-CSRF `Sec-Fetch-Site`, `requestLoggerMiddleware`, `globalApiLimiter`, `notFoundMiddleware`, `errorMiddleware`)
- `config/` — `env.js` (Zod v4 fail-fast, optional `DB_SSL`/`DB_SSL_REJECT_UNAUTHORIZED`), `database.js` (pool enforcing UTC `SET time_zone = '+00:00'`, loopback dev TLS, `connectTimeout: 10s`, `withTransaction` deadlock retry + fatal `destroy()`), `corsConfig.js`, `cookieConfig.js`
- `constants/` — `domainConstants.js`
- `database/` — `migrations/schema.sql` (7 InnoDB tables, ALL with `CreatedBy`, `CreatedDate`, `UpdatedBy`, `UpdatedDate`, `IsActive`), `scripts/migrate.js`, `scripts/seed.js` (idempotent bcrypt cost-12 seed)
- `middlewares/` — `authMiddleware.js` (HS256 JWT + live `user_sessions` DB check), `roleMiddleware.js`, `csrfOriginMiddleware.js`, `validateMiddleware.js` (Express 5 read-only `req.query` safe), `rateLimitMiddleware.js`, `requestLoggerMiddleware.js`, `notFoundMiddleware.js`, `errorMiddleware.js`
- `validators/` — camelCase Zod v4 `.strict()` schemas (`auth` [OperationManager-only self-registration, `adminInviteCode` removed], `user`, `shippingCompany`, `container`, `tracking`, `dashboard`, `carrierSync`)
- `services/` — transactional MySQL business logic (`publicService`, `authService` [blocks `role === "Admin"` with `403 ADMIN_SELF_REGISTER_DISABLED`], `userService` [Admin-only creation & role promotion], `shippingCompanyService`, `containerService`, `trackingService`, `dashboardService`, `carrierSyncService` [stubbed/commented behind `RPA_ENABLED=false`])
- `controllers/` — ALL camelCase (`healthController`, `publicController`, `authController`, `userController`, `shippingCompanyController`, `containerController`, `trackingController`, `dashboardController`, `carrierSyncController`)
- `routes/` — `index.js` + 9 routers under `/api/*` (`/health`, `/public`, `/auth`, `/users`, `/shipping-companies`, `/containers`, `/tracking`, `/dashboard`, `/carrier-sync`)
- `utils/` — `apiResponse`, `appError`, `asyncHandler`, `logger` (zero-dep structured JSON logger w/ secret redaction), `delayUtils`, `idGenerator`, `passwordUtils`, `tokenUtils`, `urlSafety`, `userDto`, `dbMappers`

## MySQL Schema (`clearport_cha`)
- `users` (`5` seeded; soft-delete `DeletedAt`/`DeletedBy` + `IsActive`)
- `user_sessions` (revocable JWT `jti` + SHA-256 `TokenHash`, `RememberMe`, `ExpiresAt`, `RevokedAt`)
- `shipping_companies` (`6` seeded; `OnlineTrackingAvailable`, `OnlineTrackingUrl`, `Status`)
- `containers` (`14` seeded; FK `ShippingCompanyId` `ON DELETE RESTRICT`)
- `container_tracking` (`32` seeded; FK `ContainerId` `ON DELETE CASCADE`)
- `carrier_sync_jobs` (`4` seeded; FK `ContainerId` `ON DELETE CASCADE`, `ShippingCompanyId` `ON DELETE RESTRICT`)
- `clearance_trends` (`6` seeded; live last-week overlay computed on server)

## Frontend Architecture (`frontend/src/`) — ZERO Mock / Seed / Browser-Token Files
- Deleted legacy prototype modules: `src/data/seedData.js`, `src/lib/chaOperations.js`, `src/lib/authSession.js`
- `constants/domainConstants.js` — pure domain enums, quick comments, and human display formatters (`formatStatusLabel`, `formatRoleLabel`)
- `lib/apiClient.js` — same-origin `fetch` wrapper (`credentials: "include"`, zero JS token storage)
- `lib/delay.js` — live `Date.now()` aging bucket calculator
- `context/CHAStoreContext.js` — 100% live MySQL-backed state (`GET /api/auth/session`, `GET /api/public/overview`, role-scoped endpoints, `BroadcastChannel` sync events)
- `17/17` routes built cleanly (including read-only `/admin/containers`); zero mock/seed data, zero unauthenticated demo bypasses, zero hardcoded secrets in `frontend/.next/static/`

## Production Documentation Suite (`docs/`)
- [docs/README.md](../../docs/README.md) — Documentation hub & role-based reading paths
- [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) — Modular monolith design, C4 diagrams & `ADR-001`–`ADR-010`
- [docs/SYSTEM_ARCHITECTURE.md](../../docs/SYSTEM_ARCHITECTURE.md) — Deployment topology, Express 5 middleware pipeline, security, RBAC matrix, env config & AI RPA blueprint
- [docs/DATABASE_ARCHITECTURE.md](../../docs/DATABASE_ARCHITECTURE.md) — MySQL `26.10.0` config, `erDiagram`, 7-table data dictionary, FK matrix & index analysis
- [docs/DATABASE_PIPELINES.md](../../docs/DATABASE_PIPELINES.md) — 9 data pipelines (migrate, seed, sessions, tracking rollback, carrier reassign, live trend overlay, AI RPA, backup/DR, ID concurrency)
- [docs/API_REFERENCE.md](../../docs/API_REFERENCE.md) — Complete REST contracts, Zod `.strict()` rules & error code registry
- [docs/FRONTEND_ARCHITECTURE.md](../../docs/FRONTEND_ARCHITECTURE.md) — Next.js 16 `<Activity>` architecture, 16-route map, responsive breakpoints & accessibility
- [docs/OPERATIONS_AND_PRODUCTION.md](../../docs/OPERATIONS_AND_PRODUCTION.md) — CI/CD, pre-flight checklist, troubleshooting runbook & prioritized hardening backlog

## Automated Test Suites (`27/27` passing)
- `backend/tests/` (`23/23` passing against live MySQL): `api-auth-rbac.test.mjs`, `api-crud.test.mjs`, `api-extended-contracts.test.mjs`, `api-security.test.mjs`, `api-error-handling.test.mjs`
- `frontend/tests/` (`4/4` passing): `frontend-contracts.test.mjs`
