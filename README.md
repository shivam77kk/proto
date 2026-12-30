# ClearPort CHA — Container Tracking & Customs Operations Platform

**ClearPort CHA** is a full-stack **modular monolith** built for Clearing & Custom House Agencies (CHAs) to manage active ocean containers, chronological port-to-door shipment timelines, shipping carrier portals, customs delay aging, and role-isolated team workspaces (`Admin` and `OperationManager`).

---

## Architecture Snapshot

| Layer | Technology | Default Local Endpoint | Responsibility |
| --- | --- | --- | --- |
| **Frontend Web App** | Next.js `16.5.3` (App Router, React `19.3.1`, Turbopack, Tailwind CSS `4.3.3`) | `http://localhost:3000` | Responsive UI (`390px`–`1440px+`), Recharts dashboards, Anime.js route visualizer, same-origin `/api/:path*` rewrite proxy |
| **Backend API** | Node.js `>=20`, Express `5.1.0` (ESM), Zod `4.1.12`, Helmet `8.1.0` | `http://127.0.0.1:5050` | Layered REST API, JWT + HttpOnly cookie auth, DB-backed revocable sessions, RBAC, transactional MySQL services |
| **Database** | MySQL `26.10.0` (`InnoDB`, `utf8mb4_unicode_ci`, UTC session timezone) | `127.0.0.1:3306` (`clearport_cha`) | 7 relational tables with 5 foreign keys and mandatory audit columns on every table |
| **Automated Carrier Sync** | External AI RPA Integration (Template Ready) | Disabled (`RPA_ENABLED=false`) | Safely gated behind `501 AUTOMATION_NOT_ENABLED` until upstream service credentials are provisioned |

---

## Repository Structure

```text
proto/
├── package.json                 # Root orchestrator scripts (dev, build, lint, migrate, seed, test)
├── backend/                     # Express 5 + MySQL 26 monolith API
│   ├── .env.example             # Environment variable template (never commit .env)
│   ├── src/
│   │   ├── server.js            # DB ping, HTTP timeouts, graceful shutdown
│   │   ├── app.js               # Security & middleware pipeline
│   │   ├── config/              # Zod env, MySQL UTC pool, CORS, cookie builder
│   │   ├── constants/           # Canonical enums, sort maps, cookie/actor constants
│   │   ├── routes/              # 9 Express routers mounted under /api/*
│   │   ├── middlewares/         # Auth, RBAC, CSRF origin, validation, rate limits, error handler
│   │   ├── validators/          # Zod v4 .strict() request schemas
│   │   ├── controllers/         # All camelCase thin HTTP controllers
│   │   ├── services/            # Transactional business logic & MySQL queries
│   │   ├── utils/               # Response envelopes, mappers, delay calc, SSRF/URL, bcrypt, JWT
│   │   └── database/            # schema.sql, migrate.js, idempotent seed.js
│   └── tests/                   # 23 integration, security & error-handling tests (live MySQL)
├── frontend/                    # Next.js 16 App Router application
│   ├── next.config.mjs          # cacheComponents, partialPrefetching, /api/* rewrite proxy
│   ├── src/
│   │   ├── app/                 # 17 routes: /, /login, /register, /admin/*, /operations/*
│   │   ├── components/          # auth, landing, layout, operations, ui
│   │   ├── constants/           # Pure domain enums & human display formatters
│   │   ├── context/             # CHAStoreContext (live APIs + BroadcastChannel sync)
│   │   └── lib/                 # apiClient (credentials: include), delay, formatters
│   └── tests/                   # 4 contract, hygiene & domain tests
├── docs/                        # Production architecture, system, DB, pipeline, API & ops docs
└── .planning/                   # Codebase map, UI spec, code review & UI review logs
```

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `>=20.0.0`
- MySQL server running locally (default `127.0.0.1:3306`)

