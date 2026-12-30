# ClearPort CHA — Production Database & Data Pipelines

This guide documents all **9 operational and target-production database pipelines** in ClearPort CHA, including transactional boundaries, row locking, UTC semantics, live aggregation overlays, rollback mechanics, backup/PITR recovery, and concurrency hardening.

---

## Pipeline Index

1. [Schema Migration Pipeline (`migrate.js`)](#1-schema-migration-pipeline)
2. [Idempotent Seed Pipeline (`seed.js`)](#2-idempotent-seed-pipeline)
3. [Authentication & Session Lifecycle Pipeline](#3-authentication--session-lifecycle-pipeline)
4. [Container Lifecycle & Milestone Rollback Pipeline](#4-container-lifecycle--milestone-rollback-pipeline)
5. [Shipping Company Reassign-and-Delete Pipeline](#5-shipping-company-reassign-and-delete-pipeline)
6. [Dashboard Aggregation & Live Trend Overlay Pipeline](#6-dashboard-aggregation--live-trend-overlay-pipeline)
7. [Automated Carrier Sync / AI RPA Ingestion Pipeline (Future Target)](#7-automated-carrier-sync--ai-rpa-ingestion-pipeline-future-target)
8. [Data Retention, Archival, Backup & Disaster Recovery Runbook](#8-data-retention-archival-backup--disaster-recovery-runbook)
9. [ID Generation & Concurrency Hardening Pipeline](#9-id-generation--concurrency-hardening-pipeline)

---

## 1. Schema Migration Pipeline

**Source:** [`backend/src/database/scripts/migrate.js`](../backend/src/database/scripts/migrate.js) + [`schema.sql`](../backend/src/database/migrations/schema.sql)

```mermaid
flowchart LR
  Env["env.js (Zod validates DB_NAME regex)"] --> Conn["Dedicated mysql2 connection (multipleStatements: true, timezone: 'Z')"]
  Conn --> CreateDB["CREATE DATABASE IF NOT EXISTS clearport_cha utf8mb4_unicode_ci"]
  CreateDB --> UseDB["USE clearport_cha"]
  UseDB --> DDL["Execute schema.sql (7 CREATE TABLE IF NOT EXISTS)"]
  DDL --> Verify["SHOW TABLES + log count"]
  Verify --> Close["connection.end()"]
```

- **Isolation:** Unlike the runtime pool (`multipleStatements: false`), `migrate.js` opens a short-lived dedicated connection solely for DDL execution and closes it in `finally`.
- **Idempotency:** Safe to re-run repeatedly; never drops tables or overwrites data.
- **Production Upgrade Path (Recommended):** Adopt versioned incremental migrations (`schema_migrations` table + expand-contract pattern) using a migration tool (e.g., Flyway, Liquibase, Knex, or Prisma Migrate) with separate DDL privileges from the runtime app user. Always add nullable columns/indexes before backfilling, then enforce `NOT NULL` in a follow-up deploy.

---

## 2. Idempotent Seed Pipeline

**Source:** [`backend/src/database/scripts/seed.js`](../backend/src/database/scripts/seed.js)

```mermaid
flowchart LR
  Pwd["Read SEED_DEFAULT_PASSWORD (required in prod)"] --> Hash["bcrypt.hash(pwd, 12) once"]
  Hash --> Txn["withTransaction(conn)"]
  Txn --> T1["1. users (5 rows, ON DUPLICATE KEY NO-OP)"]
  T1 --> T2["2. shipping_companies (6 rows)"]
  T2 --> T3["3. containers (14 rows)"]
  T3 --> T4["4. container_tracking (32 rows)"]
  T4 --> T5["5. carrier_sync_jobs (4 rows)"]
  T5 --> T6["6. clearance_trends (6 rows)"]
  T6 --> Commit["COMMIT (or ROLLBACK on error)"]
```

- **Ordering respects Foreign Keys:** Parent tables (`users`, `shipping_companies`) insert before child tables (`containers`, `container_tracking`, `carrier_sync_jobs`).
- **True Idempotency:** Every statement uses `ON DUPLICATE KEY UPDATE <PK> = <PK>` so running `npm run db:seed` twice creates zero duplicates and never overwrites live edited rows.
- **Production Guard:** Throws immediately if `NODE_ENV === "production"` and `SEED_DEFAULT_PASSWORD` is unset.

---

## 3. Authentication & Session Lifecycle Pipeline

**Sources:** `authService.js`, `userService.js`, `authMiddleware.js`, `tokenUtils.js`

```mermaid
stateDiagram-v2
  [*] --> Active : "login / register (INSERT user_sessions)"
  Active --> Active : "requireAuth (TokenHash match + ExpiresAt > UTC_TIMESTAMP(3))"
  Active --> RevokedLogout : "POST /auth/logout (USER_LOGOUT)"
  Active --> RevokedLogoutAll : "POST /auth/logout-all (USER_LOGOUT_ALL)"
  Active --> RevokedSecurity : "Admin disables, changes role/empId, resets pwd, or deletes user"
  Active --> Expired : "ExpiresAt <= UTC_TIMESTAMP(3)"
  RevokedLogout --> Purged : "Scheduled cleanup job (recommended)"
  RevokedLogoutAll --> Purged : "Scheduled cleanup job (recommended)"
  RevokedSecurity --> Purged : "Scheduled cleanup job (recommended)"
  Expired --> Purged : "Scheduled cleanup job (recommended)"
```

### Exact Writes Per Security Event
- **Register (`POST /api/auth/register`):** Rejects `role === "Admin"` (`403 ADMIN_SELF_REGISTER_DISABLED`) → hashes password (`bcrypt` cost 12) → checks duplicate email/`EmployeeId` including soft-deleted rows (returns explicit removed-account conflict message) → inserts `users` (`Role = 'OperationManager'`) → inserts `user_sessions` (UUID `SessionId`, SHA-256 `TokenHash`, `RememberMe`, UTC `ExpiresAt`) inside **one transaction**.
- **Login (`POST /api/auth/login`):** Matches `LOWER(Email)` or `UPPER(EmployeeId)` with `DeletedAt IS NULL` → always runs `bcrypt.compare` (dummy hash if user missing) → rejects `IsActive = 0` (`403 ACCOUNT_DISABLED`) → updates `LastLoginDate` with `UpdatedDate = UpdatedDate` (prevents spurious audit-timestamp churn) → inserts `user_sessions` inside **one transaction**.
- **Admin Security Update (`PATCH /api/users/:id`):** Locks target row `FOR UPDATE`, validates `SELF_DISABLE_BLOCKED` and `LAST_ADMIN_GUARD` (`SELECT COUNT(*) ... FOR UPDATE`), updates user, and atomically calls `revokeAllUserSessions` whenever `isActive` becomes `false`, `role` changes, `employeeId` changes, or `newPassword` is provided.
- **Admin Soft-Delete (`DELETE /api/users/:id`):** Locks row `FOR UPDATE`, runs self/last-Admin guards, revokes all active sessions (`ACCOUNT_DELETED`), sets `IsActive = 0`, `DeletedAt`, `DeletedBy` — keeping historical `CreatedBy`/`UpdatedBy` references intact.

### Recommended Session Purge SQL (Schedule Daily via Cron/Event)
```sql
-- Batch-safe cleanup of sessions expired or revoked more than 30 days ago
DELETE FROM user_sessions
WHERE (RevokedAt IS NOT NULL AND RevokedAt < UTC_TIMESTAMP(3) - INTERVAL 30 DAY)
   OR (ExpiresAt < UTC_TIMESTAMP(3) - INTERVAL 30 DAY)
LIMIT 5000;
```

---

## 4. Container Lifecycle & Milestone Rollback Pipeline

**Sources:** `containerService.js`, `trackingService.js`

```mermaid
sequenceDiagram
  autonumber
  participant OM as Operation Manager
  participant API as containerService / trackingService
  participant DB as MySQL InnoDB

  Note over OM,DB: A. Create Container (Atomic)
  OM->>API: POST /api/containers
  API->>DB: BEGIN TXN -> Check duplicate ContainerId & FK ShippingCompanyId
  API->>DB: INSERT containers (ETA UTC or NULL)
  API->>DB: Generate TRK-xxxx -> INSERT container_tracking (OldStatus=NULL)
  API->>DB: COMMIT -> Return container + trackingEntry

  Note over OM,DB: B. Status Transition (Atomic)
  OM->>API: PATCH /api/containers/:id/status { newStatus, comment, ... }
  API->>DB: BEGIN TXN -> SELECT container FOR UPDATE
  API->>DB: UPDATE containers SET Status=?, UpdatedBy=?, UpdatedDate=?
  API->>DB: Generate TRK-xxxx -> INSERT container_tracking (OldStatus=prev, NewStatus=new)
  API->>DB: COMMIT -> Return updated container + trackingEntry

  Note over OM,DB: C. Delete Tracking Entry + Status Rollback (Atomic)
  OM->>API: DELETE /api/tracking/:trackingId
  API->>DB: BEGIN TXN -> SELECT target FOR UPDATE -> DELETE row
  API->>DB: SELECT NewStatus, UpdatedBy, UpdatedDate FROM container_tracking WHERE ContainerId=? ORDER BY UpdatedDate DESC, TrackingId DESC LIMIT 1
  alt At least 1 remaining log
    API->>DB: UPDATE containers SET Status=latest.NewStatus, UpdatedBy=latest.UpdatedBy, UpdatedDate=latest.UpdatedDate
  end
  API->>DB: COMMIT -> Return { deletedTrackingId, containerId, rolledBackTo }

  Note over OM,DB: D. Delete Container (Cascade)
  OM->>API: DELETE /api/containers/:id
  API->>DB: BEGIN TXN -> SELECT FOR UPDATE -> COUNT tracking & sync jobs
  API->>DB: DELETE FROM containers (FK ON DELETE CASCADE removes child tracking & sync logs)
  API->>DB: COMMIT -> Return { deletedContainerId, removedTracking, removedSyncJobs }
```

### Container Edit Nuance (`PATCH /api/containers/:id`)
- Explicitly sending `eta: ""` or `eta: null` clears `containers.Eta` to `NULL` (displaying `No ETA` in the UI).
- A new `container_tracking` row is inserted **only if** `nextStatus !== existing.Status`. Pure metadata edits (cargo, phone, ETA, carrier) preserve the existing milestone history cleanly.
- If `DELETE /api/tracking/:trackingId` removes the **only** tracking log for a container, `containers.Status` stays unchanged and `rolledBackTo` is `null`.

---

## 5. Shipping Company Reassign-and-Delete Pipeline

**Source:** `shippingCompanyService.js`

```mermaid
sequenceDiagram
  autonumber
  participant Admin as Admin
  participant Svc as shippingCompanyService
  participant DB as MySQL InnoDB

  Admin->>Svc: DELETE /api/shipping-companies/:id { reassignToCompanyId? }
  Svc->>DB: BEGIN TXN
  Svc->>DB: SELECT company FOR UPDATE (404 if missing)
  Svc->>DB: SELECT COUNT(*) FROM containers WHERE ShippingCompanyId=? FOR UPDATE
  alt assignedCount > 0 AND no reassignToCompanyId
    Svc-->>Admin: ROLLBACK + 409 HAS_CONTAINERS { assignedCount }
  else reassignToCompanyId provided
    Svc->>DB: Verify target != source (400) & target exists FOR UPDATE (404)
    Svc->>DB: UPDATE containers SET ShippingCompanyId=target, UpdatedBy=?, UpdatedDate=?
    Svc->>DB: UPDATE carrier_sync_jobs SET ShippingCompanyId=target, UpdatedBy=?, UpdatedDate=?
  else assignedCount == 0 AND no target
    Svc->>DB: DELETE FROM carrier_sync_jobs WHERE ShippingCompanyId=? (prevent FK RESTRICT fail)
  end
  Svc->>DB: DELETE FROM shipping_companies WHERE CompanyId=?
  Svc->>DB: COMMIT -> Return { deletedCompanyId, deletedCompanyName, reassignedCount }
```

This satisfies both `fk_containers_company` (`ON DELETE RESTRICT`) and `fk_sync_jobs_company` (`ON DELETE RESTRICT`) atomically — zero orphaned containers or sync logs are ever possible.

---

## 6. Dashboard Aggregation & Live Trend Overlay Pipeline

**Sources:** `dashboardService.js`, `publicService.js`

```mermaid
flowchart TB
  subgraph Parallel["6 Parallel Reads (Promise.all)"]
    Q1["containers INNER JOIN shipping_companies"]
    Q2["shipping_companies LEFT JOIN containers GROUP BY CompanyId"]
    Q3["container_tracking ORDER BY UpdatedDate DESC"]
    Q4["carrier_sync_jobs (JobId, JobStatus)"]
    Q5["clearance_trends ORDER BY SortOrder ASC"]
    Q6["users WHERE DeletedAt IS NULL"]
  end

  Q1 & Q2 & Q3 & Q4 & Q5 & Q6 --> Compute["loadCoreSnapshot(nowMs)"]
  Compute --> Delay["Classify active non-Archived containers via getDelayInfo()"]
  Delay --> Buckets["Aging Buckets (On Schedule, 1-2d, 3-5d, 6-10d, 10+d) + Schedule Health %"]
  Compute --> Counts["Status Counts, Auto (UpdatedBy='System') vs Manual Splits, Port Workload Map, Carrier Load"]
  Counts & Buckets & Q5 --> Overlay["Overlay FINAL week of clearance_trends with live MySQL totals"]

  Overlay --> AdminAPI["GET /api/dashboard/admin (Admin only — team, carrierLoad, sync, trends)"]
  Overlay --> OpsAPI["GET /api/dashboard/operations (OM only — statusCounts, agingBuckets, portWorkload, delayedList, trends)"]
  Overlay --> SumAPI["GET /api/dashboard/summary (Both — header alerts + top 5 updates)"]

  subgraph Public["Unauthenticated Landing Pipeline"]
    PubQ["4 Parallel Queries (Status+Eta, Active CompanyName+Flag, COUNT tracking, COUNT sync)"] --> PubOut["GET /api/public/overview (ZERO PII!)"]
  end
```

### Exact Live Formulas
- **`scheduleHealthPct`** = `round(((onScheduleActive + deliveredCount) / activeCount) * 100)` (`100` if `activeCount === 0`).
- **`syncSuccessRatePct`** = `round((completedSyncs / totalSyncJobs) * 100)` (`100` if `totalSyncJobs === 0`).
- **Final week overlay in `liveTrend`:**
  - `cleared = Delivered + Archived`
  - `inTransit = InTransit`
  - `delayed = delayedList.length`
  - `autoSynced = count(tracking where UpdatedBy === 'System')`
  - `manual = tracking.length - autoSynced`

### Production Scale Optimization Plan (When >50k Containers)
Replace full-table reads inside `loadCoreSnapshot` with SQL pushdown queries:
1. `SELECT Status, COUNT(*) FROM containers GROUP BY Status`
2. SQL `CASE` delay-bucket aggregation using `TIMESTAMPDIFF(DAY, Eta, UTC_TIMESTAMP(3))`
3. `LIMIT 8` on `container_tracking` for `recentUpdates` and `LIMIT 25` on delayed priority queue
4. Nightly rollup job writing completed weekly snapshots into `clearance_trends` (so trends advance automatically past `W2 Dec`).

---

## 7. Automated Carrier Sync / AI RPA Ingestion Pipeline (Future Target)

Currently gated behind `RPA_ENABLED=false` (`501 AUTOMATION_NOT_ENABLED`). Target production pipeline:

```mermaid
flowchart LR
  Trigger["POST /api/carrier-sync/jobs"] --> Enqueue["Validate Carrier Active + OnlineTrackingAvailable + SSRF Guard"]
  Enqueue --> InsertQ["INSERT carrier_sync_jobs (JobStatus='Queued') -> Return 202"]
  InsertQ --> Queue["Durable Queue (BullMQ / SQS / Redis Streams)"]
  Queue --> Worker["Isolated Worker (Headless/AI RPA)"]
  Worker --> Fetch["HTTPS Check w/ Timeout & Egress Proxy (Block Private IPs)"]
  Fetch --> Txn["MySQL TXN: updateContainerStatus('System') + UPDATE carrier_sync_jobs ('Completed'/'Failed', DurationSec, Summary)"]
  Fetch -.->|"Transient error / backoff"| DLQ["Retry Queue -> Dead-Letter Queue"]
```

Key design invariants when activated:
- **Idempotency key:** `(ContainerId, ExtractedStatus, MilestoneTimestamp)` prevents duplicate milestone rows on worker retries.
- **No long-held web threads:** Move from synchronous `fetch` inside the request lifecycle to async job polling / SSE status updates.
- **SSRF protection:** Apply `blockPrivateHosts: true` plus DNS resolution validation before every outbound request.

---

## 8. Data Retention, Archival, Backup & Disaster Recovery Runbook

### Retention Policy (Recommended Production Baseline)
| Table | Retention Strategy | Action |
| --- | --- | --- |
| `user_sessions` | 30 days post-revocation/expiry | Daily batched `DELETE ... LIMIT 5000` |
| `containers` (`Archived`) | 7 years (customs compliance) | Keep in primary or move to cold archive partition/table after 2 years |
| `container_tracking` | Follows parent `containers` | Cascade on container purge; export CSV/JSON before archival purge |
| `carrier_sync_jobs` | 180–365 days | Scheduled prune of old Completed/Failed logs older than retention window |
| `users` (`DeletedAt IS NOT NULL`) | Permanent (audit attribution) | Anonymize PII if GDPR/DPDP erasure requested while keeping `EmployeeId` stub |
| `clearance_trends` | Permanent | Low row count (52 rows/year) |

### Backup & Point-in-Time Recovery (PITR)
- **Logical daily backups:** `mysqldump --single-transaction --routines --triggers --set-gtid-purged=OFF --default-character-set=utf8mb4 clearport_cha | gzip > clearport_YYYYMMDD.sql.gz` (encrypted at rest, shipped off-host).
- **Binary log PITR:** Enable MySQL binary logging (`log_bin`, `binlog_format=ROW`, `binlog_expire_logs_seconds=604800` / 7 days) so point-in-time recovery is possible between daily snapshots.
- **Target objectives (SMB Agency Baseline):** `RPO <= 15 minutes` (binlog sync), `RTO <= 60 minutes`.
- **Restore verification drill (Monthly):** Restore snapshot to isolated staging schema, verify row counts across all 7 tables, verify `@@session.time_zone = '+00:00'`, and run `npm run test:backend` against the staging copy.

---

## 9. ID Generation & Concurrency Hardening Pipeline

**Source:** [`backend/src/utils/idGenerator.js`](../backend/src/utils/idGenerator.js)

Currently, `generateNextPrefixedId` executes:
```sql
SELECT <Column> AS idValue FROM <table> WHERE <Column> LIKE '<prefix>%'
```
and computes `maxNum + 1` in JavaScript (`USR-001`, `ADM-003`, `OM-110`, `SC-01`, `TRK-1001`, `SYNC-9050`).

- **Current safety:** Unique PK/UQ constraints prevent duplicate rows — any collision rolls back cleanly and returns `409 DUPLICATE_RECORD`.
- **Concurrency risk (Production Finding):** Under simultaneous writes (e.g., two concurrent registrations or rapid parallel container status updates), both transactions can read the same `maxNum` before either commits, causing one request to fail with `409`.
- **Production upgrade path:** Replace `LIKE` scan with either:
  1. A dedicated `id_sequences (SeqName PK, NextVal BIGINT)` table locked via `SELECT NextVal FROM id_sequences WHERE SeqName = ? FOR UPDATE` inside the same transaction, **or**
  2. Time-sortable UUIDv7 / ULID primary keys for high-volume append-only tables (`container_tracking`, `carrier_sync_jobs`).
