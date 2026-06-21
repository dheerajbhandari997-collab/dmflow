-- Product Catalog (Module 5). The AI answers from this structured data.
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  price numeric,                         -- in the org's currency
  currency text not null default '₹',
  variants text,                         -- e.g. "Ruby, Nude, Coral"
  stock integer,                         -- null = not tracked
  in_stock boolean not null default true,
  description text,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table products enable row level security;
create policy products_org on products for all
  using (org_id in (select user_org_ids()))
  with check (org_id in (select user_org_ids()));
grant all on products to anon, authenticated, service_role;
