# Quality Dry Cleaners POS — Feature Specification

Source of truth for existing prototype behavior: [`reference/ui.html`](../reference/ui.html).

---

## 1. Visual Design, Shell & Navigation (From Prototype)

### 1.1 Design System & Palette
- **Typography**: `Inter` (500, 600, 700, 800) for UI/body; `Space Grotesk` (600, 700) for numbers, headings, prices, and bill tokens.
- **Colors**:
  - Navy: `#0F232E` (`--navy`), `#1B3644` (`--navy-soft`)
  - Canvas & Surfaces: `#EEF3F6` (`--bg`), `#FFFFFF` (`--surface`), `#CBD5DC` (phone outer frame)
  - Borders: `#D5E0E6` (`--border`), `#B9C9D2` (`--border-input`)
  - Accent Teal: `#0A7B83` (`--accent`), `#075B61` (`--accent-dark`), `#E3F4F5` (`--accent-soft`)
  - Semantic Status: Green `#16A34A` / `#15803D` / `#DCFCE7`; Red `#DC2626` / `#B91C1C` / `#FEE2E2`; Purple `#6D28D9` / `#EDE9FE`; Amber `#D97706` / `#FEF3C7`
  - Service Badge Colors: `['#6D28D9', '#D97706', '#0A7B83', '#2563EB', '#DB2777', '#16A34A']`
- **Touch & Ergonomics**: Minimum 44px touch targets on buttons/inputs, subtle press feedback (`scale(0.95–0.96)`), toast notifications (`2s` auto-dismiss).

### 1.2 Responsive Breakpoints
- **Phone (`< 640px`)**:
  - Centered shell (`max-width: 480px`), 54px top bar, scrollable view area, 64px 5-column bottom navigation bar.
  - `New bill` shows bottom summary bar (`View bill` + `Clear`) and a draggable slide-up sheet (`55dvh` default, drag up to `98dvh` expanded, drag down to collapse/close).
  - Dashboard shows 3 stat cards (`Today`, `Bills`, `To tag`).
  - Orders grid: 3×3 (9 per page); Labels grid: 4×4 (16 per page).
- **Tablet (`640px – 1099px`)**:
  - 92px left vertical icon rail + full-width 54px top bar.
  - `New bill` splits into garment picker (left) + live `desk-bill` panel (right, 320–350px).
  - Dashboard shows 4 stat cards (adds `Unpaid`).
  - Settings pricing shows 2-column grid (capped at `920px` width).
  - Labels: auto-fill grid (24 per page); Orders: auto-fill grid (12 per page).
- **Laptop (`>= 1100px`)**:
  - 220px left sidebar with horizontal icon + text nav items (`50px` tall).
  - `New bill` live side panel widens to `400–440px`.
  - Dashboard list switches to 2-column grid.
  - Service chips wrap automatically at `>= 1500px`.

### 1.3 Top Bar & Navigation Order
- **Top Bar**: Water drop icon (`#38BDF8`) + editable Shop Name (`Quality Dry Cleaners`) + 3-language segmented switch (`EN` / `मराठी` / `हिंदी`).
  - *Production addition*: Compact online/offline/syncing status pill and active staff user / quick PIN switch trigger in top bar without disturbing brand/language layout.
- **Navigation Order (exact)**:
  1. `Dashboard`
  2. `Orders`
  3. `New bill` (default active view on open)
  4. `Labels` (with red numeric badge when untagged bills > 0)
  5. `Settings`

### 1.4 Multilingual Support (`en`, `mr`, `hi`)
- Instant switching between English (`en`), Marathi (`mr`), and Hindi (`hi`) across all labels, buttons, empty states, toasts, service names, category names, and garment names.
- All user-editable catalog items (garments, categories, services) store localized names for `en`, `mr`, `hi`.

---

## 2. Core Prototype Features (Exact Parity)

### 2.1 New Bill (POS)
- **Customer Inputs**: Customer name + numeric-sanitized phone number.
- **Service Selector (6 services)**:
  1. Dry cleaning (`DC`)
  2. Rafoo (`RF`)
  3. Roll press (`RP`)
  4. Steam press (`SP`)
  5. Stain removal (`SR`)
  6. Wash & fold (`WF`)
