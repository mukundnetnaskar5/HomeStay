# Implementation Plan

This plan sequences the build. **Phase 1** (tasks 1–10) delivers the owner's core value end-to-end: configure the property, record bookings and daily activity, and generate an accurate checkout bill. Phases 2–4 are listed as a roadmap and will be detailed when we reach them.

Each task is incremental, builds on prior tasks, and references the requirements it satisfies.

---

## Phase 1 — Foundation, Admin Core, Bookings & Billing

- [x] 1. Scaffold the Next.js project and base tooling
  - Create a Next.js (App Router, TypeScript) app in the workspace with Tailwind CSS
  - Add shadcn/ui, Zod, and the Supabase JS client
  - Set up `.env.local.example` (URL, publishable key, secret key, DB password placeholders) and ensure `.env.local` is gitignored
  - Configure route groups `(public)` and `(admin)` and a mobile-first layout shell
  - Add a health-check page to confirm the app runs locally
  - _Requirements: 13.1, 13.2, 13.3_

- [x] 2. Create the database schema and Row-Level Security
  - Write SQL migrations for all Phase 1 tables: tenants, profiles, memberships, amenities, room_types, room_type_amenities, rooms, seasons, room_type_rates, menu_items, menu_item_names, menu_item_prices, services, service_names, service_prices, bookings, booking_rooms, daily_entries, bills, bill_line_items
  - Add `tenant_id`, timestamps, and soft-delete/status columns per the design
  - Enable RLS on every tenant table with default-deny policies scoped by membership; restrict config/pricing writes to `owner`
  - Apply migrations to the Supabase project
  - _Requirements: 1.1, 1.2, 1.4, 2.5, 13.3, 13.5_

- [x] 3. Implement Supabase clients and tenant resolution
  - Create a browser client (publishable key) and a server-only client (secret key) with a guard that prevents the secret key from leaking to the client bundle
  - Implement tenant resolution: from the authenticated user's membership (admin) and from URL slug (public, later)
  - Add typed helpers for current tenant + role
  - _Requirements: 1.2, 1.3, 2.5, 13.3_

- [x] 4. Build authentication and route protection
  - Implement email/password login against Supabase Auth with a generic-error login form
  - Add middleware to guard `(admin)` routes and redirect unauthenticated users to `/login`
  - Load membership (tenant_id + role) into session context after login
  - Add a seed/onboarding script (server, secret key) to create the first tenant (Gratitude Stays), an owner user, and membership
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 5. Property configuration: amenities, room types, and rooms
  - CRUD UI + server actions for amenities (owner only)
  - CRUD UI + server actions for room types (name, description, capacity, amenities) with deactivate
  - CRUD UI + server actions for rooms (name/number, room type) with deactivate
  - Enforce unique room name per tenant; retain history on deactivate
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [x] 6. Seasons and seasonal pricing
  - CRUD UI for seasons (name, date range, default flag)
  - UI to set nightly rate per room type per season
  - Implement the pricing-resolution function (date → season → price; fallback to default; warn on gaps) as a tested, shared module
  - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 7. Menu and services management
  - CRUD UI for menu items (name, category) with multilingual display names (en/hi/mr) and per-season prices
  - CRUD UI for services (name, unit, per-season prices) with multilingual display names
  - Deactivate without deleting historical usage
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 4.5_

- [x] 8. Bookings
  - Create/edit booking form: guest name, phone, guest count, one or more rooms, check-in/out, advance amount
  - Overlap detection warning when a room is double-booked
  - Bookings list/calendar view (upcoming, current, past) with status
  - Record created_by / updated_by and timestamps
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 9. Daily activity entries
  - On a booking detail page, add entries (menu item or service) with quantity and date, capturing unit_price from the seasonal price at entry time
  - List entries grouped by date with running subtotal
  - Edit/remove entries (soft-delete) before checkout and update totals
  - Manual form entry now; `source` field prepared for text/voice later
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 10. Checkout and itemized billing
  - Generate a draft bill: room charges (Σ nights × seasonal rate per assigned room) + menu entries + service entries
  - Optional per-tenant discount and tax (GST) fields, off by default
  - Compute balance = total − advance; allow review/adjust before finalizing
  - Finalize: snapshot immutable bill_line_items, lock the booking's entries, set booking status to checked_out
  - Produce a printable/shareable summary and a pre-filled WhatsApp message option
  - Unit tests for representative billing scenarios (the core correctness guarantee)
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 6.5, 13.5_

---

## Phase 2 — Multilingual Voice & Text AI Entry

