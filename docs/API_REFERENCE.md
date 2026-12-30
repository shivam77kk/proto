# ClearPort CHA — REST API & Data Contract Reference

Base URL (via Next.js same-origin proxy): **`/api`**  
Direct internal backend URL: **`http://127.0.0.1:5050/api`**

---

## 1. Global Protocol Conventions

### Standard Response Envelopes (`utils/apiResponse.js`)
**Success:**
```json
{
  "success": true,
  "message": "Containers retrieved.",
  "data": [],
  "meta": { "total": 14 }
}
```
*(Note: `meta` is included on list endpoints.)*

**Error:**
```json
{
  "success": false,
  "message": "Human-readable safe error message.",
  "code": "VALIDATION_ERROR",
  "requestId": "4cca5c3d-87b8-45f5-a646-57d696f74e39",
  "details": [{ "field": "email", "message": "Please enter a valid work email address." }]
}
```
*(Note: `requestId` matches the `X-Request-Id` response header on `404`, `429`, `503`, and all `errorMiddleware` responses; `details` is optional, e.g., validation field errors or `{ assignedCount }` on `409 HAS_CONTAINERS`.)*

### Headers & Payload Rules
- Every response includes **`X-Request-Id`** (UUID v4) and **`Cache-Control: no-store, no-cache, must-revalidate, private`**.
- Request bodies are JSON, max **`100kb`**, parsed strictly.
- All Zod v4 schemas enforce **`.strict()`** — unrecognized keys fail with `400 VALIDATION_ERROR`.
- Authentication accepts **`clearport_session` HttpOnly cookie** (primary) or `Authorization: Bearer <token>`.
- Timestamps are emitted as **UTC ISO-8601 strings** (e.g., `"2026-12-22T09:30:00.000Z"`). Empty string `""` or `null` clears nullable `eta`.
- State-changing requests (`POST`/`PUT`/`PATCH`/`DELETE`) must satisfy `csrfOriginMiddleware` (`Origin` / `Referer` allowlist or `Sec-Fetch-Site`).

---

## 2. Endpoint Catalog

### 2.1 Health & Public Overview
| Method | Path | Auth | Limiter | Success | Description |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Global | `200` / `503` | Pings MySQL; returns `{ status, database, automationEnabled, timestamp }` |
| `GET` | `/api/public/overview` | Public | Global | `200` | Strictly non-PII metrics: `{ totalContainers, activeContainers, activeCarriers, onlineCarriers, delayedCount, scheduleHealthPct, totalMilestones, totalSyncJobs, automationEnabled, carrierNames[] }` |

### 2.2 Authentication (`/api/auth`)
| Method | Path | Auth | Limiter | Request Body / Contract | Success |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `authLimiter` | `{ name, employeeId, email, role?, department?, phone?, password, remember? }` — `role: "Admin"` returns **`403 ADMIN_SELF_REGISTER_DISABLED`**; always assigns `"OperationManager"` | `201` + sets cookie + `{ user, session }` |
| `POST` | `/api/auth/login` | Public | `authLimiter` | `{ identifier (email or EmployeeId), password, remember? }` | `200` + sets cookie + `{ user, session }` |
| `POST` | `/api/auth/logout` | Public (best-effort) | Global | Empty; revokes token session if valid & clears cookie | `200` + clears cookie |
| `POST` | `/api/auth/logout-all` | Any Auth | Global | Empty; revokes all active DB sessions for caller | `200` + clears cookie |
| `GET` | `/api/auth/session` | Public | Global | — (quiet hydration check; returns `200 { authenticated: false }` when unauthenticated, propagates DB/system outages as `503`/`500`) | `200` `{ authenticated, user, session }` |
| `GET` | `/api/auth/me` | Any Auth | Global | — | `200` `{ user, session: { issuedAt, expiresAt, remember } }` |

### 2.3 Users Management (`/api/users` — **`Admin` Only**)
| Method | Path | Limiter | Query / Params / Body | Success |
| --- | --- | --- | --- | --- |
| `GET` | `/api/users/next-employee-id` | Global | `?role=Admin\|OperationManager` (default `OperationManager`) | `200` `{ employeeId }` |
| `GET` | `/api/users` | Global | `?search=&role=ALL\|Admin\|OperationManager&active=ALL\|ACTIVE\|INACTIVE` | `200` `user[]` + `meta.total` |
| `GET` | `/api/users/:id` | Global | `id`: `^[A-Za-z0-9_-]{1,30}$` | `200` `user` |
| `POST` | `/api/users` | `mutationLimiter` | `{ name, employeeId, email, role, department?, phone?, password (6..128), isActive? }` | `201` `user` |
| `PATCH` | `/api/users/:id` | `mutationLimiter` | Partial `{ name, employeeId, email, role, department, phone, newPassword, isActive }` (revokes sessions on security change) | `200` `user` |
| `DELETE` | `/api/users/:id` | `mutationLimiter` | Soft-deletes user & revokes all sessions | `200` `{ deletedUser }` |

