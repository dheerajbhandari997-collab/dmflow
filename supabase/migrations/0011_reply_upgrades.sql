-- Public-reply fallback: posted as a public comment reply when the private-reply DM
-- is blocked by Instagram (error 2534025), prompting the commenter to DM first.
alter table dm_templates add column if not exists fallback_reply text;

-- Negative keywords: skip the automation if the comment contains any of these.
alter table triggers add column if not exists negative_keywords text[] not null default '{}';
