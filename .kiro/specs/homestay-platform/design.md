# Design Document

## Overview

This document describes the technical design for the multi-tenant homestay management platform defined in `requirements.md`. It covers the full product architecture so decisions stay consistent, while the `tasks.md` plan sequences the work into phases. **Phase 1 focuses on the foundation + admin core + bookings + checkout billing**; later phases add AI entry, offline sync, and the public site.

### Design Goals
- **Single codebase, single deploy** (Next.js full-stack) to stay simple and cheap.
- **Multi-tenant by construction** using a `tenant_id` on every row plus Postgres Row-Level Security (RLS).
- **Configuration over code** so new tenants, rooms, menus, services, seasons, and languages are data.
- **Money is sacred**: bills are derived from immutable priced line items; AI never finalizes charges without confirmation; financial records are soft-deleted only.
- **Mobile-first and offline-capable** admin, installable as a PWA.
- **Free-tier friendly**: Vercel (hosting) + Supabase (Postgres/Auth/Storage) + Groq (LLM).

---

## Technology Stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | **Next.js (App Router)** | Public site + admin + API in one app |
| Language | **TypeScript** | Type safety across client/server |
| UI | **React + Tailwind CSS + shadcn/ui** | Mobile-first components |
| Database | **Supabase Postgres** | With RLS for tenant isolation |
| Auth | **Supabase Auth** | Email/password; roles via membership table |
| File storage | **Supabase Storage** | Tenant-scoped photo/video buckets |
| Server access | **Supabase JS client** | Publishable key (browser) + Secret key (server only) |
| LLM | **Groq** (Llama 3.x) | Structured extraction from multilingual text |
| Speech-to-text | **Web Speech API** (browser) with graceful fallback | Free, supports hi-IN/mr-IN/en-IN |
| Offline store | **IndexedDB via Dexie.js** | Local entries + outbox for sync |
| PWA | **next-pwa / service worker** | Installable, offline shell |
| i18n | **next-intl** | en, hi, mr |
| Validation | **Zod** | Shared input + AI output schemas |
| Hosting | **Vercel** | Free tier |

Minimum runtime: Node.js 18.18+ (local machine has v20.19.6 — OK).

---

## Architecture

### High-level

```
                    ┌─────────────────────────────────────────┐
                    │              Next.js App                 │
                    │                                          │
 Public visitor ───▶│  /(public)/[tenant]   (SSG/ISR pages)    │
                    │                                          │
 Owner / staff  ───▶│  /(admin)/...         (auth-gated SPA)   │
                    │        │                                 │
                    │        ├── Server Actions / Route Handlers│
                    │        │        │            │           │
                    └────────┼────────┼────────────┼───────────┘
                             │        │            │
                             ▼        ▼            ▼
                      Supabase   Supabase      Groq LLM
                      Postgres   Auth/Storage  (text→JSON)
                      (+ RLS)
```

### Route structure (App Router)

```
app/
  (public)/
    [tenant]/            # public marketing page per tenant slug
      page.tsx
      rooms/page.tsx
  (admin)/
    login/page.tsx
    dashboard/page.tsx
    rooms/                # room types & rooms config
    seasons/              # seasons & seasonal rates
    menu/                 # menu items
    services/             # extra services
    bookings/             # list, create, detail
    bookings/[id]/        # daily entries + checkout
    settings/             # tenant profile, users, language
  api/
    ai/parse-entry/route.ts   # Groq structured extraction (server only)
    sync/route.ts             # offline batch sync (later phase)
```

### Multi-tenancy model

- Every tenant-owned table has a `tenant_id uuid` column.
- **RLS policies** restrict rows to the caller's tenant, derived from their membership. Users can only see rows where `tenant_id` matches a tenant they belong to.
- Public pages read data using the publishable key but only through views/policies that expose **public-safe** fields for the requested tenant slug.
- The **secret key** is used only in server code (e.g., admin onboarding, migrations), bypassing RLS deliberately and never shipped to the browser.
- Tenant is resolved for the public site from the URL slug; for admin, from the authenticated user's membership.

---