- **Category Tabs (5 categories)**: `Men`, `Women`, `Kids`, `Home`, `Other`.
- **Garment Catalog (26 garments with SVG icons & default prices)**:
  - Men (9): Shirt, T-shirt, Trousers, Jeans, Kurta, Pyjama, Blazer, Suit (2pc), Sherwani
  - Women (7): Saree, Blouse, Salwar suit, Kurti, Dupatta, Lehenga, Dress
  - Kids (4): Kids shirt, Kids pant, Frock, School uniform
  - Home (4): Blanket, Bedsheet, Curtain, Carpet
  - Other (2): Bag, Shoes
- **Interactions**:
  - **Tap garment tile**: Increments quantity by 1 for the active service & default rate; updates green corner badge (`garment-badge`).
  - **Long-press garment tile (420ms)**: Opens Qty & Rate modal with `−` / `+` buttons, numeric input, quick preset chips (`2, 5, 10, 15, 20`), editable rate input, `Remove`, and `Save`.
  - **`+ Custom item` bar**: Opens Custom Item modal (`Item name`, `Rate (₹)`, `Qty`, `Add`) for non-catalog items under the selected service.
- **Bill Drawer / Live Side Panel**:
  - Shows next bill number (`prefix + counter`) and customer name/phone.
  - Line items with `−` / `+` qty steppers (0 removes line), localized garment & service label, inline editable `rate` input, and live line subtotal (`qty × rate`).
  - Adjustments: `⚡ Express +X%` toggle chip, `Discount (₹)` numeric input, `Subtotal`, `Express` surcharge, `GST X%` (if enabled).
  - `Ready by` selector with `1..7` day quick chips and formatted date preview.
  - `Clear` button (disabled when draft is empty) and `Generate bill` button.
- **Generated Bill Receipt Modal**:
  - Displays shop name, address, phone, GSTIN, bill number, creation date, customer name & phone, ready-by date, itemized breakdown, subtotal/express/discount/GST lines, grand total, postpaid/payment status, and receipt footer.
  - Actions: `WhatsApp` (`wa.me/91...` share text), `Email` (`mailto:` share text), `New bill` (resets draft).

### 2.2 Labels
- Segmented filter: `Untagged (N)` | `Tagged (N)`.
- Automatically receives a label checklist whenever a generated bill contains items belonging to the services selected in `Settings → Billing → Services that need a tag` (default: Dry cleaning & Roll press).
- Grid cards display bill number, customer name, and per-service item count pills (`DC` purple, `RP` teal, others amber).
- Tapping a card opens the **Label Checklist Modal**: individual checkable garment rows (`name × qty`, service) + `Mark tagged` / `Move to untagged` action (updates all item checkboxes and moves bill between tabs).

### 2.3 Orders
- Segmented filter: `Active orders (N)` | `History (N)`.
- Grid tiles display bill number, customer name, amount (amber if unpaid, green-dark if paid), and status pill (`Overdue` in red when `due < today` in `Asia/Kolkata`, formatted due date in amber when active, `Delivered` in green when history).
- Tapping a tile opens the **Order Detail Modal**:
  - Full receipt view.
  - Payment status box (`Unpaid · ₹X` or `Paid · Mode`) with quick payment buttons (`Cash`, `UPI`, `Card`) or `Mark unpaid`.
  - `Notify on WhatsApp` using editable template (`{name}`, `{token}`, `{amt}`, `{shop}`).
  - `Mark delivered (History)` / `Restore to Active`.

### 2.4 Dashboard
- 3 stat cards on phone (`Today` billed ₹, `Bills` count, `To tag` untagged count) + 4th card on tablet/laptop (`Unpaid` ₹).
- Search input filtering orders by bill number or customer name.
- Paginated order list (6/page phone, 12/page tablet/laptop) opening the Order Detail modal on click.

