# ClearPort CHA — Full-Stack Monolith Architecture

## 1. Executive Summary
**ClearPort CHA** is a **two-package modular monolith** (`frontend/` + `backend/`) backed by a single **MySQL InnoDB** database (`clearport_cha`). It digitizes daily operations for a Clearing / Custom House Agency (CHA): container tracking, chronological milestone timelines, consignee records, delay aging protection, shipping carrier portal management, and role-isolated team administration.

Design priorities:
- **Zero client-side trust:** No JWTs, session flags, or mock data live in `localStorage`/`sessionStorage`; all auth tokens travel in `HttpOnly` cookies verified against MySQL `user_sessions` on every protected request.
- **Same-origin API boundary:** Next.js proxies `/api/:path*` server-side to the Express backend (`127.0.0.1:5050`), eliminating cross-origin cookie friction while preserving strict CORS + CSRF Origin enforcement.
- **Strong transactional integrity:** Every multi-step state change (user lifecycle + session revocation, container creation + initial tracking log, status update + timeline entry, tracking deletion + status rollback, carrier reassignment + deletion) executes inside a MySQL transaction (`withTransaction`).
- **Safe future extensibility:** External AI RPA carrier portal scraping is cleanly isolated behind `RPA_ENABLED=false` inside `carrierSyncService.js`, returning `501 AUTOMATION_NOT_ENABLED` while preserving live history reads/deletes.

---

## 2. C4 System Context Diagram

```mermaid
flowchart TB
  Visitor["Public Visitor (Unauthenticated)"]
  OM["Operation Manager (Customs Desk)"]
  Admin["Agency Administrator"]

  subgraph System["ClearPort CHA Platform"]
    Web["Next.js 16 Frontend & Proxy (:3000)"]
    API["Express 5 Modular Monolith API (:5050)"]
    DB[("MySQL 26.10.0 clearport_cha (:3306)")]
  end

  RPA["External AI RPA Carrier Sync (Future / Disabled)"]
  Carriers["Ocean Carrier Tracking Portals (MSC, Maersk, CMA CGM, Hapag-Lloyd)"]

  Visitor -->|"HTTPS / Landing, Login, Register"| Web
  OM -->|"HTTPS / Containers, Timelines, Tracking"| Web
  Admin -->|"HTTPS / Users, Carriers, Sync Logs"| Web
  Web -->|"Internal Rewrite /api/* -> :5050"| API
  API -->|"Pooled Parameterized SQL (UTC)"| DB
  API -.->|"Disabled (RPA_ENABLED=false)"| RPA
  RPA -.->|"Future Outbound HTTPS (SSRF-guarded)"| Carriers
  OM -->|"Manual External Portal Link"| Carriers
```

---

## 3. Container & Layered Module Architecture

```mermaid
flowchart LR
  subgraph FE["frontend/ (Next.js 16.5.3)"]
    AppRoutes["App Router Pages (17 routes)"]
    Components["Components (auth, landing, layout, operations, ui)"]
    Context["CHAStoreContext + BroadcastChannel"]
    ApiClient["lib/apiClient.js (credentials: include)"]
    FEConstants["constants/domainConstants.js & lib/delay.js"]
  end

  subgraph BE["backend/ (Express 5.1.0)"]
    Routes["routes/* (9 routers under /api)"]
    MW["middlewares/* (auth, role, csrf, validate, rateLimit, error)"]
    Validators["validators/* (Zod v4 .strict())"]
    Controllers["controllers/* (9 camelCase HTTP adapters)"]
    Services["services/* (8 transactional domain services)"]
    Utils["utils/* (dbMappers, userDto, tokenUtils, passwordUtils, urlSafety, delayUtils, idGenerator)"]
    Config["config/* (env, database, corsConfig, cookieConfig)"]
  end

  DB[("MySQL InnoDB (7 tables)")]

  AppRoutes --> Components
  AppRoutes --> Context
  Components --> Context
  Context --> ApiClient
  Context --> FEConstants
  ApiClient -->|"Same-origin /api/*"| Routes
  Routes --> MW
  MW --> Validators
  Validators --> Controllers
  Controllers --> Services
  Services --> Utils
  Services --> Config
  Config --> DB
```

