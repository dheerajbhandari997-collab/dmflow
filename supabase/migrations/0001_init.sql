-- DMFlow initial schema. Multi-tenant; every tenant table carries org_id and is
-- guarded by RLS so a user only ever sees rows for orgs they belong to.
-- The webhook + Inngest workers use the service-role key, which bypasses RLS.

create extension if not exists "pgcrypto";

-- ---------- Tenancy ----------
create table organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

create table memberships (
  org_id   uuid not null references organizations(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  role     text not null default 'owner' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

-- Helper: org ids the current user belongs to (used by RLS policies).
create or replace function public.user_org_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select org_id from memberships where user_id = auth.uid()
$$;

-- ---------- Instagram connections ----------
create table instagram_accounts (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references organizations(id) on delete cascade,
  ig_user_id        text not null unique,
  username          text,
  access_token_enc  text,                 -- AES-GCM encrypted long-lived token
  token_expires_at  timestamptz,
  webhook_subscribed boolean not null default false,
  created_at        timestamptz not null default now()
);
create index on instagram_accounts(org_id);

-- ---------- Automations ----------
create table automations (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  ig_account_id uuid not null references instagram_accounts(id) on delete cascade,
  name          text not null,
  status        text not null default 'paused' check (status in ('active','paused')),
  created_at    timestamptz not null default now()
);
create index on automations(org_id);
create index on automations(ig_account_id);

create table triggers (
  id            uuid primary key default gen_random_uuid(),
  automation_id uuid not null references automations(id) on delete cascade,
  media_scope   text not null default 'any' check (media_scope in ('any','specific')),
  media_id      text,                       -- when media_scope = 'specific'
  keyword_mode  text not null default 'any' check (keyword_mode in ('any','contains','exact')),
  keywords      text[] not null default '{}'
);
create index on triggers(automation_id);

create table dm_templates (
  id            uuid primary key default gen_random_uuid(),
  automation_id uuid not null references automations(id) on delete cascade,
  body          text not null,
  buttons       jsonb not null default '[]',  -- [{label,url}]
  public_reply_text text
);
create index on dm_templates(automation_id);

-- ---------- People & logs ----------
create table contacts (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  ig_account_id uuid not null references instagram_accounts(id) on delete cascade,
  commenter_id  text not null,
  username      text,
  opted_out     boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (ig_account_id, commenter_id)
);
create index on contacts(org_id);

create table message_log (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organizations(id) on delete cascade,
  automation_id uuid references automations(id) on delete set null,
  comment_id    text not null unique,        -- dedupe: one DM per comment
  status        text not null,               -- sent | failed | skipped
  error         text,
  sent_at       timestamptz not null default now()
);
create index on message_log(org_id);

-- Raw inbound webhook payloads (service-role only; audit + replay).
create table events_raw (
  id          bigserial primary key,
  payload     jsonb not null,
  received_at timestamptz not null default now()
);

-- ---------- Billing (schema now, logic in Phase 4) ----------
create table subscriptions (
  org_id                  uuid primary key references organizations(id) on delete cascade,
  plan                    text not null default 'free',
  status                  text not null default 'active',
  razorpay_customer_id    text,
  razorpay_subscription_id text,
  current_period_end      timestamptz
);

-- ---------- RLS ----------
alter table organizations     enable row level security;
alter table memberships       enable row level security;
alter table instagram_accounts enable row level security;
alter table automations       enable row level security;
alter table triggers          enable row level security;
alter table dm_templates      enable row level security;
alter table contacts          enable row level security;
alter table message_log       enable row level security;
alter table subscriptions     enable row level security;
alter table events_raw        enable row level security;  -- no policies => service-role only

-- Membership: a user sees their own membership rows.
create policy mem_self on memberships
  for select using (user_id = auth.uid());

-- Organizations: members can read; the creator inserts (handled app-side w/ service role).
create policy org_member_read on organizations
  for select using (id in (select user_org_ids()));

-- Generic org-scoped tables: full access limited to the user's orgs.
create policy iga_org on instagram_accounts for all
  using (org_id in (select user_org_ids())) with check (org_id in (select user_org_ids()));
create policy auto_org on automations for all
  using (org_id in (select user_org_ids())) with check (org_id in (select user_org_ids()));
create policy contacts_org on contacts for all
  using (org_id in (select user_org_ids())) with check (org_id in (select user_org_ids()));
create policy msglog_org on message_log for all
  using (org_id in (select user_org_ids())) with check (org_id in (select user_org_ids()));
create policy subs_org on subscriptions for all
  using (org_id in (select user_org_ids())) with check (org_id in (select user_org_ids()));

-- Child tables scoped via their parent automation's org.
create policy trig_org on triggers for all
  using (automation_id in (select id from automations where org_id in (select user_org_ids())))
  with check (automation_id in (select id from automations where org_id in (select user_org_ids())));
create policy dm_org on dm_templates for all
  using (automation_id in (select id from automations where org_id in (select user_org_ids())))
  with check (automation_id in (select id from automations where org_id in (select user_org_ids())));
