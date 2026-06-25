-- Let one automation watch up to a few specific posts/reels (not just one).
-- Backward compatible: existing rows keep media_id; the matcher falls back to it.
alter table triggers add column if not exists media_ids text[] not null default '{}';
