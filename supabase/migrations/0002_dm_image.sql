-- Optional image shown at the top of the DM card (generic template element).
alter table dm_templates add column if not exists image_url text;
