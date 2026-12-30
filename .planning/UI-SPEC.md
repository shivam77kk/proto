---
phase: "02"
slug: "clearport-production-polish"
status: approved
shadcn_initialized: false
preset: maritime-editorial
created: "2026-12-19"
---

# Phase 02 — Production UI Design Contract (ClearPort CHA)

> Revised visual, copywriting, and analytics contract enforcing zero internal backend terminology, BuyCo-style vertical shipment journey timeline, distinct Recharts visualizations per role, and editorial split-screen auth.

---

## Copywriting Guardrails (Strict Prohibition List)
- **Never render in UI**: `Arpit`, `MySQL`, `Foreign Key`, `(FK)`, `bool / bit`, `HttpRequest`, `504 gateway`, `KeepAlive`, `Payload`, `JsonFormat`, `customMod`, `Status != Archived`, `IsActive =`, `Audit Governance`, `Audit columns`, `shipping.txt`, `Tree View`.
- **Use human CHA domain language**: `Automated Carrier Sync`, `Tracking Automation`, `Shipment Journey`, `Milestone Timeline`, `Active Shipments`, `Shipping Carrier`, `Online Tracking Enabled`, `Tracking Portal URL`.

---

## Visual Hierarchy & Charts
- **Landing Page (`/`)**: Crisp maritime editorial (`#F8FAFC` / `#FFFFFF` paired with `#0B1D36` hero & footer), high-craft Bento cards, interactive ROI calculator, and zero technical/backend disclosures.
- **Auth (`/login`, `/register`)**: Editorial white left form (`45%`) + deep slate right product UI crop (`55%`), 2-step async registration with strength meter & role redirect.
- **Admin Dashboard (`/admin`)**: KPI sparklines + Dual-Gradient `AreaChart` + Horizontal Carrier `BarChart` + `RadialBarChart` gauges.
- **OM Dashboard (`/operations`)**: KPI sparklines + `ComposedChart` Clearance Velocity + Clickable Status Donut + Delay Aging `BarChart` + Port Corridor `BarChart`.
- **Container Detail (`/operations/containers/[id]`)**: 3-column layout matching reference Image 3 — Customer & Cargo profile on left, vertical dotted-leader Shipment Journey Timeline in center, Status Update & Carrier Sync panel on right.
