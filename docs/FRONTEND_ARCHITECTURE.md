# ClearPort CHA — Frontend & Responsive UI Architecture

Built with **Next.js `16.5.3` App Router**, **React `19.3.1`**, **Turbopack**, **Tailwind CSS `4.3.3`**, **Recharts `3.11.3`**, **Framer Motion `15.0.3`**, **Anime.js `5.1.0`**, and **Lucide React `1.94.0`**.

---

## 1. Next.js 16 Runtime & Proxy Configuration

From [`frontend/next.config.mjs`](../frontend/next.config.mjs):
- **`cacheComponents: true`** and **`partialPrefetching: true`** enabled (`<Activity>` keeps hidden routes mounted in memory during client-side navigation).
- **Turbopack CSS rule:** `@tailwindcss/turbopack` processes `*.css`.
- **Same-Origin API Rewrite:** `/api/:path*` → `${BACKEND_INTERNAL_URL || "http://127.0.0.1:5050"}/api/:path*`.
- **Viewport config** (`src/app/layout.js`): `width: "device-width", initialScale: 1, maximumScale: 5, themeColor: "#0B1D36"`.
- **Zero Edge Runtime & Zero Hydration Clocks:** `nowMs` initializes to `null` inside `CHAStoreContext` and populates on client mount so static/PPR prerendering never crashes on `Date.now()`.

---

## 2. Complete Route Map (17 Built Routes)

| Route | Render Mode | Access Guard | Key Purpose |
| --- | :---: | --- | --- |
| `/` | `○ Static` | Public | Editorial marketing landing page with live non-PII `GET /api/public/overview` metrics, route visualizer, journey preview, role tabs, ROI calculator, FAQ |
| `/login` | `○ Static` | Public | Split-screen login (email or Employee ID + remember-me checkbox) |
| `/register` | `○ Static` | Public | 2-step **Operation Manager-only** registration with password strength meter (Admin card & invite code permanently removed) |
| `/admin` | `○ Static` | `Admin` | Executive control tower: 5 sparkline KPIs (including `Total Arrived`), AreaChart (sync vs manual), RadialBar readiness gauges, Carrier Load BarChart, portals & team snapshots |
| `/admin/users` | `○ Static` | `Admin` | User CRUD directory (mobile cards / desktop table), Admin creation & role promotion, enable/disable toggle, password reset, soft-delete |
| `/admin/shipping-companies` | `○ Static` | `Admin` | Carrier CRUD (mobile cards / desktop table), tracking URL copy/open, online toggle, atomic reassign-and-delete dialog |
| `/admin/containers` | `○ Static` | `Admin` | Read-only live shipments directory (`All`, `Arrived`, `Active`, `Delayed ETA`, `Archived` tabs), filters, mobile cards / desktop table, live detail & timeline drawer with Auto-Sync coverage explanation |
| `/admin/automation` | `○ Static` | `Admin` | Offline-aware Auto-Sync runner, reliability guarantees, sync history (mobile cards / desktop table), log delete |
| `/operations` | `○ Static` | `OperationManager` | Command dashboard: horizontal status pills, 4 sparkline KPIs, ComposedChart velocity, clickable Status Donut, Delay Aging & Port Load BarCharts, delayed priority queue |
| `/operations/containers` | `○ Static` | `OperationManager` | Scope tabs (`Active`, `Delayed ETA`, `Archived`, `All`), search/filter/sort, 2-col cards below `xl:`, full table + toggle at `xl:+`, cascade delete |
| `/operations/containers/new` | `○ Static` | `OperationManager` | Create container shipment (`ContainerForm`) |
| `/operations/containers/[id]` | `◐ Partial Prerender` | `OperationManager` | Direct MySQL detail fetch: consignee profile, vertical milestone journey (`ContainerTreeView`), status updater + offline sync + switcher (`ContainerActionPanel`) |
| `/operations/containers/[id]/edit` | `◐ Partial Prerender` | `OperationManager` | Direct MySQL edit form (`ContainerForm mode="edit"`) with Clear ETA support |
| `/operations/tracking` | `○ Static` | `OperationManager` | Chronological tracking history ledger (mobile cards / desktop table), actor/status/search filters, rollback preview dialog |
| `/_not-found` | `○ Static` | Public | Default Next.js fallback |

