-- Social foundation: friendships + workout visibility.

-- One row per pair. The requester sends, the addressee accepts.
-- status: 'pending' | 'accepted'
CREATE TABLE friendships (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(requester_id, addressee_id)
);

-- Workout visibility: 'private' (only you) or 'public' (friends see it in their feed)
ALTER TABLE workouts ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private';
