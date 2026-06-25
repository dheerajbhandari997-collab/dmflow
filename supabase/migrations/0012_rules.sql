-- Multiple keyword→DM rules per automation. A rule = one trigger row paired with one
-- dm_template row sharing the same `sort` index (0 = the primary rule).
alter table triggers add column if not exists sort integer not null default 0;
alter table dm_templates add column if not exists sort integer not null default 0;