---

## 3. State Management, Data Fetching & `<Activity>` Safety

### Central Context (`src/context/CHAStoreContext.js`)
```mermaid
flowchart TB
  Mount["App Mount (layout.js)"] --> Hydrate["Promise.all([GET /api/auth/me, GET /api/public/overview])"]
  Hydrate -->|"401 Unauthenticated"| Empty["currentUser = null (keeps publicOverview live)"]
  Hydrate -->|"200 Authenticated"| Load["loadWorkspaceData(user)"]
  Load --> Shared["Shared: /shipping-companies, /containers, /tracking?limit=300, /dashboard/summary"]
  Load -->|"Admin"| Adm["Admin: /users, /dashboard/admin, /carrier-sync/jobs"]
  Load -->|"OperationManager"| Ops["OM: /dashboard/operations"]
  Mut["Any Mutation (POST/PATCH/DELETE)"] --> Refresh["Reload Workspace (+ publicOverview when relevant)"]
  Refresh --> BC["BroadcastChannel('clearport_cha_events_v3') -> Cross-Tab Sync"]
```

### Same-Origin Client (`src/lib/apiClient.js`)
- Always sends `credentials: "include"` and `cache: "no-store"`.
- Zero tokens stored in `localStorage` or `sessionStorage` (enforced by automated test).
- Normalized return shape `{ ok, status, code, error, message, data, meta, details }`.

### Next.js 16 `<Activity>` Cache Safety Patterns
Because Next.js 16 hides instead of unmounting navigated routes:
1. **Auth Redirect State (`/login`, `/register`):** `activeStage` is derived from `verifying` + live `currentUser` match rather than a sticky `useState("redirecting")` flag, preventing stuck spinners after sign-out.
2. **Container Action Dropdown (`[id]/page.js`):** `<ContainerActionPanel key={`${container.containerId}:${container.status}`} />` forces fresh dropdown sync after a tracking rollback.
3. **Direct Detail/Edit Loading (`[id]/page.js`, `[id]/edit/page.js`):** Tracks `result.key === "${currentUser.id}:${containerId}"` to derive `isLoading` cleanly (satisfies React ESLint `react-hooks/set-state-in-effect` and eliminates `"Container not found."` flashes on hard reload).
4. **Unique Form IDs (`DashboardShell.js`):** Uses `useId()` so hidden cached route instances never create duplicate `header-container-search` DOM IDs.

---

## 4. Component Hierarchy

```mermaid
flowchart TD
  Layout["app/layout.js (Fonts + CHAStoreProvider + ToastContainer)"]
  Layout --> Public["Landing (LandingNavbar + LandingSections + AnimeRouteVisualizer + AnimatedCounter)"]
  Layout --> Auth["Auth (AuthSplitLayout -> login/page.js, register/page.js)"]
  Layout --> Shell["layout/DashboardShell.js (Sidebar, Mobile Drawer, Header Search, Alerts, Profile, Role Guards)"]
  Shell --> AdminPages["/admin, /admin/users, /admin/shipping-companies, /admin/automation"]
  Shell --> OpsPages["/operations, /containers, /containers/new, /containers/[id], /containers/[id]/edit, /tracking"]
  AdminPages & OpsPages --> SharedUI["ui/ (CustomDropdown, ModalDrawer, ConfirmDialog, StatusBadge, AnimatedCounter)"]
  OpsPages --> OpsComps["operations/ (ContainerForm, ContainerTreeView, ContainerActionPanel)"]
```

---

## 5. Design System & Visual Tokens (`globals.css` & `UI-SPEC.md`)

- **Palette:** Maritime Navy `#0B1D36` (hero, sidebar, footer, primary auth CTA), Ocean Primary `#0284C7`, Cobalt `#2563EB`, Surface `#FFFFFF`, Canvas `#F8FAFC`, Border `#E2E8F0`.
- **Semantic Status Colors:**
  - `YetToStart` → Slate (`Yet To Start`)
  - `InTransit` → Sky (`In Transit`)
  - `Arrived` → Amber (`Arrived`)
  - `Delivered` → Emerald (`Delivered`)
  - `Archived` → Zinc (`Archived`)
  - `DelayBadge`: `No ETA` (slate when unset), `Completed` (emerald), `On Time` (emerald), `Delayed +Nd` (amber `1–5d`, rose `6+d`).
