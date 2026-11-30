-- Unread tracking for the notifications bell.
ALTER TABLE users ADD COLUMN notifications_seen_at TEXT;
