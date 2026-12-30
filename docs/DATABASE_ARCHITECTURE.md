# ClearPort CHA — Database Architecture & Data Dictionary

All metadata below is verified directly against the live MySQL instance and [`backend/src/database/migrations/schema.sql`](../backend/src/database/migrations/schema.sql).

---

## 1. Engine, Charset, Timezone & Pool Configuration

| Setting | Observed / Configured Value | Rationale |
| --- | --- | --- |
| **Database Engine** | MySQL `26.10.0` (`InnoDB`) | ACID transactions, row-level locking (`FOR UPDATE`), foreign keys |
| **Schema Name** | `clearport_cha` | Validated by `^[A-Za-z0-9_]+$` in `env.js` |
| **Charset & Collation** | `utf8mb4` / `utf8mb4_unicode_ci` | Full Unicode & emoji support, case-insensitive uniqueness/sorting |
| **Global vs Session TZ** | `@@global.time_zone = 'SYSTEM'` → **Pool overrides `@@session.time_zone = '+00:00'`** | Guarantees `UTC_TIMESTAMP(3)` and `CURRENT_TIMESTAMP(3)` match JS UTC ISO writes |
| **SQL Mode** | `IGNORE_SPACE,ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION` | Rejects invalid dates/truncation and enforces valid `GROUP BY` queries |
| **Timestamp Precision** | `DATETIME(3)` (millisecond UTC) | Accurate chronological ordering for rapid status transitions & session expiry |
| **Pool Config** | `connectionLimit: 10`, `waitForConnections: true`, `queueLimit: 0`, `multipleStatements: false`, `timezone: 'Z'`, `decimalNumbers: true`, `enableKeepAlive: true` | Disables multi-statement SQLi risk on runtime pool; `migrate.js` opens its own dedicated single connection with `multipleStatements: true` |

---

## 2. Entity-Relationship Diagram (ER)

```mermaid
erDiagram
  users ||--o{ user_sessions : "has active/revoked sessions (CASCADE)"
  shipping_companies ||--o{ containers : "carries shipments (RESTRICT)"
  shipping_companies ||--o{ carrier_sync_jobs : "tracked via portal (RESTRICT)"
  containers ||--o{ container_tracking : "records milestones (CASCADE)"
  containers ||--o{ carrier_sync_jobs : "audited by sync jobs (CASCADE)"

  users {
    VARCHAR_20 UserId PK
    VARCHAR_30 EmployeeId UK
    VARCHAR_120 FullName
    VARCHAR_191 Email UK
    VARCHAR_255 PasswordHash
    ENUM Role "Admin | OperationManager"
    VARCHAR_120 Department
    VARCHAR_30 Phone
    DATETIME_3 LastLoginDate "NULL"
    DATETIME_3 DeletedAt "NULL (soft delete)"
    VARCHAR_50 DeletedBy "NULL"
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }

  user_sessions {
    VARCHAR_64 SessionId PK "UUID v4 (JWT jti)"
    VARCHAR_20 UserId FK
    CHAR_64 TokenHash UK "SHA-256 hex"
    TINYINT_1 RememberMe
    DATETIME_3 ExpiresAt
    DATETIME_3 RevokedAt "NULL"
    VARCHAR_100 RevokedReason "NULL"
    VARCHAR_64 IpAddress "NULL"
    VARCHAR_255 UserAgent "NULL"
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }

  shipping_companies {
    VARCHAR_20 CompanyId PK
    VARCHAR_150 CompanyName UK
    TINYINT_1 OnlineTrackingAvailable
    VARCHAR_500 OnlineTrackingUrl
    ENUM Status "Active | Inactive"
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }

  containers {
    VARCHAR_30 ContainerId PK
    VARCHAR_150 SourcePort
    VARCHAR_150 DestinationPort
    DATETIME_3 Eta "NULL"
    VARCHAR_20 ShippingCompanyId FK
    VARCHAR_150 CustomerName
    VARCHAR_200 ItemName
    TEXT Address "NULL"
    VARCHAR_40 CustomerPhone
    VARCHAR_191 CustomerEmail
    ENUM Status "YetToStart | InTransit | Arrived | Delivered | Archived"
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }

  container_tracking {
    VARCHAR_24 TrackingId PK
    VARCHAR_30 ContainerId FK
    ENUM OldStatus "NULL on initial log"
    ENUM NewStatus
    VARCHAR_150 Location
    VARCHAR_180 MilestoneTitle
    VARCHAR_150 VesselName
    TEXT Comment
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }

  carrier_sync_jobs {
    VARCHAR_24 JobId PK
    VARCHAR_30 ContainerId FK
    VARCHAR_20 ShippingCompanyId FK
    VARCHAR_500 PortalUrl
    INT_UNSIGNED DurationSec
    ENUM JobStatus "Queued | Running | Completed | Failed | Disabled"
    ENUM ExtractedStatus "NULL"
    DATETIME_3 ExecutedAt
    TEXT Summary
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }

  clearance_trends {
    INT TrendId PK "AUTO_INCREMENT"
    VARCHAR_20 WeekLabel UK
    INT SortOrder
    INT ClearedCount
    INT InTransitCount
    INT DelayedCount
    INT AutoSyncedCount
    INT ManualCount
    VARCHAR_50 CreatedBy
    DATETIME_3 CreatedDate
    VARCHAR_50 UpdatedBy
    DATETIME_3 UpdatedDate
    TINYINT_1 IsActive
  }
```