## Data Model

> All tables include `id uuid pk`, `created_at`, `updated_at`. Tenant-owned tables include `tenant_id`. Financial/history tables use `is_active`/`status` soft-delete instead of hard deletes.

### Core tenancy & auth
- **tenants**: `id`, `slug` (unique), `name`, `description`, `contact_phone` (WhatsApp), `default_locale`, `is_active`
- **profiles**: `id` (= Supabase auth user id), `full_name`, `preferred_locale`
- **memberships**: `tenant_id`, `user_id`, `role` (`owner` | `staff`) — links a user to a tenant with a role

### Property configuration
- **amenities**: `tenant_id`, `name`, `is_active`
- **room_types**: `tenant_id`, `name`, `description`, `capacity`, `is_active`
- **room_type_amenities**: `room_type_id`, `amenity_id` (join)
- **rooms**: `tenant_id`, `room_type_id`, `name` (unique per tenant), `is_active`

### Seasons & pricing
- **seasons**: `tenant_id`, `name`, `start_date`, `end_date`, `is_default` (base/fallback)
- **room_type_rates**: `tenant_id`, `room_type_id`, `season_id`, `nightly_rate`
- **menu_items**: `tenant_id`, `name`, `category` (`breakfast|lunch|dinner|beverage|other`), `is_active`
- **menu_item_names**: `menu_item_id`, `locale`, `display_name` (multilingual, for voice matching)
- **menu_item_prices**: `menu_item_id`, `season_id`, `price`
- **services**: `tenant_id`, `name`, `unit` (`per_person|per_item|flat`), `is_active`
- **service_names**: `service_id`, `locale`, `display_name`
- **service_prices**: `service_id`, `season_id`, `price`

### Bookings & activity
- **bookings**: `tenant_id`, `guest_name`, `guest_phone`, `guest_count`, `check_in`, `check_out`, `advance_amount`, `status` (`confirmed|checked_in|checked_out|cancelled`), `created_by`
- **booking_rooms**: `booking_id`, `room_id` (supports multiple rooms per booking)
- **daily_entries**: `tenant_id`, `booking_id`, `entry_date`, `kind` (`menu|service`), `ref_id` (menu_item/service id), `description`, `quantity`, `unit_price` (captured at entry), `source` (`manual|text|voice`), `created_by`, `is_active`

### Billing
- **bills**: `tenant_id`, `booking_id`, `subtotal`, `discount`, `tax`, `total`, `advance_amount`, `balance`, `status` (`draft|finalized`), `finalized_at`, `created_by`
- **bill_line_items**: `bill_id`, `type` (`room|menu|service|discount|tax`), `description`, `quantity`, `unit_price`, `amount` — immutable snapshot copied at finalization

### Pricing resolution logic
For a given date and item:
1. Find the season whose `[start_date, end_date]` contains the date.
2. If none, use the season flagged `is_default`.
3. Look up the price for (item, season). If missing, surface a configuration warning to the owner.
Room charges = Σ over nights of the room type's seasonal nightly rate for that night.

---

## Authentication & Authorization

- **Supabase Auth** (email/password) issues sessions; Next.js middleware guards `(admin)` routes and redirects unauthenticated users to `/login`.
- After login, the app loads the user's **membership** to determine `tenant_id` and `role`.
- **RLS** is the real enforcement layer: policies check that the row's `tenant_id` is one the user is a member of; configuration/pricing writes are additionally restricted to `role = 'owner'`.
- The **secret key** is only used by trusted server routines (tenant onboarding, admin provisioning) and never exposed client-side.
- Error messages are generic on failed login (no field-specific disclosure).

---

## AI Voice/Text Entry Pipeline (later phase, designed now)

```
Owner speaks/types
      │
      ▼
Web Speech API (mr-IN/hi-IN/en-IN) ──▶ transcript text
      │ (or typed text directly)
      ▼
POST /api/ai/parse-entry  (server, Groq secret key)
      │  prompt includes this tenant's menu items + services (with multilingual names)
      ▼
Groq returns strict JSON (validated by Zod schema):
   { bookingHint, date, items:[{matchedId|null, rawText, quantity, kind}] }
      │
      ▼
Confirmation UI: owner reviews proposed entries,
fixes any unmatched item via picker, then taps Confirm
      │
      ▼
daily_entries written with source='voice'|'text'
```

