-- Per-tenant branding: an optional cover/header image shown in the admin app.
alter table public.tenants
  add column if not exists cover_image_url text;
