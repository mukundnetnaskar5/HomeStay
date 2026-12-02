-- =============================================================================
-- Homestay Platform — Phase 1 schema
-- Multi-tenant core, property config, seasons/pricing, bookings, entries, bills
-- Tenant isolation is enforced with Row-Level Security (RLS).
-- This migration is written to be safely re-runnable.
-- =============================================================================

-- Extensions ------------------------------------------------------------------
create extension if not exists pgcrypto;  -- gen_random_uuid()

-- Enums -----------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('owner', 'staff');
  end if;
  if not exists (select 1 from pg_type where typname = 'booking_status') then
    create type booking_status as enum ('confirmed', 'checked_in', 'checked_out', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'menu_category') then
    create type menu_category as enum ('breakfast', 'lunch', 'dinner', 'beverage', 'other');
  end if;
  if not exists (select 1 from pg_type where typname = 'service_unit') then
    create type service_unit as enum ('per_person', 'per_item', 'flat');
  end if;
  if not exists (select 1 from pg_type where typname = 'bill_status') then
    create type bill_status as enum ('draft', 'finalized');
  end if;
  if not exists (select 1 from pg_type where typname = 'entry_kind') then
    create type entry_kind as enum ('menu', 'service');
  end if;
  if not exists (select 1 from pg_type where typname = 'entry_source') then
    create type entry_source as enum ('manual', 'text', 'voice');
  end if;
  if not exists (select 1 from pg_type where typname = 'line_item_type') then
    create type line_item_type as enum ('room', 'menu', 'service', 'discount', 'tax');
  end if;
end $$;

-- Shared updated_at trigger ---------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- Core tenancy & auth
-- =============================================================================

create table if not exists public.tenants (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null,
  description    text,
  contact_phone  text,
  default_locale text not null default 'en',
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  full_name        text,
  preferred_locale text not null default 'en',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.memberships (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       user_role not null default 'staff',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships(user_id);
create index if not exists memberships_tenant_idx on public.memberships(tenant_id);

-- =============================================================================
-- Property configuration
-- =============================================================================

create table if not exists public.amenities (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  name       text not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, name)
);
create index if not exists amenities_tenant_idx on public.amenities(tenant_id);

create table if not exists public.room_types (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  name        text not null,
  description text,
  capacity    integer not null default 1 check (capacity >= 1),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, name)
);
create index if not exists room_types_tenant_idx on public.room_types(tenant_id);

create table if not exists public.room_type_amenities (
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  amenity_id   uuid not null references public.amenities(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (room_type_id, amenity_id)
);
create index if not exists rta_tenant_idx on public.room_type_amenities(tenant_id);

create table if not exists public.rooms (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete restrict,
  name         text not null,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, name)
);
create index if not exists rooms_tenant_idx on public.rooms(tenant_id);

-- =============================================================================
-- Seasons & pricing
-- =============================================================================

create table if not exists public.seasons (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  name       text not null,
  start_date date,
  end_date   date,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (is_default and start_date is null and end_date is null)
    or (not is_default and start_date is not null and end_date is not null and end_date >= start_date)
  )
);
create index if not exists seasons_tenant_idx on public.seasons(tenant_id);
-- Only one default ("base") season per tenant
create unique index if not exists seasons_one_default_per_tenant
  on public.seasons(tenant_id) where is_default;

create table if not exists public.room_type_rates (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  season_id    uuid not null references public.seasons(id) on delete cascade,
  nightly_rate numeric(12,2) not null default 0 check (nightly_rate >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (room_type_id, season_id)
);
create index if not exists rtr_tenant_idx on public.room_type_rates(tenant_id);

create table if not exists public.menu_items (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  name       text not null,
  category   menu_category not null default 'other',
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, name)
);
create index if not exists menu_items_tenant_idx on public.menu_items(tenant_id);

create table if not exists public.menu_item_names (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  locale       text not null,
  display_name text not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (menu_item_id, locale)
);
create index if not exists min_tenant_idx on public.menu_item_names(tenant_id);