> Public `user` DTO (`userDto.js`): `{ id, employeeId, name, email, role, department, phone, lastLoginDate, createdBy, createdDate, updatedBy, updatedDate, isActive }` — never emits `PasswordHash`, `DeletedAt`, or `DeletedBy`.

### 2.4 Shipping Companies (`/api/shipping-companies`)
| Method | Path | Auth | Limiter | Query / Params / Body | Success |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/shipping-companies` | Any Auth | Global | `?search=&tracking=ALL\|AVAILABLE\|MANUAL&status=ALL\|Active\|Inactive` | `200` `company[]` (includes SQL `containerCount`) + `meta.total` |
| `GET` | `/api/shipping-companies/:id` | Any Auth | Global | `id`: `^[A-Za-z0-9_-]{1,20}$` | `200` `company` |
| `POST` | `/api/shipping-companies` | `Admin` | `mutationLimiter` | `{ name, onlineTrackingAvailable, onlineTrackingUrl?, status? }` (`onlineTrackingUrl` required HTTP(S) if enabled) | `201` `company` |
| `PATCH` | `/api/shipping-companies/:id` | `Admin` | `mutationLimiter` | Partial `{ name, onlineTrackingAvailable, onlineTrackingUrl, status }` | `200` `company` |
| `DELETE` | `/api/shipping-companies/:id` | `Admin` | `mutationLimiter` | Body `{ reassignToCompanyId?: string \| null }` or Zod-validated query `?reassignToCompanyId=` | `200` `{ deletedCompanyId, deletedCompanyName, reassignedCount }` |

### 2.5 Containers (`/api/containers`)
| Method | Path | Auth | Limiter | Query / Params / Body | Success |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/containers` | Any Auth | Global | `?scope=ALL\|ACTIVE\|DELAYED\|ARCHIVED&status=ALL\|<enum>&companyId=ALL\|<id>&search=&sort=UPDATED_DESC\|ETA_ASC\|ID_ASC` | `200` `container[]` (each includes `company`, `delay`, `syncJobCount`) + `meta.total` |
| `GET` | `/api/containers/:containerId` | Any Auth | Global | `containerId`: uppercased `^[A-Za-z0-9_-]{2,30}$` | `200` `{ container, company, delay, trackingLogs, syncJobCount }` |
| `POST` | `/api/containers` | `OperationManager` | `mutationLimiter` | `{ containerId, sourcePort, destinationPort, eta?, shippingCompanyId, customerName, itemName?, address?, customerPhone?, customerEmail?, status?, initialComment? }` | `201` `{ container, trackingEntry }` |
| `PATCH` | `/api/containers/:containerId` | `OperationManager` | `mutationLimiter` | Partial edit + optional `statusComment` (writes tracking row only if `status` changed; `eta: ""` or `null` clears ETA) | `200` `{ container, statusChanged, trackingEntry }` |
| `PATCH` | `/api/containers/:containerId/status` | `OperationManager` | `mutationLimiter` | `{ newStatus, comment (1..1000), location?, milestoneTitle?, vesselName? }` | `200` `{ container, trackingEntry }` |
| `DELETE` | `/api/containers/:containerId` | `OperationManager` | `mutationLimiter` | Cascades `container_tracking` & `carrier_sync_jobs` | `200` `{ deletedContainerId, removedTracking, removedSyncJobs }` |

