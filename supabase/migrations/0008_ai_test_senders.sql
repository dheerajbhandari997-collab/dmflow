-- Optional allowlist: when non-empty, the AI only replies to these IG usernames
-- (lowercased). Used to safely test auto-replies without messaging real customers.
alter table ai_settings add column if not exists test_senders text[] not null default '{}';