- [x] 11. Groq client and structured parse module
  - Add a server-only Groq client using `GROQ_API_KEY` (validated in `env.server.ts`), with a configurable model and sensible timeout
  - Define a strict Zod output schema for a parsed entry batch: `{ entryDate, items: [{ rawText, kind: 'menu'|'service'|null, matchedId: string|null, quantity }] }`
  - Implement a pure prompt builder that embeds the tenant's active menu items and services (id + multilingual display names) and instructs the model to match only against those ids, returning `matchedId: null` for anything uncertain
  - Implement `parseEntryText(text, tenantItems)` that calls Groq, parses/validates JSON, and fails safe (returns a typed error) on timeout or malformed output
  - Unit-test the prompt builder and the output validation/mapping with fixture responses
  - _Requirements: 9.2, 9.4, 9.5_

- [x] 12. Entry-parse API route
  - Add `POST /api/ai/parse-entry` (server, Node runtime) that authenticates the caller, resolves the tenant, loads the tenant's active menu items + services with localized names, and calls `parseEntryText`
  - Return proposed entries with resolved display names and unit-price previews (using the existing seasonal price resolution for the given date)
  - Never write to the database from this route; it only proposes
  - Handle AI-unavailable with a clear, typed response so the UI can fall back to manual entry
  - _Requirements: 9.2, 9.4, 9.5, 9.6_

- [x] 13. Text entry + confirmation UI
  - On the booking detail page, add a "Type what was consumed" box (free text in any language) that calls the parse API
  - Render proposed entries in a confirmation list: matched items show name + qty + price; unmatched items show a picker to choose the correct menu item/service (or discard)
  - Require explicit confirmation; on confirm, reuse the Task 9 `addEntry` path to persist with `source: 'text'`
  - Keep the manual add form fully available alongside it
  - _Requirements: 9.2, 9.3, 9.4, 9.6, 7.5_

- [x] 14. Voice input
  - Add a mic button using the browser Web Speech API with language selection (mr-IN / hi-IN / en-IN)
  - Stream the transcript into the same parse → confirm flow used for text, tagging persisted entries `source: 'voice'`
  - Detect unsupported browsers and gracefully fall back to text input, with a clear message
  - _Requirements: 9.1, 9.3, 9.6_

- [x] 15. Admin UI internationalization (next-intl)
  - Add `next-intl` with message catalogs for `en`, `hi`, `mr`
  - Add a language switcher that persists the choice to `profiles.preferred_locale`; default to English
  - Localize the primary admin screens (nav, bookings, entries, checkout) using the catalogs
  - _Requirements: 12.1, 12.2, 12.3_

- [x] 16. Phase 2 safeguards and verification
  - Confirm no monetary charge is ever written without explicit confirmation (covered by the confirm step)
  - Verify manual entry still works end-to-end when the AI service is unavailable
  - Add tests for item-matching edge cases (ambiguous names, unmatched items, multilingual input)
  - _Requirements: 9.3, 9.4, 9.5, 9.6_

## Phase 3 — Offline Support & PWA Sync

- [x] 17. PWA shell and installability
  - Add a web app manifest (name, icons, theme, display standalone) and register a service worker
  - Cache the admin app shell and static assets for offline loads
  - Make the app installable on the owner's phone; verify the install prompt and offline cold-load
  - _Requirements: 10.4_

- [x] 18. Local data store (Dexie / IndexedDB)
  - Add Dexie with a schema mirroring the tables needed offline: bookings, booking_rooms, daily_entries, plus read-only reference data (rooms, room_types, seasons, room_type_rates, menu_items + prices, services + prices)
  - On load while online, refresh the cached reference data for the tenant
  - Provide typed read helpers the UI can use regardless of connectivity
  - _Requirements: 10.1_

- [x] 19. Offline-capable writes (outbox)
  - Route daily-entry and booking create/edit through a local outbox: writes get a client-generated UUID and timestamp and are applied optimistically to the local store
  - When online, writes also go straight to the server; when offline, they queue
  - Show optimistic results immediately so the owner can keep working during an outage
  - _Requirements: 10.1, 10.5_

- [x] 20. Sync engine and endpoint
  - Add `POST /api/sync` that accepts a batch of outbox items and upserts idempotently by client UUID (safe to retry, no duplicates)
  - Resolve conflicts with last-write-wins by `updated_at`, recording overwritten versions in a `sync_log` so nothing is silently lost
  - On reconnect, flush the outbox in order with retry/backoff
  - _Requirements: 10.2, 10.3_

- [~] 21. Sync status UI
  - Add an offline badge and a pending-changes counter in the admin shell
  - Surface sync conflicts to the owner and offer a manual "Sync now" action
  - _Requirements: 10.3, 10.5_

- [x] 22. Phase 3 verification
  - Test outbox idempotency (replayed batches don't duplicate) and conflict logging
  - Exercise an offline create → reconnect → sync cycle end-to-end
  - _Requirements: 10.2, 10.3_

## Phase 4 — Public Marketing Website (roadmap)
- ISR tenant pages: property info, amenities, room types, photo/video gallery
- Owner-editable content + Supabase Storage uploads (tenant-scoped)
- WhatsApp inquiry button pre-filled with dates/guests
- _Requirements: 11.*_
