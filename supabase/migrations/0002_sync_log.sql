-- =============================================================================
-- Sync log — records versions overwritten (or client changes discarded) during
-- offline outbox sync, so a last-write-wins resolution never silently loses data.
-- =============================================================================

create table if not exists public.sync_log (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  entity     text not null,
  entity_id  uuid,
  op         text not null,
  resolution text not null default 'applied', -- applied | discarded_stale
  previous   jsonb,
  incoming   jsonb,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
create index if not exists sync_log_tenant_idx on public.sync_log(tenant_id);
create index if not exists sync_log_entity_idx on public.sync_log(entity, entity_id);

alter table public.sync_log enable row level security;

drop policy if exists sync_log_select on public.sync_log;
create policy sync_log_select on public.sync_log
  for select to authenticated using (public.is_tenant_member(tenant_id));

drop policy if exists sync_log_insert on public.sync_log;
create policy sync_log_insert on public.sync_log
  for insert to authenticated with check (public.is_tenant_member(tenant_id));

grant select, insert on public.sync_log to authenticated;