> **Note:** `clearance_trends` is intentionally standalone (weekly historical snapshot baseline; final week is overlaid live from `containers` and `container_tracking` counts inside `dashboardService.js`).

---

## 3. Mandatory Audit Column Standard

**Every single table (7/7)** includes these 5 standard audit columns (enforced by automated test in `backend/tests/api-extended-contracts.test.mjs`):

| Column | Type | Default / Behavior | Purpose |
| --- | --- | --- | --- |
| `CreatedBy` | `VARCHAR(50) NOT NULL` | Actor `EmployeeId`, `"System"`, or `"SYSTEM_INIT"` | Creator accountability |
| `CreatedDate` | `DATETIME(3) NOT NULL` | `CURRENT_TIMESTAMP(3)` (UTC via session TZ) | Creation timestamp |
| `UpdatedBy` | `VARCHAR(50) NOT NULL` | Actor `EmployeeId`, `"System"`, or `"SYSTEM_INIT"` | Last modifier (for `container_tracking`, distinguishes automated `"System"` vs manual operator updates) |
| `UpdatedDate` | `DATETIME(3) NOT NULL` | `CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)` | Last modification timestamp (explicitly preserved on `users.LastLoginDate` updates) |
| `IsActive` | `TINYINT(1) NOT NULL` | `1` | Active flag (`0` for disabled/soft-deleted users, revoked sessions, inactive carriers) |

---

## 4. Complete Column-by-Column Data Dictionary

### 4.1 `users` — Team Accounts & Credentials
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `UserId` | `VARCHAR(20)` | NO | — | `PK` | Prefixed ID (`USR-001`, ...) |
| `EmployeeId` | `VARCHAR(30)` | NO | — | `UQ uq_users_employee_id` | Uppercase login/audit ID (`ADM-001`, `OM-104`) |
| `FullName` | `VARCHAR(120)` | NO | — | — | Display name |
| `Email` | `VARCHAR(191)` | NO | — | `UQ uq_users_email` | Lowercase work email (length 191 safe for utf8mb4 index limits) |
| `PasswordHash` | `VARCHAR(255)` | NO | — | — | `bcryptjs` hash (cost 12); **never returned by API** |
| `Role` | `ENUM('Admin','OperationManager')` | NO | — | `idx_users_role_active` | RBAC workspace role |
| `Department` | `VARCHAR(120)` | NO | `''` | — | Team / port desk |
| `Phone` | `VARCHAR(30)` | NO | `''` | — | Contact phone |
| `LastLoginDate` | `DATETIME(3)` | YES | `NULL` | — | Updated on login without altering `UpdatedDate` |
| `DeletedAt` | `DATETIME(3)` | YES | `NULL` | `idx_users_role_active` | Soft-delete timestamp (never exposed in DTO) |
| `DeletedBy` | `VARCHAR(50)` | YES | `NULL` | — | Admin `EmployeeId` who deleted account (never exposed) |
| *Audit columns* | *(5 cols)* | NO | — | `idx_users_updated_date` | Standard audit columns |

