-- Link-click tracking: DM button URLs are rewritten to /r/<id> so we can count taps.
-- One row per (automation, url); id is a short deterministic slug generated at send time.
create table if not exists tracked_links (
  id text primary key,
  org_id uuid not null references organizations(id) on delete cascade,
  automation_id uuid references automations(id) on delete set null,
  url text not null,
  clicks integer not null default 0,
  last_clicked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tracked_links_automation_idx on tracked_links(automation_id);

alter table tracked_links enable row level security;
create policy tracked_links_org on tracked_links for all
  using (org_id in (select user_org_ids()))
  with check (org_id in (select user_org_ids()));
grant all on tracked_links to anon, authenticated, service_role;

-- Atomic click increment (called from the public /r/<id> redirect).
create or replace function increment_link_click(link_id text)
returns void language sql security definer as $$
  update tracked_links set clicks = clicks + 1, last_clicked_at = now() where id = link_id;
$$;
grant execute on function increment_link_click(text) to anon, authenticated, service_role;