create table if not exists public.menu_item_prices (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  season_id    uuid not null references public.seasons(id) on delete cascade,
  price        numeric(12,2) not null default 0 check (price >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (menu_item_id, season_id)
);
create index if not exists mip_tenant_idx on public.menu_item_prices(tenant_id);

create table if not exists public.services (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  name       text not null,
  unit       service_unit not null default 'per_item',
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, name)
);
create index if not exists services_tenant_idx on public.services(tenant_id);

create table if not exists public.service_names (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  service_id   uuid not null references public.services(id) on delete cascade,
  locale       text not null,
  display_name text not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (service_id, locale)
);
create index if not exists sn_tenant_idx on public.service_names(tenant_id);

create table if not exists public.service_prices (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete cascade,
  season_id  uuid not null references public.seasons(id) on delete cascade,
  price      numeric(12,2) not null default 0 check (price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (service_id, season_id)
);
create index if not exists sp_tenant_idx on public.service_prices(tenant_id);

-- =============================================================================
-- Bookings & activity
-- =============================================================================

create table if not exists public.bookings (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  guest_name     text not null,
  guest_phone    text,
  guest_count    integer not null default 1 check (guest_count >= 1),
  check_in       date not null,
  check_out      date not null,
  advance_amount numeric(12,2) not null default 0 check (advance_amount >= 0),
  status         booking_status not null default 'confirmed',
  created_by     uuid references auth.users(id),
  updated_by     uuid references auth.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (check_out > check_in)
);
create index if not exists bookings_tenant_idx on public.bookings(tenant_id);
create index if not exists bookings_dates_idx on public.bookings(tenant_id, check_in, check_out);

create table if not exists public.booking_rooms (
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  booking_id uuid not null references public.bookings(id) on delete cascade,
  room_id    uuid not null references public.rooms(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (booking_id, room_id)
);
create index if not exists booking_rooms_tenant_idx on public.booking_rooms(tenant_id);
create index if not exists booking_rooms_room_idx on public.booking_rooms(room_id);

create table if not exists public.daily_entries (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  entry_date  date not null,
  kind        entry_kind not null,
  ref_id      uuid,                       -- menu_item or service id (soft reference)
  description text,
  quantity    numeric(12,2) not null default 1 check (quantity > 0),
  unit_price  numeric(12,2) not null default 0 check (unit_price >= 0),
  source      entry_source not null default 'manual',
  created_by  uuid references auth.users(id),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists daily_entries_tenant_idx on public.daily_entries(tenant_id);
create index if not exists daily_entries_booking_idx on public.daily_entries(booking_id);

-- =============================================================================
-- Billing
-- =============================================================================

create table if not exists public.bills (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  booking_id     uuid not null references public.bookings(id) on delete cascade,
  subtotal       numeric(12,2) not null default 0,
  discount       numeric(12,2) not null default 0 check (discount >= 0),
  tax            numeric(12,2) not null default 0 check (tax >= 0),
  total          numeric(12,2) not null default 0,
  advance_amount numeric(12,2) not null default 0,
  balance        numeric(12,2) not null default 0,
  status         bill_status not null default 'draft',
  finalized_at   timestamptz,
  created_by     uuid references auth.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (booking_id)
);
create index if not exists bills_tenant_idx on public.bills(tenant_id);

create table if not exists public.bill_line_items (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  bill_id     uuid not null references public.bills(id) on delete cascade,
  type        line_item_type not null,
  description text not null,
  quantity    numeric(12,2) not null default 1,
  unit_price  numeric(12,2) not null default 0,
  amount      numeric(12,2) not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists bli_tenant_idx on public.bill_line_items(tenant_id);
create index if not exists bli_bill_idx on public.bill_line_items(bill_id);

-- =============================================================================
-- updated_at triggers
-- =============================================================================
do $$
declare
  t text;
  tables_with_updated_at text[] := array[
    'tenants','profiles','memberships','amenities','room_types','rooms',
    'seasons','room_type_rates','menu_items','menu_item_names','menu_item_prices',
    'services','service_names','service_prices','bookings','daily_entries','bills'
  ];
begin
  foreach t in array tables_with_updated_at loop
    execute format('drop trigger if exists trg_set_updated_at on public.%I;', t);
    execute format(
      'create trigger trg_set_updated_at before update on public.%I
         for each row execute function public.set_updated_at();', t);
  end loop;
end $$;

-- =============================================================================
-- RLS helper functions (SECURITY DEFINER — bypass RLS to avoid recursion)
-- =============================================================================
create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = p_tenant_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_tenant_owner(p_tenant_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public, pg_catalog
as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

revoke all on function public.is_tenant_member(uuid) from public;
revoke all on function public.is_tenant_owner(uuid) from public;
grant execute on function public.is_tenant_member(uuid) to authenticated;
grant execute on function public.is_tenant_owner(uuid) to authenticated;

-- =============================================================================
-- Enable RLS + policies
-- =============================================================================

-- tenants: members read, owners update (create/delete via service role only)
alter table public.tenants enable row level security;
drop policy if exists tenants_select on public.tenants;
create policy tenants_select on public.tenants
  for select to authenticated using (public.is_tenant_member(id));
drop policy if exists tenants_update on public.tenants;
create policy tenants_update on public.tenants
  for update to authenticated
  using (public.is_tenant_owner(id)) with check (public.is_tenant_owner(id));

-- profiles: a user manages only their own profile row
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid());
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- memberships: user sees own rows; owner manages tenant members
alter table public.memberships enable row level security;
drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships
  for select to authenticated
  using (user_id = auth.uid() or public.is_tenant_owner(tenant_id));
drop policy if exists memberships_insert on public.memberships;
create policy memberships_insert on public.memberships
  for insert to authenticated with check (public.is_tenant_owner(tenant_id));
drop policy if exists memberships_update on public.memberships;
create policy memberships_update on public.memberships
  for update to authenticated
  using (public.is_tenant_owner(tenant_id)) with check (public.is_tenant_owner(tenant_id));
drop policy if exists memberships_delete on public.memberships;
create policy memberships_delete on public.memberships
  for delete to authenticated using (public.is_tenant_owner(tenant_id));

-- Config/pricing tables: members read, OWNERS write
do $$
declare
  t text;
  config_tables text[] := array[
    'amenities','room_types','room_type_amenities','rooms','seasons',
    'room_type_rates','menu_items','menu_item_names','menu_item_prices',
    'services','service_names','service_prices'
  ];
begin
  foreach t in array config_tables loop
    execute format('alter table public.%I enable row level security;', t);

    execute format('drop policy if exists %I on public.%I;', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (public.is_tenant_member(tenant_id));', t || '_select', t);

    execute format('drop policy if exists %I on public.%I;', t || '_insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check (public.is_tenant_owner(tenant_id));', t || '_insert', t);

    execute format('drop policy if exists %I on public.%I;', t || '_update', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using (public.is_tenant_owner(tenant_id))
         with check (public.is_tenant_owner(tenant_id));', t || '_update', t);

    execute format('drop policy if exists %I on public.%I;', t || '_delete', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using (public.is_tenant_owner(tenant_id));', t || '_delete', t);
  end loop;
end $$;

-- Operational tables: any tenant MEMBER (owner or staff) can read & write
do $$
declare
  t text;
  ops_tables text[] := array[
    'bookings','booking_rooms','daily_entries','bills','bill_line_items'
  ];
begin
  foreach t in array ops_tables loop
    execute format('alter table public.%I enable row level security;', t);

    execute format('drop policy if exists %I on public.%I;', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (public.is_tenant_member(tenant_id));', t || '_select', t);

    execute format('drop policy if exists %I on public.%I;', t || '_insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check (public.is_tenant_member(tenant_id));', t || '_insert', t);

    execute format('drop policy if exists %I on public.%I;', t || '_update', t);
    execute format(
      'create policy %I on public.%I for update to authenticated
         using (public.is_tenant_member(tenant_id))
         with check (public.is_tenant_member(tenant_id));', t || '_update', t);

    execute format('drop policy if exists %I on public.%I;', t || '_delete', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated
         using (public.is_tenant_member(tenant_id));', t || '_delete', t);
  end loop;
end $$;

-- =============================================================================
-- Grants (RLS still gates every row; grants just allow the attempt)
-- =============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
