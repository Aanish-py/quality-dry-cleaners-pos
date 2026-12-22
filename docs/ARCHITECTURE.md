# System Architecture, Database Schema & API Design

## 1. High-Level Architecture

```
+-------------------------------------------------------------------+
|                     Next.js App Router (PWA)                      |
|  - Exact Prototype Shell (Phone <640 / Tablet 640+ / Laptop 1100+)|
|  - React Components + PosStore + Dexie (IndexedDB Offline Store)  |
|  - Service Worker (App Shell & Static Asset Cache)                |
+---------------------------------+---------------------------------+
                                  | HTTPS (Same-Origin Cookie + CSRF)
                                  v
+-------------------------------------------------------------------+
|                Next.js Route Handlers (/api/v1/*)                 |
|  - Zod Input Validation & Sanitization                            |
|  - Session Auth (Email/Password + 4-6 Digit PIN Switch)           |
|  - RBAC Enforcement & Strict shop_id Tenant Scoping               |
|  - Idempotent Sync Engine (/api/v1/sync)                          |
|  - Domain Services (Pricing, Atomic Counters, WhatsApp, Reports)  |
+---------------------------------+---------------------------------+
                                  | Prisma ORM ($transaction)
                                  v
+-------------------------------------------------------------------+
|                    PostgreSQL 16 (Neon / Docker)                  |
|  - Integer paise money storage, UTC timestamps                    |
|  - Row-scoped by shop_id with composite indexes                   |
+-------------------------------------------------------------------+
```

### Key Architectural Invariants
1. **Integer Money (Paise)**: Every monetary column and calculation uses integer paise (`100 paise = ₹1`). Floating-point arithmetic is never used for money.
2. **UTC Storage / `Asia/Kolkata` Display**: PostgreSQL stores `timestamptz` in UTC. Business dates (`businessDate`, `dueDate`, "Today" KPIs, daily reports) are calculated in `Asia/Kolkata` (`+05:30`).
3. **Immutable Order Snapshots**: Generating a bill snapshots shop name/address/phone/GSTIN, customer name/phone, garment names (`en/mr/hi` or resolved name), service names, unit rates, GST rate, and express percentage onto the order and order lines. Later catalog or settings edits never alter historical bills.
4. **Atomic Per-Shop Bill Counters**: `bill_counters` rows are updated inside serializable/locked Prisma `$transaction` blocks using atomic `UPDATE ... RETURNING` so concurrent devices never issue duplicate bill numbers.
5. **Soft-Delete Only**: Orders, customers, and catalog entities use `deletedAt` / `isHidden` / `status = 'cancelled'`. Cancelling a bill retains its full record, reason, and audit history.
6. **Multi-Shop Isolation**: Every authenticated session binds `(userId, shopId, role)`. Every DB read/write includes `shopId` from the verified session—never from client request bodies.

---

## 2. Database Schema (Prisma / PostgreSQL)

### Core Tables

