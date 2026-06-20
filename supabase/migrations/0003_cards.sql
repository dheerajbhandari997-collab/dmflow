-- Multi-card DM carousel: array of { title, image_url, buttons:[{label,url|reply}] }.
-- Supersedes the single body/buttons/image_url fields (kept for backward compat).
alter table dm_templates add column if not exists cards jsonb not null default '[]';