### 2.5 Settings
- 4 segmented tabs: `Pricing` | `Shop` | `Billing` | `Data`.
- **Pricing**: Service chips + Category tabs + per-garment `₹` price input + `Reset defaults`.
- **Shop**: Shop name, Shop phone, Shop address, GSTIN (15 chars uppercase), Receipt footer/terms, Language selector (`EN` / `मराठी` / `हिंदी`), `Save settings`.
- **Billing**: Next bill number, Bill prefix (optional, max 4 uppercase chars), Default ready-by days (`1..7`), Express surcharge %, GST rate %, GST On/Off toggle, `Services that need a tag` multi-select chips, WhatsApp "ready" message template, `Save settings`.
- **Data**: `Export backup` (JSON modal with Copy + Download), `Import backup` (JSON paste + Load), `Clear all bills & orders` (two-tap confirmation).

---

## 3. Production Features Added Beyond Prototype

1. **Authentication, Roles & Fast Counter PIN Switch**
   - Email + password login (`owner`, `manager`, `staff` roles).
   - 4–6 digit staff PIN switcher modal in the top bar for rapid counter handoff without re-typing email/password.
   - Server-enforced RBAC: only `owner`/`manager` can edit prices, manage catalog items, apply discounts above the configured limit, cancel bills, view financial reports, or export/restore backups.
2. **Edit & Cancel Bills with Audit Trail**
   - Edit active bills (lines, rates, discount, express, due date, customer) — recalculates totals (in paise) and syncs label checklist items.
   - Soft-cancel any bill with a mandatory cancellation reason; cancelled bills remain searchable in history/audit log and are excluded from active revenue.
   - Full `audit_log` recording actor, timestamp (UTC), action, entity, before/after diff, and reason.
3. **Customers CRM, Autocomplete & Dues View**
   - Dedicated Customers drawer/panel (accessible from Dashboard/Orders and live phone autocomplete on New Bill).
   - Phone lookup (10-digit India validation), repeat-customer count, order history, notes, and total outstanding dues.
4. **Partial & Advance Payments + Per-Customer Dues**
   - Record multiple payments per order (advance at booking, partial payment, balance at delivery) across `Cash`, `UPI`, `Card`.
   - Order payment state tracks `unpaid`, `partial`, `paid` with exact `paidPaise` and `balancePaise`.
   - Per-customer Dues view showing all unpaid/partial orders and quick collection.
5. **Catalog Management in Settings (Garments, Categories, Services)**
   - Add, rename (`en`, `mr`, `hi`), reorder (`sortOrder`), and hide/unhide garments, categories, and services in Settings, while preserving historical bill snapshots.
6. **Reports & Exports (CSV & PDF)**
   - Daily, weekly, and monthly sales summary (`Asia/Kolkata` business dates).
   - Collected vs pending breakdown (by payment mode), items/revenue by service, top customers.
   - Export reports to CSV (with spreadsheet formula-injection escaping) and PDF.
7. **Thermal & A4 Printing + Label Stickers**
   - Dedicated print views (`@media print` + print modal) for:
     - **58mm** thermal receipt
     - **80mm** thermal receipt
     - **A4** tax invoice with GST breakup (CGST/SGST or total GST)
     - **Per-item garment label stickers**
   - Generated **QR code** (and readable bill token) embedded on receipts and stickers.
8. **Unclaimed-Order Reminders & Overdue List**
   - Configurable unclaimed threshold (e.g., ready or past due for N days) and overdue filter on Dashboard/Orders with one-tap WhatsApp reminder.
9. **Pluggable WhatsApp Adapter**
   - `WhatsAppAdapter` interface with `WaMeDeepLinkAdapter` (active default) and `WhatsAppCloudApiAdapter` stub/implementation ready for Meta Cloud API credentials.
10. **Offline PWA & Idempotent Sync + Scheduled Backups**
    - IndexedDB (Dexie) local cache + outbox queue with client UUIDs, automatic background sync on reconnect, offline temporary bill numbers reconciled with atomic server counters, and online/offline/syncing status badge.
    - Manual JSON/CSV export & tested restore flow, plus scheduled daily PostgreSQL backup script (`pg_dump` / JSON snapshot) documented in `BACKUP_RESTORE.md`.
