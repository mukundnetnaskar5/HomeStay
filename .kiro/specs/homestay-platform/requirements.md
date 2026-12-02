# Requirements Document

## Introduction

This document defines the requirements for a **multi-tenant homestay management platform**. The product lets small homestays and resorts run their daily operations and market themselves online, replacing manual notebook-based record keeping.

The platform has two sides:
1. A **public marketing website** per homestay (photos, videos, rooms, amenities, WhatsApp inquiry).
2. An **admin portal** where the owner configures the property and records daily activity (guests, meals, extra services) and generates an accurate itemized bill at checkout.

A standout capability is **multilingual voice/text data entry** (Marathi, Hindi, English), so a non-technical owner can log activity simply by speaking or typing a sentence.

The system is designed as a **generic SaaS product** from day one: each homestay is an isolated tenant with its own data, configuration, and public page. **Gratitude Stays (Vengurla)** is the first customer.

Non-negotiable context:
- **Mobile-first**, since owners mostly use phones.
- **Offline-capable admin** that syncs when connectivity returns (property has reliable internet but occasional power outages).
- **Free-tier friendly** (Next.js on Vercel, Supabase for database/auth/storage, Groq for the LLM).

---

## Requirements

### Requirement 1: Multi-Tenancy & Tenant Isolation

**User Story:** As the product owner, I want each homestay to be an isolated tenant, so that I can onboard multiple homestays on the same platform without their data mixing.

#### Acceptance Criteria
1. WHEN a new homestay is onboarded THEN the system SHALL create a distinct tenant record with its own unique identifier and URL slug.
2. WHEN any admin user accesses data THEN the system SHALL return only data belonging to that user's tenant.
3. WHEN the public site is requested at `/{tenant-slug}` THEN the system SHALL display only that tenant's public content.
4. The system SHALL enforce tenant isolation at the database layer (row-level security) so that one tenant cannot read or modify another tenant's records.
5. WHEN a new tenant is added THEN no code changes SHALL be required to make the platform function for that tenant.

### Requirement 2: Admin Authentication & Roles

**User Story:** As a homestay owner, I want to securely log in to an admin area, so that only authorized staff can view and change my records.

#### Acceptance Criteria
1. WHEN a user submits valid credentials THEN the system SHALL authenticate them and grant access to their tenant's admin portal.
2. WHEN a user submits invalid credentials THEN the system SHALL deny access and show an error without revealing which field was wrong.
3. The system SHALL support at least two roles per tenant: `owner` (full access including configuration) and `staff` (daily entry access, no pricing/configuration changes).
4. WHEN an unauthenticated user requests any admin route THEN the system SHALL redirect them to the login page.
5. The system SHALL scope every authenticated session to exactly one tenant.

### Requirement 3: Property & Room Configuration

**User Story:** As an owner, I want to define my rooms and room types myself, so that the platform fits my property without developer help.

#### Acceptance Criteria
1. WHEN an owner creates a room type THEN the system SHALL store its name, description, capacity (guests), and amenities.
2. WHEN an owner creates a room THEN the system SHALL associate it with a room type and store a unique room name/number within the tenant.
3. The system SHALL allow owners to add, edit, and deactivate room types and rooms at any time.
4. WHEN a room is deactivated THEN the system SHALL retain its historical bookings and bills.
5. The system SHALL allow an owner to define a configurable list of amenities for the property.

### Requirement 4: Seasons & Seasonal Pricing

**User Story:** As an owner, I want prices to change by season, so that my rates reflect peak and off-peak periods automatically.

#### Acceptance Criteria
1. WHEN an owner defines a season THEN the system SHALL store a name and a start/end date range.
2. WHEN an owner sets a room-type rate THEN the system SHALL allow a different nightly rate per season.
3. WHEN a booking's dates fall within a season THEN the system SHALL apply that season's rates to room charges.
4. IF seasons overlap or a date has no defined season THEN the system SHALL apply a defined default/base rate and flag the configuration gap to the owner.
5. The system SHALL allow menu items and services to also carry season-specific prices.

### Requirement 5: Menu & Services Management

**User Story:** As an owner, I want to maintain my food menu and extra services with prices, so that charges are consistent and I don't have to remember them.

#### Acceptance Criteria
1. WHEN an owner adds a menu item THEN the system SHALL store its name, category (e.g., breakfast/lunch/dinner/beverage), and price (season-aware).
2. WHEN an owner adds a service THEN the system SHALL store its name, unit (per person / per item / flat), and price (season-aware).
3. The system SHALL allow menu items and services to be added, edited, and deactivated without deleting historical usage.
4. The system SHALL support multilingual display names for menu items (at minimum Marathi, Hindi, English) to aid voice matching.

### Requirement 6: Bookings

**User Story:** As an owner, I want to record guest bookings myself after a WhatsApp/phone inquiry, so that I can track who is arriving, when, and how many guests.

#### Acceptance Criteria
1. WHEN an owner creates a booking THEN the system SHALL store guest name, contact number, number of guests, assigned room(s), check-in date, check-out date, and any advance amount paid.
2. WHEN a booking overlaps an existing booking for the same room THEN the system SHALL warn about the conflict.
3. The system SHALL show a calendar/list of upcoming, current, and past bookings for the tenant.
4. WHEN a booking is created or updated THEN the system SHALL record who made the change and when.
5. The public site SHALL NOT process online payments; it SHALL only generate a WhatsApp inquiry message pre-filled with the guest's requested dates and guest count.