### 2.6 Tracking Ledger (`/api/tracking`)
| Method | Path | Auth | Limiter | Query / Params | Success |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/tracking` | Any Auth | Global | `?search=&actor=ALL\|SYSTEM\|OM&status=ALL\|<enum>&containerId=&limit=1..500` (default `200`) | `200` `trackingLog[]` + `meta.total` |
| `DELETE` | `/api/tracking/:trackingId` | `OperationManager` | `mutationLimiter` | Rolls back container status to latest remaining log | `200` `{ deletedTrackingId, containerId, rolledBackTo }` |

### 2.7 Dashboards (`/api/dashboard`)
| Method | Path | Auth | Success Payload Keys |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/summary` | Any Auth | `{ delayedCount, delayedList (top 3), trackableCompanies, recentUpdates (top 5) }` |
| `GET` | `/api/dashboard/admin` | `Admin` | `{ totalUsers, activeUsers, adminCount, omCount, totalCompanies, activeCompanies, trackableCompanies, totalContainers, activeCount, arrivedCount, arrivedDelayedCount, archivedCount, delayedCount, rpaJobCount, syncSuccessRatePct, scheduleHealthPct, autoTrackedUpdates, manualUpdates, liveTrend, carrierLoad, recentCarriers, recentUsers }` |
| `GET` | `/api/dashboard/operations` | `OperationManager` | `{ totalContainers, activeCount, arrivedCount, arrivedDelayedCount, archivedCount, delayedCount, delayedList, statusCounts, agingBuckets, activeCompanies, trackableCompanies, scheduleHealthPct, liveTrend, portWorkload, recentUpdates }` |