| Table | Purpose & Key Columns |
|---|---|
| `shops` | `id`, `name`, `phone`, `address`, `gstin`, `slug`, `createdAt`, `updatedAt` |
| `users` | `id`, `shopId`, `name`, `email` (unique per shop), `passwordHash`, `pinHash`, `role` (`owner \| manager \| staff`), `isActive`, `createdAt` |
| `sessions` | `id`, `userId`, `shopId`, `tokenHash`, `expiresAt`, `createdAt`, `lastActiveAt` |
| `customers` | `id`, `shopId`, `name`, `phone` (unique per `(shopId, phone)` when non-empty), `notes`, `deletedAt`, `createdAt`, `updatedAt` |
| `services` | `id`, `shopId`, `code` (`DC`, `RF`, etc.), `iconKey`, `colorHex`, `nameEn`, `nameMr`, `nameHi`, `sortOrder`, `isLabelDefault`, `isHidden` |
| `categories` | `id`, `shopId`, `nameEn`, `nameMr`, `nameHi`, `sortOrder`, `isHidden` |
| `garments` | `id`, `shopId`, `categoryId`, `iconKey`, `nameEn`, `nameMr`, `nameHi`, `sortOrder`, `isHidden` |
| `prices` | `id`, `shopId`, `garmentId`, `serviceId`, `pricePaise`, `updatedAt`, unique `(garmentId, serviceId)` |
| `bill_counters` | `id`, `shopId`, `scope` (`"default"` or `"FY2026"`), `nextValue` (Int), `prefix`, `resetPolicy` (`none \| yearly_fy \| yearly_cal`), unique `(shopId, scope)` |
| `orders` | `id`, `shopId`, `customerId`, `clientUuid` (unique per shop for offline idempotency), `billNumber`, `billSeq`, `customerNameSnap`, `customerPhoneSnap`, `shopSnapJson`, `status` (`received \| ready \| delivered \| cancelled`), `dueDate` (YYYY-MM-DD in IST), `businessDate` (YYYY-MM-DD in IST), `subtotalPaise`, `expressPct`, `expressSurchargePaise`, `discountPaise`, `gstEnabled`, `gstRateBps`, `gstPaise`, `totalPaise`, `paidPaise`, `paymentStatus` (`unpaid \| partial \| paid`), `cancelReason`, `cancelledAt`, `cancelledById`, `createdById`, `createdAt`, `updatedAt` |
| `order_lines` | `id`, `shopId`, `orderId`, `garmentId` (nullable for custom items), `serviceId`, `garmentNameSnap`, `serviceNameSnap`, `serviceCodeSnap`, `isCustom`, `qty`, `ratePaise`, `lineTotalPaise`, `lineNote` |
| `payments` | `id`, `shopId`, `orderId`, `clientOpId` (unique per shop), `mode` (`Cash \| UPI \| Card`), `amountPaise`, `isRefund` (Boolean), `note`, `receivedAt`, `receivedById` |
| `label_tasks` | `id`, `shopId`, `orderId` (unique), `billNumber`, `customerName`, `tagged`, `taggedAt`, `taggedById`, `updatedAt` |
| `label_items` | `id`, `shopId`, `labelTaskId`, `orderLineId`, `itemName`, `serviceId`, `serviceCode`, `qty`, `checked`, `checkedAt` |
| `settings` | `id`, `shopId`, `key`, `valueJson`, `updatedAt`, unique `(shopId, key)` |
| `audit_log` | `id`, `shopId`, `actorUserId`, `entityType`, `entityId`, `action`, `reason`, `diffJson`, `createdAt` |
| `sync_ops` | `id`, `shopId`, `clientOpId`, `opType`, `entityId`, `status`, `responseJson`, `createdAt`, unique `(shopId, clientOpId)` |

### Indexes
- `orders`: `(shopId, createdAt DESC)`, `(shopId, billNumber)`, `(shopId, status, dueDate)`, `(shopId, businessDate)`, `(shopId, customerId)`, `(shopId, paymentStatus)`
- `customers`: `(shopId, phone)`, `(shopId, name)`
- `payments`: `(shopId, orderId, receivedAt DESC)`
- `label_tasks`: `(shopId, tagged, updatedAt DESC)`
- `audit_log`: `(shopId, createdAt DESC)`, `(shopId, entityType, entityId)`

---

## 3. GST, Pricing & Discount Rules

Let:
- `lineTotalPaise = qty * ratePaise`
- `subtotalPaise = sum(lineTotalPaise)`
- `expressSurchargePaise = express ? Math.round(subtotalPaise * expressPct / 100) : 0`
- `discountPaise = clamp(requestedDiscountPaise, 0, subtotalPaise + expressSurchargePaise)`
- `taxablePaise = subtotalPaise + expressSurchargePaise - discountPaise`
- `gstPaise = gstEnabled ? Math.round(taxablePaise * gstRateBps / 10000) : 0`
  *(Per-bill GST rounding to the nearest paise via `Math.round`, i.e. standard half-up for positive integers; e.g. 5% = 500 bps.)*
- `totalPaise = taxablePaise + gstPaise`

Role discount cap:
- Configurable `maxStaffDiscountPct` (default `10%` of `subtotal + express`) and `maxStaffDiscountPaise` (default `₹100` = `10000` paise). Discounts exceeding the staff threshold require `owner` or `manager` role.

---

## 4. API Design (`/api/v1/*`)

All endpoints validate input with Zod, require an authenticated session cookie (except `/api/v1/auth/login`, `/api/v1/health`), enforce CSRF origin checks on mutations, and scope every query by `session.shopId`.

### Auth & Staff Switching
- `POST /api/v1/auth/login` — Email + password login (rate-limited). Sets HttpOnly session cookie.
- `POST /api/v1/auth/pin-switch` — Switch active counter staff via 4–6 digit PIN (rate-limited).
- `POST /api/v1/auth/logout` — Revokes session and clears cookie.
- `GET /api/v1/auth/me` — Returns current user, role, shop info, and CSRF token.

### Catalog & Settings
- `GET /api/v1/bootstrap` — Returns shop settings, active/full catalog (categories, services, garments, prices), label tasks, and paginated recent orders for initial load & Dexie hydration.
- `PUT /api/v1/settings` — Updates shop & billing settings (Owner/Manager for billing/GST/prefix/prices; Staff blocked from price/GST changes).
- `PUT /api/v1/prices` — Batch update price grid or reset defaults (Owner/Manager only).
- `POST /api/v1/catalog/categories` | `PATCH /api/v1/catalog/categories/[id]` — Add, rename (`en/mr/hi`), reorder, hide (Owner/Manager).
- `POST /api/v1/catalog/services` | `PATCH /api/v1/catalog/services/[id]` — Add, rename (`en/mr/hi`), reorder, hide (Owner/Manager).
- `POST /api/v1/catalog/garments` | `PATCH /api/v1/catalog/garments/[id]` — Add, rename (`en/mr/hi`), reorder, hide (Owner/Manager).