### 4.2 `user_sessions` — Revocable JWT Sessions
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `SessionId` | `VARCHAR(64)` | NO | — | `PK` | UUID v4 matching JWT `jti` claim |
| `UserId` | `VARCHAR(20)` | NO | — | `FK fk_sessions_user`, `idx_sessions_user_active` | References `users.UserId` (`ON DELETE CASCADE`) |
| `TokenHash` | `CHAR(64)` | NO | — | `UQ uq_sessions_token_hash` | SHA-256 hex digest of issued JWT (never plaintext token) |
| `RememberMe` | `TINYINT(1)` | NO | `1` | — | `1` = persistent (`SESSION_REMEMBER_DAYS`), `0` = tab session (`SESSION_TAB_HOURS`) |
| `ExpiresAt` | `DATETIME(3)` | NO | — | `idx_sessions_expires_at` | Absolute UTC expiry checked against `UTC_TIMESTAMP(3)` |
| `RevokedAt` | `DATETIME(3)` | YES | `NULL` | `idx_sessions_user_active` | Non-null once invalidated |
| `RevokedReason` | `VARCHAR(100)` | YES | `NULL` | — | e.g., `USER_LOGOUT`, `USER_LOGOUT_ALL`, `ACCOUNT_DISABLED`, `ROLE_CHANGED`, `PASSWORD_RESET`, `ACCOUNT_DELETED` |
| `IpAddress` | `VARCHAR(64)` | YES | `NULL` | — | Request IP truncated to 60 chars |
| `UserAgent` | `VARCHAR(255)` | YES | `NULL` | — | Browser UA truncated to 250 chars |
| *Audit columns* | *(5 cols)* | NO | — | — | Standard audit columns |

### 4.3 `shipping_companies` — Ocean Carriers & Tracking Portals
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `CompanyId` | `VARCHAR(20)` | NO | — | `PK` | Prefixed ID (`SC-01`, ...) |
| `CompanyName` | `VARCHAR(150)` | NO | — | `UQ uq_shipping_companies_name` | Unique carrier display name |
| `OnlineTrackingAvailable` | `TINYINT(1)` | NO | `0` | `idx_shipping_companies_status` | `1` = online portal tracking enabled, `0` = manual |
| `OnlineTrackingUrl` | `VARCHAR(500)` | NO | `''` | — | HTTP(S) carrier portal URL (cleared when disabled) |
| `Status` | `ENUM('Active','Inactive')` | NO | `'Active'` | `idx_shipping_companies_status` | Syncs with `IsActive` flag |
| *Audit columns* | *(5 cols)* | NO | — | — | Standard audit columns |

### 4.4 `containers` — Core Shipments
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `ContainerId` | `VARCHAR(30)` | NO | — | `PK` | Uppercase container number (e.g., `TRIU7467845`) |
| `SourcePort` | `VARCHAR(150)` | NO | — | — | Origin port label (`CODE - Port Name`) |
| `DestinationPort` | `VARCHAR(150)` | NO | — | — | Destination port label (`CODE - Port Name`) |
| `Eta` | `DATETIME(3)` | YES | `NULL` | `idx_containers_eta` | Expected time of arrival (UTC); nullable when unset |
| `ShippingCompanyId` | `VARCHAR(20)` | NO | — | `FK fk_containers_company`, `idx_containers_company` | References `shipping_companies.CompanyId` (`ON DELETE RESTRICT`) |
| `CustomerName` | `VARCHAR(150)` | NO | — | — | Consignee / importer name |
| `ItemName` | `VARCHAR(200)` | NO | `''` | — | Cargo description |
| `Address` | `TEXT` | YES | `NULL` | — | Delivery / warehouse address |
| `CustomerPhone` | `VARCHAR(40)` | NO | `''` | — | Consignee phone |
| `CustomerEmail` | `VARCHAR(191)` | NO | `''` | — | Consignee email |
| `Status` | `ENUM('YetToStart','InTransit','Arrived','Delivered','Archived')` | NO | `'YetToStart'` | `idx_containers_status_active` | Current lifecycle stage |
| *Audit columns* | *(5 cols)* | NO | — | `idx_containers_updated` | Standard audit columns |

### 4.5 `container_tracking` — Chronological Milestone Ledger
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `TrackingId` | `VARCHAR(24)` | NO | — | `PK` | Prefixed ID (`TRK-1001`, ...) |
| `ContainerId` | `VARCHAR(30)` | NO | — | `FK fk_tracking_container`, `idx_tracking_container_date` | References `containers.ContainerId` (`ON DELETE CASCADE`) |
| `OldStatus` | `ENUM(...)` | YES | `NULL` | — | `NULL` on initial booking/registration entry |
| `NewStatus` | `ENUM(...)` | NO | — | `idx_tracking_new_status` | Resulting container status |
| `Location` | `VARCHAR(150)` | NO | `''` | — | Port / terminal anchor |
| `MilestoneTitle` | `VARCHAR(180)` | NO | `''` | — | Concise milestone headline |
| `VesselName` | `VARCHAR(150)` | NO | `''` | — | Vessel / voyage label |
| `Comment` | `TEXT` | NO | — | — | Detailed clearance or portal note |
| *Audit columns* | *(5 cols)* | NO | — | `idx_tracking_updated_by` | `UpdatedBy = 'System'` marks automated sync vs operator |

