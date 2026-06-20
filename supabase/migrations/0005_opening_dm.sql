-- Optional "opening DM": a teaser message + button sent first; tapping the
-- button delivers the actual cards (via a postback).
alter table dm_templates add column if not exists opening_message text;
alter table dm_templates add column if not exists opening_button text;