### Strict Backend Layer Dependency Rules
| Layer | Allowed Dependencies | Forbidden Dependencies |
| --- | --- | --- |
| `routes/` | `controllers/`, `middlewares/`, `validators/` | Direct SQL queries or `services/` |
| `middlewares/` | `config/`, `constants/`, `utils/` | Express routers or `controllers/` |
| `validators/` | `zod`, `constants/`, pure `utils/urlSafety.js` | Database pool or HTTP objects |
| `controllers/` | `services/`, `utils/apiResponse.js`, `utils/asyncHandler.js`, `utils/appError.js`, `config/cookieConfig.js` | Direct SQL (note: `authController.logoutAll` passes `pool` into `revokeAllUserSessions`, and `healthController` calls `pingDatabase()`) |
| `services/` | `config/database.js`, `config/env.js`, `constants/`, `utils/` | `req` / `res` Express objects |
| `utils/` | Standard Node `crypto`/`net`, pure libs (`bcryptjs`, `jsonwebtoken`), `config/env.js` | Express handlers or `services/` |

### Naming Conventions
- **Backend controllers**: Strictly camelCase (`authController.js`, `carrierSyncController.js`, `containerController.js`, `dashboardController.js`, `healthController.js`, `publicController.js`, `shippingCompanyController.js`, `trackingController.js`, `userController.js`).
- **Backend modules**: camelCase files matching domain entities across `routes/`, `validators/`, `services/`, `middlewares/`, `utils/`.
- **MySQL tables**: `snake_case` plural (`users`, `user_sessions`, `shipping_companies`, `containers`, `container_tracking`, `carrier_sync_jobs`, `clearance_trends`).
- **MySQL columns**: `PascalCase` (`UserId`, `ContainerId`, `OnlineTrackingAvailable`, `CreatedDate`).
- **JSON API payloads & JS DTOs**: Strictly `camelCase` (`containerId`, `shippingCompanyId`, `onlineTrackingUrl`, `updatedDate`), transformed exclusively by `utils/dbMappers.js` and `utils/userDto.js`.
- **Frontend components & context**: `PascalCase.js` (`DashboardShell.js`, `ContainerTreeView.js`, `CHAStoreContext.js`); utilities `camelCase.js`.

---

## 4. Domain Model & Role Boundaries

ClearPort CHA models five core business concepts plus two platform support tables:

| Domain Concept | Table | Owner Role | Notes |
| --- | --- | --- | --- |
| **Team Accounts & Access** | `users` | `Admin` | Soft-deleted (`DeletedAt`/`DeletedBy`) to preserve historical audit links |
| **Server-Backed Sessions** | `user_sessions` | System / Auth | Stores SHA-256 `TokenHash`, never plaintext JWT |
| **Shipping Carriers** | `shipping_companies` | `Admin` (write), Both (read) | `OnlineTrackingAvailable` flag + validated `OnlineTrackingUrl` |
| **Container Shipments** | `containers` | `OperationManager` (write), Both (read) | 5 lifecycle stages: `YetToStart`, `InTransit`, `Arrived`, `Delivered`, `Archived` |
| **Milestone Timeline** | `container_tracking` | `OperationManager` (delete/append), Both (read) | Append-only chronological history; deleting latest entry rolls back `containers.Status` |
| **Carrier Sync Logs** | `carrier_sync_jobs` | `Admin` (list all/delete), `OperationManager` (filter by `containerId`) | Persists historical automated check outcomes |
| **Historical Weekly Trends** | `clearance_trends` | System / Seed | 6 weekly baseline rows; final week is overlaid live from MySQL counts on every dashboard read |

---

## 5. Shared Domain Parity (Backend ↔ Frontend)
Two pure domain modules are intentionally mirrored across packages (no shared workspace build step required):
1. **Enums & constants**:
   - `backend/src/constants/domainConstants.js` ↔ `frontend/src/constants/domainConstants.js`
   - Both define `USER_ROLES`, `SHIPPING_COMPANY_STATUSES`, and `CONTAINER_STATUSES` (`YetToStart`, `InTransit`, `Arrived`, `Delivered`, `Archived`).
   - Frontend adds human-friendly display labels (`formatStatusLabel`, `formatRoleLabel`) and `CHA_QUICK_COMMENTS`.
2. **Delay aging calculation**:
   - `backend/src/utils/delayUtils.js` ↔ `frontend/src/lib/delay.js`
   - Exact same 5-bucket logic: `Completed` (`Delivered`/`Archived`), `On Schedule` (`<= 0d` or missing ETA), `1–2 Days Delay` (`warn`), `3–5 Days Delay` (`high`), `6–10 Days Delay` (`critical`), `10+ Days Critical` (`critical`).
   - Server computes authoritative `delay` inside `mapContainerRow` and `loadCoreSnapshot`; frontend never stores stale static delay numbers.

---

## 6. Architecture Decision Records (ADRs)

