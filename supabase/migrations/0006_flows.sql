-- Visual flow builder: a flow is a node/edge graph stored as JSON.
-- Org-scoped via RLS, mirroring the existing automations policy.
create table if not exists flows (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  ig_account_id uuid references instagram_accounts(id) on delete set null,
  name text not null default 'Untitled flow',
  graph jsonb not null default '{"nodes":[],"edges":[]}'::jsonb,
  status text not null default 'draft',          -- draft | active | paused
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table flows enable row level security;

create policy flows_org on flows for all
  using (org_id in (select user_org_ids()))
  with check (org_id in (select user_org_ids()));

grant all on flows to anon, authenticated, service_role;