### Orders, Billing & Payments
- `GET /api/v1/orders` — Paginated list with filters (`status`, `filter=active|history|overdue|unclaimed`, `q`, `customerId`, `page`, `limit`).
- `POST /api/v1/orders` — Create bill atomically (allocates bill number, upserts customer if phone given, creates order + lines + label_task + label_items + audit_log). Supports `clientUuid` idempotency.
- `GET /api/v1/orders/[id]` — Full order detail, lines, payments, label task, audit trail.
- `PATCH /api/v1/orders/[id]` — Edit bill items/rates/discount/express/dueDate/customer or transition status (`received -> ready -> delivered -> received`). Recalculates totals and syncs `label_items`; writes `audit_log`.
- `POST /api/v1/orders/[id]/cancel` — Soft-cancel bill with required reason (Owner/Manager only).
- `POST /api/v1/orders/[id]/payments` — Append payment (`Cash | UPI | Card`, `amountPaise`, optional `clientOpId`) and recompute `paidPaise` & `paymentStatus`.
- `POST /api/v1/orders/[id]/notify` — Dispatches "ready" or "unclaimed reminder" via `WhatsAppAdapter` (returns `wa.me` URL when using deep-link adapter, or message ID when using Cloud API).

### Labels
- `GET /api/v1/labels` — Paginated label tasks (`tagged=true|false`).
- `PATCH /api/v1/labels/[id]` — Toggle individual `label_item` checked state or mark entire bill `tagged` / `untagged`.

### Customers
- `GET /api/v1/customers` — Search/autocomplete by phone or name, with order count and outstanding balance (`duesPaise`).
- `GET /api/v1/customers/[id]` — Customer profile, notes, order history, total spent, total dues.
- `POST /api/v1/customers` | `PATCH /api/v1/customers/[id]` — Create/update customer details & notes.

### Reports, Backup, Audit & Offline Sync
- `GET /api/v1/reports` — Aggregated sales (`daily | weekly | monthly`), collected vs pending, payment mode split, items by service, top customers, unclaimed/overdue summary (Owner/Manager only).
- `GET /api/v1/reports/export` — Streams sanitized CSV (`format=csv`) or structured JSON for PDF generation (Owner/Manager only).
- `GET /api/v1/audit` — Paginated audit log (Owner/Manager only).
- `GET /api/v1/backup/export` — Full shop JSON snapshot (Owner/Manager only).
- `POST /api/v1/backup/restore` — Validates & restores shop snapshot inside a transaction (Owner only).
- `POST /api/v1/sync` — Replays a batch of client `sync_ops` (`create_order`, `add_payment`, `toggle_label`, `update_order_status`, `update_settings`) idempotently and returns reconciled server IDs & bill numbers.
- `GET /api/v1/health` — DB connectivity & uptime probe for Docker/VPS health checks.

---

## 5. Offline & Sync Architecture

### Local IndexedDB Schema (Dexie)
- `catalog`: Cached categories, services, garments, prices, settings.
- `orders`: Cached orders + locally created offline orders (with `syncStatus: 'synced' | 'pending' | 'failed'`, `tempBillNumber: 'OFF-XXXX'`).
- `labelTasks`: Cached label checklists + locally created checklists for offline bills.
- `customers`: Cached customer directory for offline phone autocomplete.
- `outbox`: Ordered queue of `{ clientOpId, opType, payload, createdAt, retryCount, lastError }`.

### Sync & Conflict Policy
1. **Idempotent Replay**: Every mutation enqueues a `clientOpId` (UUID v4). Server checks `sync_ops(shopId, clientOpId)`; if already applied, returns the stored response without duplicating work.
2. **Offline Bill Number Reconciliation**: Bills generated offline get a temporary display token (`OFF-A1B2`) and a `clientUuid`. When replayed to `/api/v1/sync`, the server issues the next atomic `billNumber` from `bill_counters` and maps `clientUuid -> { orderId, billNumber }`. Local orders and label tasks update seamlessly.
3. **Conflict Resolution**:
   - **Orders creation**: Append-only via `clientUuid`.
   - **Payments & Audit Logs**: Append-only (payments sum cleanly without overwriting concurrent payments).
   - **Settings & Prices**: Last-write-wins (`updatedAt` server timestamp).
   - **Order Edits / Label Toggles**: Field-level last-write-wins with server audit trail.