| ADR | Decision | Context & Rationale | Trade-offs / Follow-Up |
| --- | --- | --- | --- |
| **ADR-001** | **Modular Monolith (`frontend/` + `backend/` + MySQL)** | Simplifies local setup, atomic transactions across containers/tracking/users, and deployment for a single-agency platform without microservice latency or distributed-transaction overhead. | Single failure domain; horizontal scaling requires externalizing rate-limit store & dashboard aggregation. |
| **ADR-002** | **Next.js `/api/:path*` Server-Side Rewrite Proxy** | Keeps browser traffic same-origin (`localhost:3000/api/*` → `127.0.0.1:5050/api/*`), enabling strict `SameSite=Lax` `HttpOnly` session cookies and hiding internal API host/port from clients. | Adds one local hop; align reverse-proxy request timeouts for future long-running RPA syncs. |
| **ADR-003** | **HS256 JWT + `HttpOnly` Cookie + MySQL `user_sessions` Check** | Combines stateless cryptographic validation with **instant server-side revocation** (logout, `logout-all`, disable user, role change, password reset) and protects tokens from XSS reads. | Adds 1 indexed PK/JOIN lookup per authenticated request (sub-millisecond on InnoDB). |
| **ADR-004** | **`OperationManager`-Only Public Self-Registration** | Public `/register` must never grant privileged agency access. `authService.js` unconditionally rejects `role === "Admin"` with `403 ADMIN_SELF_REGISTER_DISABLED`; only existing Admins may create/promote Admins via `/admin/users`. | Legacy `ADMIN_INVITE_CODE` env key remains unused in `env.js` and should be removed in cleanup. |
| **ADR-005** | **Soft-Delete Users, Hard-Delete Containers (Cascade) & Reassign Carriers** | Removing an employee must preserve audit references (`CreatedBy`, `UpdatedBy`), whereas deleting a container cleanly cascades `container_tracking` and `carrier_sync_jobs`. Deleting a carrier enforces `ON DELETE RESTRICT` + atomic reassignment. | Soft-deleted user emails/employee IDs still occupy `UNIQUE` keys; explicit conflict messaging guides Admins. |
| **ADR-006** | **Enforce UTC Session Timezone on MySQL Pool** | Host OS runs `IST (+05:30)` (`@@global.time_zone = 'SYSTEM'`), while JS writes ISO UTC datetimes. Setting `SET time_zone = '+00:00'` per connection ensures `UTC_TIMESTAMP(3)` and `CURRENT_TIMESTAMP(3)` match JS writes cleanly. | Frontend formats timestamps in user locale via `toLocaleString("en-GB")` / `toDatetimeLocalValue`. |
| **ADR-007** | **Keep AI RPA Integration Disabled Behind `RPA_ENABLED=false`** | External AI RPA scraper service is not provisioned yet. Keeping the template commented out in `carrierSyncService.js` prevents broken outbound calls and returns explicit `501 AUTOMATION_NOT_ENABLED`. | Frontend reads `automationEnabled` dynamically to keep UI banners and buttons truthful. |
| **ADR-008** | **Dedicated Non-PII `GET /api/public/overview`** | The landing page `/` displays real live MySQL counts and active carrier names without exposing customer names, emails, phones, addresses, container IDs, or user accounts. | Adds one lightweight unauthenticated aggregate query on initial hydration. |
| **ADR-009** | **Next.js 16 `cacheComponents` & `<Activity>`-Safe State** | Routes stay mounted/hidden under Next.js 16 `<Activity>`. Auth redirect states, action dropdowns, and detail loading states must be derived from live props/keys rather than sticky `useState` flags. | Prevents stale spinners after logout and stale dropdown values after rollback. |
| **ADR-010** | **Zod v4 `.strict()` Validation Everywhere** | Rejects unknown/injected keys (`mass assignment`) at the API boundary before controllers/services execute, and collapses duplicate query parameters safely under Express 5's read-only `req.query`. | Requires updating validators whenever legitimate new fields are added. |

---

## Related Docs
- [`SYSTEM_ARCHITECTURE.md`](./SYSTEM_ARCHITECTURE.md) — runtime flow, security, deployment topology, RBAC
- [`DATABASE_ARCHITECTURE.md`](./DATABASE_ARCHITECTURE.md) — ER diagram, columns, FKs, indexes
- [`DATABASE_PIPELINES.md`](./DATABASE_PIPELINES.md) — transactional pipelines & recovery runbook
- [`FRONTEND_ARCHITECTURE.md`](./FRONTEND_ARCHITECTURE.md) — UI architecture & responsiveness
