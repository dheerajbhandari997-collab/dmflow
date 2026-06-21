-- AI DM Assistant settings (Module 2). One row per org. Org-scoped via RLS.
create table if not exists ai_settings (
  org_id uuid primary key references organizations(id) on delete cascade,
  enabled boolean not null default false,
  tone text,
  language text,
  emojis boolean not null default true,
  products text,
  custom_instructions text,
  updated_at timestamptz not null default now()
);

alter table ai_settings enable row level security;

create policy ai_settings_org on ai_settings for all
  using (org_id in (select user_org_ids()))
  with check (org_id in (select user_org_ids()));

grant all on ai_settings to anon, authenticated, service_role;

-- Log of AI auto-replies (analytics + admin panel).
create table if not exists ai_messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  ig_account_id text,
  sender_id text,
  inbound_text text,
  intent text,
  ai_reply text,
  escalated boolean not null default false,
  status text not null default 'sent',   -- sent | failed | skipped
  error text,
  created_at timestamptz not null default now()
);
alter table ai_messages enable row level security;
create policy ai_messages_org on ai_messages for all
  using (org_id in (select user_org_ids()))
  with check (org_id in (select user_org_ids()));
grant all on ai_messages to anon, authenticated, service_role;
