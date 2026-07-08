-- Add created_at / updated_at to workouts.
-- Needed for future sync (iOS/PWA offline) and general bookkeeping.
-- SQLite can't add a column with a non-constant default, so the columns are
-- nullable and the API sets them explicitly on insert/update.
ALTER TABLE workouts ADD COLUMN created_at TEXT;
ALTER TABLE workouts ADD COLUMN updated_at TEXT;

-- Backfill existing rows using the workout date (best info we have).
UPDATE workouts SET created_at = date || ' 00:00:00' WHERE created_at IS NULL;