### 4.6 `carrier_sync_jobs` — Automated Carrier Sync Audit Log
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `JobId` | `VARCHAR(24)` | NO | — | `PK` | Prefixed ID (`SYNC-9038`, ...) |
| `ContainerId` | `VARCHAR(30)` | NO | — | `FK fk_sync_jobs_container`, `idx_sync_jobs_container_exec` | References `containers.ContainerId` (`ON DELETE CASCADE`) |
| `ShippingCompanyId` | `VARCHAR(20)` | NO | — | `FK fk_sync_jobs_company`, `idx_sync_jobs_company` | References `shipping_companies.CompanyId` (`ON DELETE RESTRICT`) |
| `PortalUrl` | `VARCHAR(500)` | NO | `''` | — | Portal URL checked |
| `DurationSec` | `INT UNSIGNED` | NO | `0` | — | Execution time in seconds |
| `JobStatus` | `ENUM('Queued','Running','Completed','Failed','Disabled')` | NO | `'Completed'` | — | Sync job state |
| `ExtractedStatus` | `ENUM(...)` | YES | `NULL` | — | Status parsed from carrier portal |
| `ExecutedAt` | `DATETIME(3)` | NO | `CURRENT_TIMESTAMP(3)` | `idx_sync_jobs_container_exec` | Run timestamp (UTC) |
| `Summary` | `TEXT` | NO | — | — | Outcome summary |
| *Audit columns* | *(5 cols)* | NO | — | — | Standard audit columns |

### 4.7 `clearance_trends` — Weekly Historical Baseline
| Column | Type | Null | Default | Key / Index | Description |
| --- | --- | :---: | --- | --- | --- |
| `TrendId` | `INT` | NO | `AUTO_INCREMENT` | `PK` | Surrogate integer key |
| `WeekLabel` | `VARCHAR(20)` | NO | — | `UQ uq_clearance_trends_week` | Display label (`W1 Nov`–`W2 Dec`) |
| `SortOrder` | `INT` | NO | — | `idx_clearance_trends_sort` | Chronological ordering key |
| `ClearedCount` | `INT` | NO | `0` | — | Delivered + Archived baseline |
| `InTransitCount` | `INT` | NO | `0` | — | In-transit volume baseline |
| `DelayedCount` | `INT` | NO | `0` | — | Overdue baseline |
| `AutoSyncedCount` | `INT` | NO | `0` | — | Automated tracking updates baseline |
| `ManualCount` | `INT` | NO | `0` | — | Manual operator updates baseline |
| *Audit columns* | *(5 cols)* | NO | — | — | Standard audit columns |

---

## 5. Foreign Key & Referential Integrity Matrix

Verified directly via `INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS`:

| Constraint | Child Table.Column | Parent Table.Column | `ON UPDATE` | `ON DELETE` | Rationale |
| --- | --- | --- | --- | --- | --- |
| `fk_sessions_user` | `user_sessions.UserId` | `users.UserId` | `CASCADE` | `CASCADE` | Hard purge of user removes orphaned sessions automatically |
| `fk_containers_company` | `containers.ShippingCompanyId` | `shipping_companies.CompanyId` | `CASCADE` | `RESTRICT` | Prevents orphaned shipments; Admin must reassign before carrier deletion |
| `fk_tracking_container` | `container_tracking.ContainerId` | `containers.ContainerId` | `CASCADE` | `CASCADE` | Deleting a container atomically cleans up its timeline |
| `fk_sync_jobs_container` | `carrier_sync_jobs.ContainerId` | `containers.ContainerId` | `CASCADE` | `CASCADE` | Deleting a container atomically cleans up sync job history |
| `fk_sync_jobs_company` | `carrier_sync_jobs.ShippingCompanyId` | `shipping_companies.CompanyId` | `CASCADE` | `RESTRICT` | Forces `shippingCompanyService.deleteShippingCompany` to reassign or clear sync jobs first |

---

## 6. Deletion Policy Matrix

