# ClearPort CHA — Documentation Hub

Welcome to the production engineering documentation for **ClearPort CHA**. Every document in this directory is derived directly from the live repository source code, Express `5.1.0` middleware stack, Next.js `16.5.3` App Router implementation, and MySQL `26.10.0` `INFORMATION_SCHEMA` metadata.

---

## Documentation Map

```mermaid
flowchart TD
  Hub["docs/README.md"] --> Arch["ARCHITECTURE.md"]
  Hub --> Sys["SYSTEM_ARCHITECTURE.md"]
  Hub --> DB["DATABASE_ARCHITECTURE.md"]
  Hub --> Pipe["DATABASE_PIPELINES.md"]
  Hub --> API["API_REFERENCE.md"]
  Hub --> FE["FRONTEND_ARCHITECTURE.md"]
  Hub --> Ops["OPERATIONS_AND_PRODUCTION.md"]
  Arch -->|"Design Decisions"| Sys
  Sys -->|"Schema & Pools"| DB
  DB -->|"Transactional Flows"| Pipe
  Sys -->|"HTTP Contracts"| API
  API -->|"Consumed via apiClient"| FE
  Pipe -->|"Backup, Scaling & Alerts"| Ops
```

---

## Document Catalog

| Document | Primary Focus | Key Contents |
| --- | --- | --- |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | Overall System Design | Monolith boundaries, C4 context/container diagrams, layer dependency rules, shared domain parity, `ADR-001`–`ADR-010` |
| [`SYSTEM_ARCHITECTURE.md`](./SYSTEM_ARCHITECTURE.md) | Production Runtime & Security | Dev vs prod topology, exact Express 5 middleware sequence, JWT/cookie/session/CSRF/CORS/SSRF architecture, RBAC matrix, env config, graceful shutdown, AI RPA blueprint, scaling playbook |
| [`DATABASE_ARCHITECTURE.md`](./DATABASE_ARCHITECTURE.md) | MySQL Schema & Design | Engine/charset/UTC settings, full `erDiagram`, 7-table column dictionary, audit column standard, FK rules, index coverage & hot-path analysis, baseline dataset profile |
| [`DATABASE_PIPELINES.md`](./DATABASE_PIPELINES.md) | Data Flows & Lifecycle | 9 end-to-end pipelines: migrate, seed, auth/session lifecycle, container/tracking + rollback, carrier reassign-and-delete, dashboard live overlay, AI RPA ingestion, backup/DR, ID generation concurrency |
| [`API_REFERENCE.md`](./API_REFERENCE.md) | REST API Contracts | Envelopes, cookies, headers, all 9 routers & endpoints, Zod `.strict()` payloads, error codes, frontend call map |
| [`FRONTEND_ARCHITECTURE.md`](./FRONTEND_ARCHITECTURE.md) | UI & Responsive System | Next.js 16 `cacheComponents`/`<Activity>` patterns, 16-route map, `CHAStoreContext`, `BroadcastChannel`, component hierarchy, design tokens, Recharts/Anime.js, breakpoints, accessibility & copy rules |
| [`OPERATIONS_AND_PRODUCTION.md`](./OPERATIONS_AND_PRODUCTION.md) | Deployment & Runbooks | CI/CD flow, production hardening checklist, automated test matrix, troubleshooting guide, prioritized 11-item hardening backlog |

---

## Recommended Reading Paths

### New Engineer Onboarding
1. [`../README.md`](../README.md) — local setup & commands
2. [`ARCHITECTURE.md`](./ARCHITECTURE.md) — monolith shape & ADRs
3. [`DATABASE_ARCHITECTURE.md`](./DATABASE_ARCHITECTURE.md) — schema & domain entities
4. [`FRONTEND_ARCHITECTURE.md`](./FRONTEND_ARCHITECTURE.md) or [`API_REFERENCE.md`](./API_REFERENCE.md) depending on focus

### Backend / Security Review
1. [`SYSTEM_ARCHITECTURE.md`](./SYSTEM_ARCHITECTURE.md) — middleware order, auth, CSRF, SSRF, RBAC matrix
2. [`DATABASE_PIPELINES.md`](./DATABASE_PIPELINES.md) — transactional locking, revocations, rollback & concurrency findings
3. [`API_REFERENCE.md`](./API_REFERENCE.md) — Zod `.strict()` validation & error envelopes
4. [`../.planning/01-REVIEW.md`](../.planning/01-REVIEW.md) — code review history & current audit findings

### DBA / SRE / Production Deployment
1. [`DATABASE_ARCHITECTURE.md`](./DATABASE_ARCHITECTURE.md) — MySQL settings, indexes, FKs & hot-path analysis
2. [`DATABASE_PIPELINES.md`](./DATABASE_PIPELINES.md) — migrations, seeding, `user_sessions` cleanup, backups & PITR
3. [`OPERATIONS_AND_PRODUCTION.md`](./OPERATIONS_AND_PRODUCTION.md) — release pipeline, env hardening, scaling & troubleshooting

### Frontend / UI Engineering
1. [`FRONTEND_ARCHITECTURE.md`](./FRONTEND_ARCHITECTURE.md) — Next.js 16 `<Activity>` safety, breakpoints, component tree
2. [`../.planning/UI-SPEC.md`](../.planning/UI-SPEC.md) — copywriting prohibition list & visual design contract
3. [`../.planning/01-UI-REVIEW.md`](../.planning/01-UI-REVIEW.md) — responsive verification log

---

## Documentation Maintenance Rules
- **Source of truth:** Code and `backend/src/database/migrations/schema.sql` always take precedence over prose. Update the relevant `.md` file in the same change whenever routes, tables, env vars, or ADRs change.
- **No secrets:** Never record database passwords, `JWT_ACCESS_SECRET` values, API keys, or plaintext seed passwords in Markdown documents. Always reference environment variable names.
- **Diagram compatibility:** Keep Mermaid diagrams limited to `flowchart`, `sequenceDiagram`, `erDiagram`, and `stateDiagram-v2` with quoted labels containing punctuation.