### Requirement 7: Daily Activity Entries

**User Story:** As an owner, I want to log what each guest/room consumed each day (meals and extra services), so that nothing is missed at checkout.

#### Acceptance Criteria
1. WHEN an owner logs an entry THEN the system SHALL associate it with a booking, a date, an item (menu item or service), and a quantity.
2. WHEN an entry is created THEN the system SHALL capture the price at time of entry based on the applicable season.
3. The system SHALL list all entries for a booking grouped by date.
4. WHEN an entry is edited or removed before checkout THEN the system SHALL update the running total accordingly.
5. The system SHALL allow entries to be created via manual form, typed text, or voice (see Requirement 9).

### Requirement 8: Checkout & Itemized Billing

**User Story:** As an owner, I want the system to calculate the final bill automatically, so that I stop making manual arithmetic errors at checkout.

#### Acceptance Criteria
1. WHEN an owner initiates checkout for a booking THEN the system SHALL produce an itemized bill containing: room charges (nights × seasonal rate), each logged meal, each logged service, and any taxes/discounts configured.
2. The system SHALL compute the balance as (total charges − advance paid) and display it clearly.
3. WHEN the bill is generated THEN the system SHALL allow the owner to review and adjust (add discount, remove an item) before finalizing.
4. WHEN a bill is finalized THEN the system SHALL lock the booking's entries and store an immutable record of the bill.
5. The system SHALL allow the finalized bill to be shared (e.g., as a printable/downloadable summary or WhatsApp message).

### Requirement 9: Multilingual Voice & Text AI Entry

**User Story:** As a non-technical owner, I want to speak or type a plain sentence in my own language and have the system create the right entry, so that record-keeping is effortless.

#### Acceptance Criteria
1. WHEN the owner speaks into the admin app THEN the system SHALL convert speech to text supporting Marathi, Hindi, and English.
2. WHEN the owner submits text or transcribed speech THEN the system SHALL use an LLM to extract structured data (room/booking, date, items, quantities, services) from the sentence.
3. WHEN the AI produces a proposed entry THEN the system SHALL display it for the owner to confirm or correct BEFORE it affects any bill.
4. IF the AI cannot confidently map an item to a configured menu item/service THEN the system SHALL ask the owner to pick from a list rather than guessing silently.
5. The system SHALL function for manual entry even if the AI service is unavailable.
6. The system SHALL never finalize a monetary charge from AI input without explicit owner confirmation.

### Requirement 10: Offline Support & Sync

**User Story:** As an owner, I want the admin app to keep working during power/internet outages, so that I can still record activity and sync later.

#### Acceptance Criteria
1. WHEN the device is offline THEN the system SHALL allow creating and editing daily entries and bookings locally.
2. WHEN connectivity is restored THEN the system SHALL automatically synchronize locally stored changes to the server.
3. IF a sync conflict occurs THEN the system SHALL resolve it using a defined strategy (last-write-wins with a visible record) and never silently drop data.
4. The system SHALL be installable as a PWA on the owner's phone.
5. WHEN offline THEN the system SHALL clearly indicate offline status and pending unsynced changes.

### Requirement 11: Public Marketing Website

**User Story:** As an owner, I want an attractive public page for my homestay that I can edit myself, so that I can advertise rooms, photos, and videos.

#### Acceptance Criteria
1. The system SHALL render a public page per tenant showing property name, description, amenities, room types, photo gallery, and video(s).
2. WHEN an owner updates public content or uploads media THEN the public page SHALL reflect the changes without a developer.
3. The public page SHALL include a WhatsApp inquiry button pre-filled with a message (optionally including selected dates/guests).
4. The public page SHALL be mobile-first and load acceptably on typical Indian mobile networks.
5. The system SHALL store uploaded photos/videos in tenant-scoped storage.

### Requirement 12: Internationalization (UI Language)

**User Story:** As an owner, I want the admin interface available in my language, so that I can use it comfortably.

#### Acceptance Criteria
1. The system SHALL support switching the admin UI language between at least English, Hindi, and Marathi.
2. WHEN a language is selected THEN the system SHALL persist that preference for the user.
3. The system SHALL default to English if no preference is set.

### Requirement 13: Non-Functional Requirements

#### Acceptance Criteria
1. **Hosting cost:** The system SHALL run on free tiers (Vercel + Supabase + Groq) for the initial deployment.
2. **Mobile-first:** All admin and public screens SHALL be usable on a phone screen (≤ 400px wide).
3. **Security:** The system SHALL store all secrets in environment variables, never in source control, and SHALL enforce tenant data isolation.
4. **Performance:** Public pages SHALL target a Largest Contentful Paint under ~3s on a mid-range mobile over 4G.
5. **Data safety:** The system SHALL not permanently delete financial records (bookings, finalized bills); deactivation/soft-delete SHALL be used instead.
6. **Extensibility:** The architecture SHALL allow adding new tenants, room types, menu items, services, and languages via data/configuration, not code changes.
