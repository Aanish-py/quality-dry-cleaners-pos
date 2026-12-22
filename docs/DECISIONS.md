# Architectural & Product Decisions (`docs/DECISIONS.md`)

This file records every sensible default chosen where requirements had room for interpretation.

---

### D-01: Reference UI Source File
- **Context**: The workspace contained `Quality Dry Cleaners POS.html` (2,942 lines) and `Quality Dry Cleaners POS laptop and tab v2.html` (3,721 lines).
- **Decision**: `Quality Dry Cleaners POS laptop and tab v2.html` is copied to `reference/ui.html` as the canonical reference UI because it includes the tablet/laptop responsive layouts, live bill side panel, express surcharge, discount, GST, payment tracking, billing settings, and backup modal specified in the prompt.

### D-02: Framework, Styling & API Layer
- **Decision**: Next.js (App Router) + React + TypeScript (`strict: true`), REST Route Handlers (`/api/v1/*`) with Zod validation, and exact CSS design tokens/classes ported from `reference/ui.html` into modular stylesheets (`src/styles/pos.css`) plus focused styles for new production views (Auth/PIN, Customers, Reports, Print).
- **Why REST over tRPC**: REST handlers directly support offline IndexedDB sync replay, standard HTTP status codes, CSV/PDF streaming downloads, cookie/CSRF middleware, and external webhook/WhatsApp adapters without extra RPC serialization glue.
- **Why exact CSS tokens over full Tailwind rewrite**: Preserves pixel-for-pixel visual fidelity (`#0F232E` navy, `#0A7B83` teal, `#EEF3F6` background, exact 4×4 Labels / 3×3 Orders grids, exact responsive breakpoints at `640px`, `1100px`, `1500px`) with zero styling drift.

### D-03: Password & PIN Hashing
- **Decision**: Use `bcryptjs` (pure JS/TS, cost factor `12` for passwords, `10` for 4–6 digit staff PINs) + signed/DB-backed HttpOnly session cookies (`SameSite=Lax`, `Secure` in production) with HMAC-SHA256 tokens.
- **Why**: `bcryptjs` works identically on Windows, Linux/Alpine Docker containers, and serverless Node runtimes without native C++ build toolchains, while providing strong salted hashing for both passwords and PINs.

### D-04: Money Representation & GST Rounding
- **Decision**: Store all currency amounts as **integer paise** (`100 paise = ₹1`) in PostgreSQL and TypeScript domain logic.
- **Display Rule**: Format whole-rupee amounts without trailing `.00` (`₹850`) to match the clean typography of `reference/ui.html`, and show two decimals (`₹850.50`) whenever `paise % 100 !== 0` (such as GST or partial payments).
- **GST Rounding Rule**: GST is calculated **per bill** on `(subtotal + expressSurcharge - discount)` and rounded to the nearest paise via `Math.round(taxablePaise * gstRateBps / 10000)` (where `5%` = `500` bps).

### D-05: Timezone & Business Dates
- **Decision**: Store all timestamps in PostgreSQL as UTC (`timestamptz`), and compute/display all calendar dates (`Today` KPI, `dueDate`, `businessDate`, report date ranges) in `Asia/Kolkata` (`IST`, UTC+05:30).
- **Prototype Bug Fixed**: `reference/ui.html` mixed `new Date()` local timezone arithmetic with `iso + 'T00:00:00'` parsing. All date utilities live in `src/lib/dates.ts` using explicit `Asia/Kolkata` formatting.

### D-06: Atomic Bill Numbering & Yearly Reset
- **Decision**: Maintain a `bill_counters` table per `shopId` and `scope` (`"default"` by default, or `"FY2026-27"` when yearly reset is enabled). Increment atomically inside a PostgreSQL transaction.
- **Default**: Continuous counter starting at `1048` (matching seeded orders `1044`–`1047` from the prototype), with optional prefix (`billPrefix`, max 8 chars) and configurable reset policy (`none`, `yearly_fy` on April 1 IST, `yearly_cal` on January 1 IST).

### D-07: Order Status Mapping (Prototype <-> Production)
- **Decision**: Backend `orders.status` supports `received`, `ready`, `delivered`, `cancelled`.
  - In the **Orders** UI, `Active orders` displays `received` and `ready` bills (preserving the prototype's Active vs History 2-tab workflow), while `History` displays `delivered` bills (and optionally a `Cancelled` filter chip / badge).
  - Marking an order `Ready` (optional quick action or WhatsApp notify) transitions `received -> ready`; `Mark delivered` transitions to `delivered`; `Restore to Active` transitions `delivered -> received`.

### D-08: Role Permissions & Staff Discount Limit
- **Decision**:
  - `owner`: Full access (settings, pricing, catalog management, discounts, edit/cancel bills, reports, backup/restore, staff PIN/user management).
  - `manager`: All operational access + pricing, catalog management, unlimited discounts, bill cancellation, reports, and JSON/CSV export (cannot restore full DB backups or delete the owner).
  - `staff`: Create bills, edit active unpaid/non-cancelled bills (items/due date), apply discounts up to `10%` or `₹100` (configurable), take full/partial payments, manage label checklists, mark orders ready/delivered, and view customer dues. Cannot edit price grids, cancel bills, view financial reports, or export/restore backups.

### D-09: Phone Validation & Customer Identity
- **Decision**: Validate Indian mobile numbers as 10 digits starting with `6–9` (normalizing `+91` or leading `0` automatically on input/API). Phone is optional for walk-in customers; when provided, it uniquely identifies/links a customer record per `shopId`.

### D-10: WhatsApp Integration
- **Decision**: Abstract messaging behind `WhatsAppAdapter` (`src/lib/whatsapp/adapter.ts`):
  - Default implementation: `WaMeDeepLinkAdapter` returning `https://wa.me/91<phone>?text=...` for zero-setup counter use.
  - Pluggable adapter: `WhatsAppCloudApiAdapter` activated via `WHATSAPP_CLOUD_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` environment variables.

### D-11: Demo Seed Credentials
- **Decision**: Seed creates one shop (`Quality Dry Cleaners`, Sangli, Maharashtra), the full 26 garments × 6 services price matrix from `reference/ui.html`, the 4 sample orders (`1044`–`1047`) & 3 label tasks, and 2 demo accounts (clearly marked as demo-only in `README.md`):
  - Owner: `owner@qualitydrycleaners.in` / `Owner@1234` (PIN: `1111`)
  - Staff: `staff@qualitydrycleaners.in` / `Staff@1234` (PIN: `2222`)
