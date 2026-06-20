-- Per-user-per-post dedupe: track who got a DM for which post.
alter table message_log add column if not exists commenter_id text;
alter table message_log add column if not exists media_id text;
create index if not exists idx_msglog_commenter_media on message_log(commenter_id, media_id);