Safeguards (from Requirement 9):
- The LLM is constrained to **match against the tenant's configured items**; unknown items are returned as `matchedId: null` and must be resolved by the owner.
- Nothing is written to `daily_entries` or a bill until the owner confirms.
- Manual entry remains fully available if Groq is unreachable.

---

## Offline Support & Sync (later phase, designed now)

- **Dexie.js (IndexedDB)** mirrors the tables needed for daily operation (bookings, daily_entries, reference data).
- Writes made offline go to a local **outbox** with a client-generated UUID and timestamp.
- A **service worker** caches the admin app shell and reference data so the app loads offline.
- On reconnect, a **sync engine** posts outbox items to `/api/sync` in order.
- **Conflict strategy**: last-write-wins by `updated_at`, but overwritten versions are kept in a `sync_log` so nothing is silently lost; the UI surfaces conflicts.
- Client UUIDs make sync **idempotent** (safe retries, no duplicates).
- UI shows an **offline badge** and a **pending-changes count**.

---

## Public Marketing Website

- Rendered with **ISR** (static with periodic/revalidate-on-update) for speed on mobile networks.
- Content (name, description, amenities, room types, gallery) is read from the tenant's data; owners edit it from the admin **settings** and **rooms** screens, and uploads go to **Supabase Storage** (tenant-scoped path).
- A **WhatsApp inquiry button** builds a `https://wa.me/<number>?text=...` link pre-filled with property name and optionally the visitor's chosen dates/guest count. No payment processing.

---

## Internationalization

- **next-intl** with message catalogs for `en`, `hi`, `mr`.
- Admin UI language is chosen per user and stored on `profiles.preferred_locale`; defaults to English.
- Tenant content (menu/service names) is separately multilingual via the `*_names` tables to support both display and AI matching.

---

## Error Handling

- **Validation**: all inputs validated with Zod on the server; friendly field-level messages on the client.
- **AI**: timeouts and malformed JSON from Groq fall back to manual entry with a clear notice.
- **Offline/sync**: failed syncs retry with backoff; persistent failures are flagged to the user, never dropped.
- **Pricing gaps**: missing season/price is shown as a warning at the point of use rather than crashing or guessing.
- **Auth**: session expiry redirects to login preserving return path.

---

## Security Considerations

- Secret key and Groq key live only in server environment variables (`.env.local` locally, Vercel/Supabase env in prod); never in client bundles or Git.
- RLS enforced on **every** tenant table (default-deny), verified by tests.
- Publishable key is safe for the browser **only because** RLS is on — this is a hard requirement, not optional.
- Storage buckets use tenant-scoped paths and access policies.
- File uploads validated for type/size; media served via Supabase Storage URLs.
- No financial record is hard-deleted; `is_active`/`status` used throughout.

---

## Testing Strategy

- **Unit**: pricing/season resolution, bill computation (nights × rate + items − advance), Zod schemas, AI-output parsing.
- **RLS/integration**: verify a user from tenant A cannot read/write tenant B's rows.
- **Billing correctness**: golden-file tests for representative checkout scenarios (the core value of the product).
- **E2E (later)**: create booking → log entries → checkout → bill matches expected total.
- Framework: Vitest for unit; Playwright for E2E in a later phase. (No tests added unless part of a task.)

---

## Phase Mapping

| Phase | Scope | Requirements |
|---|---|---|
| 1 | Foundation (scaffold, schema, RLS, auth), admin config (rooms, seasons, menu, services), bookings, daily entries, checkout billing | R1–R8, R13 |
| 2 | Multilingual voice/text AI entry | R9, R12 |
| 3 | Offline support & PWA sync | R10 |
| 4 | Public marketing website + media | R11 |

Phase 1 delivers the owner's core pain relief (accurate checkout bills) end-to-end.