### 2.8 Carrier Auto-Sync (`/api/carrier-sync`)
| Method | Path | Auth | Limiter | Query / Params / Body | Success / Status |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/carrier-sync/jobs` | `Admin` (all) / `OperationManager` (requires `?containerId=`) | Global | `?containerId=` | `200` `{ automationEnabled, jobs[] }` + `meta.total` |
| `POST` | `/api/carrier-sync/jobs` | `Admin`, `OperationManager` | `mutationLimiter` | `{ containerId }` | **`501 AUTOMATION_NOT_ENABLED`** while `RPA_ENABLED=false` (`202` when enabled) |
| `DELETE` | `/api/carrier-sync/jobs/:jobId` | `Admin` | `mutationLimiter` | `jobId`: `^[A-Za-z0-9_-]{1,24}$` | `200` `{ deletedJobId }` |

---

## 3. Complete Error Code Registry

| HTTP | Code | Emitted By | Cause |
| --- | --- | --- | --- |
| `400` | `VALIDATION_ERROR` | `validateMiddleware.js` | Zod validation failure or unknown `.strict()` field |
| `400` | `BAD_REQUEST` | `server.js` (`clientError`) | Malformed raw HTTP request rejected cleanly before routing |
| `400` | `INVALID_URI` | `errorMiddleware.js` | Malformed percent-encoding in request URL (`URIError`) |
| `400` | `INVALID_JSON` | `errorMiddleware.js` | Malformed or non-object strict JSON body (`entity.parse.failed` / `SyntaxError`) |
| `400` | `INVALID_REQUEST` / `REQUEST_ABORTED` | `errorMiddleware.js` | Payload verification failure (`entity.verify.failed`) or aborted upload (`request.aborted`) |
| `400` | `SELF_DISABLE_BLOCKED` / `SELF_DELETE_BLOCKED` | `userService.js` | Admin tried disabling/deleting active own account |
| `400` | `LAST_ADMIN_GUARD` | `userService.js` | Would leave zero active Admins |
| `400` | `INVALID_URL` | `shippingCompanyService.js` | Invalid/unsafe or private-host tracking portal URL (`blockPrivateHosts: true`) |
| `400` | `INVALID_REASSIGN_TARGET` | `shippingCompanyService.js` | Reassign target equals carrier being deleted |
| `400` | `INVALID_COMPANY` | `containerService.js` | Referenced `shippingCompanyId` does not exist |
| `400` | `INVALID_REFERENCE` / `VALUE_TOO_LONG` / `MISSING_REQUIRED_FIELD` / `INVALID_VALUE` / `VALUE_OUT_OF_RANGE` | `errorMiddleware.js` | Mapped MySQL constraint, format, range, and truncation errors |
| `401` | `AUTH_REQUIRED` / `SESSION_EXPIRED` / `INVALID_TOKEN` / `SESSION_REVOKED` / `ROLE_CHANGED` | `authMiddleware.js` | Missing, expired, invalid, revoked token, or changed role |
| `401` | `INVALID_CREDENTIALS` | `authService.js` | Wrong email, Employee ID, or password |
| `403` | `ADMIN_SELF_REGISTER_DISABLED` | `authService.js` | Attempted public registration with `role: "Admin"` |
| `403` | `ACCOUNT_DISABLED` | `authService.js` / `authMiddleware.js` | User `IsActive = 0` |
| `403` | `FORBIDDEN` | `roleMiddleware.js` / `carrierSyncController.js` | Insufficient role or OM missing `containerId` filter |
| `403` | `CORS_DENIED` | `corsConfig.js` | Disallowed `Origin` |
| `403` | `CSRF_BLOCKED` | `csrfOriginMiddleware.js` | Cross-origin mutation or bad `Sec-Fetch-Site` |
| `404` | `NOT_FOUND` | `notFoundMiddleware.js` | Unknown route |
| `404` | `USER_NOT_FOUND` / `COMPANY_NOT_FOUND` / `TARGET_COMPANY_NOT_FOUND` / `CONTAINER_NOT_FOUND` / `TRACKING_NOT_FOUND` / `SYNC_JOB_NOT_FOUND` | Services | Entity missing or soft-deleted |
| `409` | `DUPLICATE_USER` / `DUPLICATE_COMPANY` / `DUPLICATE_CONTAINER` / `DUPLICATE_RECORD` | Services / `errorMiddleware.js` | Uniqueness conflict (includes soft-deleted user collisions) |
| `409` | `HAS_CONTAINERS` / `RESOURCE_IN_USE` | `shippingCompanyService.js` / `errorMiddleware.js` | Carrier still has assigned containers (includes `details.assignedCount`) |
| `409` | `CONFLICT_RETRY` | `errorMiddleware.js` | Transient MySQL deadlock (`ER_LOCK_DEADLOCK`) after retries exhausted |
| `413` | `PAYLOAD_TOO_LARGE` | `errorMiddleware.js` | Body exceeds `100kb` (`entity.too.large`) |
| `415` | `UNSUPPORTED_ENCODING` / `UNSUPPORTED_CHARSET` | `errorMiddleware.js` | Unsupported `Content-Encoding` or `charset` |
| `429` | `RATE_LIMITED` | `rateLimitMiddleware.js` | Rate limit window exceeded |
| `501` | `AUTOMATION_NOT_ENABLED` / `AUTOMATION_NOT_CONFIGURED` | `carrierSyncService.js` | AI RPA disabled/unconfigured |
| `503` | `DATABASE_BUSY` | `errorMiddleware.js` | MySQL lock wait timeout (`ER_LOCK_WAIT_TIMEOUT`) |
| `503` | `DATABASE_UNAVAILABLE` | `healthController.js` / `errorMiddleware.js` | MySQL unreachable, connection limit hit, or dropped connection |
| `500` | `INTERNAL_ERROR` | `errorMiddleware.js` | Unhandled server error (safe generic message) |

---

## 4. Frontend-to-Backend Call Map

| Frontend Surface | API Endpoints Called |
| --- | --- |
| App Hydration (`CHAStoreContext`) | `GET /api/auth/session`, `GET /api/public/overview` |
| `/` (Landing Page) | `GET /api/public/overview` (no auth required; zero PII) |
| `/login` | `POST /api/auth/login` → reloads role-scoped workspace |
| `/register` | `POST /api/auth/register` (always sends `role: "OperationManager"`) |
| Workspace Sign Out | `POST /api/auth/logout` |
| `/admin` | `GET /api/dashboard/admin`, `GET /api/dashboard/summary` |
| `/admin/users` | `GET /api/users`, `GET /api/users/next-employee-id`, `POST /api/users`, `PATCH /api/users/:id`, `DELETE /api/users/:id` |
| `/admin/shipping-companies` | `GET /api/shipping-companies`, `POST /api/shipping-companies`, `PATCH /api/shipping-companies/:id`, `DELETE /api/shipping-companies/:id` |
| `/admin/automation` | `GET /api/carrier-sync/jobs`, `POST /api/carrier-sync/jobs`, `DELETE /api/carrier-sync/jobs/:jobId` |
| `/operations` | `GET /api/dashboard/operations`, `GET /api/dashboard/summary` |
| `/operations/containers` | `GET /api/containers`, `GET /api/shipping-companies`, `DELETE /api/containers/:id` |
| `/operations/containers/new` | `POST /api/containers` |
| `/operations/containers/[id]` | `GET /api/containers/:id`, `PATCH /api/containers/:id/status`, `DELETE /api/containers/:id`, `DELETE /api/tracking/:trackingId`, `POST /api/carrier-sync/jobs` |
| `/operations/containers/[id]/edit` | `GET /api/containers/:id`, `PATCH /api/containers/:id` |
| `/operations/tracking` | `GET /api/tracking?limit=300`, `DELETE /api/tracking/:trackingId` |