### 2. Configure Environment
```bash
cp backend/.env.example backend/.env
```
Update `backend/.env` with your local `DB_USER`, `DB_PASSWORD`, `DB_NAME` (`clearport_cha`), and a cryptographically random `JWT_ACCESS_SECRET` (at least 32 characters; 64+ hex characters recommended for production). Optionally set `SEED_DEFAULT_PASSWORD` for local dev seeding.

> **Security Note:** Never commit `backend/.env` or real credentials to source control. In `NODE_ENV=production`, `COOKIE_SECURE=true` and `SEED_DEFAULT_PASSWORD` are strictly enforced by code.

### 3. Install Dependencies, Migrate & Seed
```bash
npm --prefix backend install
npm --prefix frontend install
npm run db:migrate
npm run db:seed
```

### 4. Start Both Services (Separate Terminals)
```bash
npm run dev:backend   # http://127.0.0.1:5050
npm run dev:frontend  # http://localhost:3000
```

For production-mode execution:
```bash
npm run build
npm run start:backend
npm run start:frontend
```

### 5. Run Verification Suites
```bash
npm run test:backend   # 23/23 integration, security & error-handling tests (live MySQL)
npm run test:frontend  # 4/4 domain, contract & hygiene tests
npm run lint           # ESLint (0 errors/warnings)
npm run build          # Next.js 16 Turbopack production build (17/17 routes)
```

---

## Role & Access Model

| Role | Self-Registration | Provisioned By | Primary Workspace | Core Capabilities |
| --- | --- | --- | --- | --- |
| **Public Visitor** | Allowed (as `OperationManager` only) | — | `/`, `/login`, `/register` | Non-PII live overview metrics & carrier names (`GET /api/public/overview`) |
| **`OperationManager`** | Allowed via `/register` | Self-register or Admin | `/operations/*` | Manage containers (CRUD), status updates, milestone notes, tracking rollback, ETA aging & port analytics |
| **`Admin`** | **Blocked (`403 ADMIN_SELF_REGISTER_DISABLED`)** | Existing `Admin` via `/admin/users` | `/admin/*` | Manage users (CRUD, role promotion, disable/reset), shipping companies (CRUD + atomic reassign-and-delete), carrier sync logs |

---

## Production Documentation Suite

Start at the **[Documentation Hub](./docs/README.md)** or jump directly to any guide:

- **[Architecture](./docs/ARCHITECTURE.md)** — Modular monolith design, C4 diagrams, layer boundaries, and ADRs (`ADR-001`–`ADR-010`)
- **[System Architecture](./docs/SYSTEM_ARCHITECTURE.md)** — Deployment topology, Express 5 middleware pipeline, auth/session/CSRF/RBAC security, env reference, AI RPA blueprint, scaling & observability
- **[Database Architecture](./docs/DATABASE_ARCHITECTURE.md)** — MySQL `26.10.0` configuration, ER diagram, full column-by-column data dictionary, audit standard, FK matrix, and index analysis
- **[Database Pipelines](./docs/DATABASE_PIPELINES.md)** — 9 end-to-end data pipelines (migrations, seeding, sessions, container/tracking transactions & rollback, carrier reassignment, dashboard live overlay, AI RPA ingestion, backup/DR, ID generation concurrency)
- **[API Reference](./docs/API_REFERENCE.md)** — All 9 routers, complete endpoint specs, Zod `.strict()` rules, error code registry, and frontend mapping
- **[Frontend Architecture](./docs/FRONTEND_ARCHITECTURE.md)** — Next.js 16 `cacheComponents`/`<Activity>` architecture, route map, state sync, design tokens, responsive breakpoints, accessibility & copy guardrails
- **[Operations & Production Runbook](./docs/OPERATIONS_AND_PRODUCTION.md)** — CI/CD pipeline, pre-flight checklist, test matrix, troubleshooting runbook, and prioritized hardening backlog
- **[Planning & Reviews](./.planning/codebase/MAP.md)** — Codebase map, [Code Review](./.planning/01-REVIEW.md), [UI Spec](./.planning/UI-SPEC.md), and [UI Review](./.planning/01-UI-REVIEW.md)