| Entity | Strategy | Side Effects |
| --- | --- | --- |
| `users` | **Soft Delete** (`DeletedAt`, `DeletedBy`, `IsActive = 0`) | Immediately revokes all `user_sessions`; preserves audit attribution in `containers`, `container_tracking`, `shipping_companies` |
| `user_sessions` | **Revoke then Purge** (`RevokedAt`, `IsActive = 0`) | Runtime marks revoked; scheduled cleanup job recommended to hard-delete old rows |
| `shipping_companies` | **Hard Delete with `RESTRICT` + Atomic Reassign** | Must reassign `containers` and `carrier_sync_jobs` inside transaction if any exist |
| `containers` | **Hard Delete (`CASCADE`)** | Removes child `container_tracking` and `carrier_sync_jobs` rows atomically; counts returned in API response |
| `container_tracking` | **Hard Delete + Status Rollback** | Recomputes parent `containers.Status`, `UpdatedBy`, `UpdatedDate` from latest remaining log |
| `carrier_sync_jobs` | **Hard Delete** | Removes sync history row only; container untouched |
| `clearance_trends` | **Append / Update Weekly** | Historical series; not deleted through UI |

---

## 7. Query Patterns & Index Coverage Analysis

| Query Path | Used Index | Performance / Scale Note |
| --- | --- | --- |
| `requireAuth` (`SessionId` + `TokenHash` + `UserId` + `ExpiresAt`) | `PRIMARY (SessionId)` + `fk_sessions_user` | Single-row O(log N) PK lookup |
| `revokeAllUserSessions` (`UserId`, `RevokedAt IS NULL`) | `idx_sessions_user_active` | Covered |
| `listUsers` (`DeletedAt IS NULL`, `Role`, `IsActive`, `ORDER BY UpdatedDate DESC`) | `idx_users_role_active` / `idx_users_updated_date` | `LOWER(...) LIKE '%q%'` scans matching rows — fine for `<5k` users; add `FULLTEXT` only if large |
| `listContainers` (`Status`, `ShippingCompanyId`, `ORDER BY Eta` / `UpdatedDate`) | `idx_containers_status_active`, `idx_containers_company`, `idx_containers_eta`, `idx_containers_updated` | Leading-wildcard `LIKE '%q%'` scans filtered set — consider `FULLTEXT` or search engine above ~50k rows |
| `getContainerDetail` tracking history (`ContainerId ORDER BY UpdatedDate DESC`) | `idx_tracking_container_date` | Exact covering index order |
| `listTrackingLogs` (no `containerId`, `ORDER BY UpdatedDate DESC LIMIT ?`) | *(missing index on `container_tracking(UpdatedDate DESC)`)* | **Optimization opportunity:** add `KEY idx_tracking_updated_date (UpdatedDate DESC, TrackingId DESC)` when table exceeds ~100k rows |
| `loadCoreSnapshot` (`dashboardService.js`) | Full-table reads across 6 tables | Fast for SMB datasets; transition to SQL `GROUP BY` pushdown & rollup tables for high volume |
| `generateNextPrefixedId` (`LIKE 'TRK-%'`) | PK prefix scan | Scales linearly with prefix count; upgrade to sequence table/UUIDv7 for high concurrency |

---

## 8. Baseline Seeded Dataset Profile

Verified live counts after baseline cleanup (`users=5`, `shipping_companies=6`, `containers=14`, `container_tracking=32`, `carrier_sync_jobs=4`, `clearance_trends=6`; `user_sessions` holds active/revoked runtime sessions — `11` rows observed at audit time):
- **`users`**: 2 active `Admin` (`ADM-001`, `ADM-002`), 2 active `OperationManager` (`OM-104`, `OM-109`), 1 intentionally disabled `OperationManager` (`OM-098`, `IsActive = 0`) for disabled-account rejection testing.
- **`shipping_companies`**: 4 active online-tracked carriers (`SC-01` MSC, `SC-02` Maersk Line, `SC-03` CMA CGM, `SC-04` Hapag-Lloyd), 1 active manual carrier (`SC-05` ONE), 1 inactive carrier (`SC-06` COSCO Shipping Lines, `IsActive = 0`).
- **`containers`**: 2 `YetToStart`, 4 `InTransit`, 4 `Arrived`, 2 `Delivered`, 2 `Archived` (12 active + 2 archived = 14 total).
- **`container_tracking`**: 32 historical milestones spanning `System` (automated) and operator updates.
- **`carrier_sync_jobs`**: 4 completed historical sync checks (`SYNC-9038`–`SYNC-9041`).
- **`clearance_trends`**: 6 weekly baseline buckets (`W1 Nov`–`W2 Dec`).

> **Security Note:** Seed passwords are never stored in Markdown docs; `seed.js` reads `SEED_DEFAULT_PASSWORD` (mandatory in production).