- **Typography:** `Plus Jakarta Sans` (`--font-jakarta`, weights `400–800`) + `JetBrains Mono` (`--font-jetbrains`, container IDs, ports, employee IDs, timestamps).
- **Charts & Animation:**
  - All 7 Recharts charts (`/admin` 3 + `/operations` 4) set `isAnimationActive={false}` so plots render instantaneously without blank animation frames, and wrap in `min-w-0` containers to prevent flex/grid width expansion.
  - `AnimeRouteVisualizer` (Anime.js v5 `svg.createDrawable`) uses an `overflow-hidden` wrapper so pulsing radar beacons never cause horizontal scroll.
- **Scrolling:** `overflow-x: clip` on `html` and `body` (preserves CSS `position: sticky` on headers and sidebars) plus custom thin light/dark scrollbars.

---

## 6. Responsive Breakpoint Architecture

| Viewport Tier | Width | Layout Strategy |
| --- | --- | --- |
| **Mobile** | `360–639px` | Single-column stacks, `h-dvh` slide-over drawer (`w-[280px] max-w-[85vw]`), bottom-sheet `ModalDrawer` (`items-end max-h-[92dvh]`), stacked `flex-col-reverse` modal/form buttons (`min-h-[44px]`), clamped full-width popovers (`fixed left-3 right-3 top-[4.25rem]`), mobile card lists on Users/Carriers/Sync/Tracking/Containers, horizontal-scroll status pills (`whitespace-nowrap shrink-0`), stacked timeline rows |
| **Tablet** | `640–1023px` | 2-col grids on KPIs/containers/forms, compact header (search behind icon toggle, `RoleBadge` hidden until `xl:`), right-anchored search popover (`sm:absolute sm:right-0 sm:w-80`), desktop tables enabled on `md:` for Users/Carriers/Sync/Tracking |
| **Compact Laptop** | `1024–1279px` | Split-screen auth (`lg:col-span-6` / `lg:col-span-6` with `min-w-0 overflow-hidden` preview card), persistent sidebar (`w-64`), header search stays collapsed & `RoleBadge` hidden until `xl:` so titles stay untruncated, `Agency Readiness` legend switches to single column (`lg:grid-cols-1`), `/operations/containers` displays crisp 2-col card grid (table & toggle activate at `xl:`) |
| **Desktop** | `1280–1440px+` | Full inline header search + `RoleBadge`, 4-col KPI grids, full `/operations/containers` table + table/card toggle, 2-col `Agency Readiness` legend, 3-col `ContainerActionPanel` |

> **Key Defensive CSS Rule:** Every flex/grid column holding long URLs, emails, or Recharts charts **must** carry `min-w-0` so CSS Grid `auto` minimum sizing cannot push siblings past `overflow-x-clip` boundaries (fixed `/admin` `+4px` bottom-card clip at `390×844`).

---

## 7. Accessibility, Form Hygiene & Copywriting Guardrails
- **Form association:** Explicit `id`, `name`, and `htmlFor` on every input; `CustomDropdown` pairs `<span id={labelId}>` with `aria-labelledby` and `aria-expanded`; `DashboardShell` search uses `useId()`.
- **Keyboard handling:** `ModalDrawer`, `ConfirmDialog`, and `CustomDropdown` dismiss on `Escape`.
- **Automated Copy & Security Hygiene (`frontend/tests/frontend-contracts.test.mjs`):** Fails CI if `frontend/src/` contains any banned internal/developer jargon (e.g., `MySQL`, `Foreign Key`, `bool / bit`, `HttpRequest`, `JsonFormat`, `Tree View`, `AI RPA`, `Audit Governance`, `localStorage`, `sessionStorage`, `demo-unsigned`, `seedData`, `loginWithRoleDemo`, `resetDemoData`) or re-introduces `adminInviteCode` / `id: "Admin"` inside `src/app/register/page.js`.
