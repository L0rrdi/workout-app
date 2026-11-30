-- Schema v2: exercise catalog, normalized sets, typed workouts, social and body weight.
-- Rebuilds workouts/templates and replaces the old per-workout `exercises` rows
-- with exercises (catalog) + workout_exercises + sets. Existing data is carried over.
PRAGMA defer_foreign_keys = true;

-- ── users ────────────────────────────────────────────────────────────────────
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';            -- 'user' | 'admin'
ALTER TABLE users ADD COLUMN unit TEXT NOT NULL DEFAULT 'kg';              -- display unit: 'kg' | 'lbs'
ALTER TABLE users ADD COLUMN default_visibility TEXT NOT NULL DEFAULT 'private'; -- 'private' | 'friends'
ALTER TABLE users ADD COLUMN bio TEXT;

-- Session ids are stored as SHA-256 hashes from now on, so old sessions can't be used.
DELETE FROM sessions;
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

-- Plaintext API tokens are replaced by OAuth (MCP) later.
DROP TABLE IF EXISTS api_tokens;

-- ── exercise catalog ─────────────────────────────────────────────────────────
CREATE TABLE exercises_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  muscle_group TEXT,                    -- chest | back | shoulders | biceps | triceps | forearms | quads | hamstrings | glutes | calves | core | full_body | other
  equipment TEXT,                       -- barbell | dumbbell | machine | cable | smith | bodyweight | kettlebell | band | other
  unilateral INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One catalog entry per user + case-insensitive name, from logged exercises (cardio rows excluded)
INSERT INTO exercises_new (id, user_id, name)
SELECT lower(hex(randomblob(16))), w.user_id, trim(e.name)
FROM exercises e
JOIN workouts w ON w.id = e.workout_id
WHERE w.user_id IS NOT NULL
  AND trim(e.name) <> ''
  AND (e.set_data IS NULL OR json_type(e.set_data) = 'array')
GROUP BY w.user_id, lower(trim(e.name));

-- ...and from template exercises that were never logged
INSERT INTO exercises_new (id, user_id, name)
SELECT lower(hex(randomblob(16))), t.user_id, trim(json_extract(je.value, '$.name'))
FROM templates t, json_each(t.exercises) je
WHERE trim(coalesce(json_extract(je.value, '$.name'), '')) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM exercises_new x
    WHERE x.user_id = t.user_id AND lower(x.name) = lower(trim(json_extract(je.value, '$.name')))
  )
GROUP BY t.user_id, lower(trim(json_extract(je.value, '$.name')));

CREATE TABLE exercise_aliases (
  exercise_id TEXT NOT NULL REFERENCES exercises_new(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alias TEXT NOT NULL,
  PRIMARY KEY (user_id, alias)
);

-- ── workouts ─────────────────────────────────────────────────────────────────
CREATE TABLE workouts_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'strength', -- strength | run | ride | walk | hike | swim | other
  tag TEXT,                              -- free label, e.g. Strength / Hypertrophy
  date TEXT NOT NULL,                    -- local YYYY-MM-DD
  started_at TEXT,                       -- ISO timestamp when known
  duration_s INTEGER,
  distance_m REAL,
  notes TEXT,
  visibility TEXT NOT NULL DEFAULT 'private', -- private | friends
  source TEXT NOT NULL DEFAULT 'manual',      -- manual | import | fit | agent
  external_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO workouts_new (id, user_id, title, kind, tag, date, duration_s, distance_m, notes, visibility, created_at, updated_at)
SELECT
  w.id,
  w.user_id,
  w.title,
  CASE WHEN c.set_data IS NOT NULL OR w.tag = 'Cardio' THEN 'other' ELSE 'strength' END,
  CASE WHEN w.tag = 'Cardio' THEN NULL ELSE w.tag END,
  substr(w.date, 1, 10),
  coalesce(json_extract(c.set_data, '$.timeSeconds'), w.duration_minutes * 60),
  json_extract(c.set_data, '$.distanceKm') * 1000,
  w.notes,
  CASE w.visibility WHEN 'public' THEN 'friends' ELSE 'private' END,
  coalesce(w.created_at, substr(w.date, 1, 10) || ' 00:00:00'),
  coalesce(w.updated_at, w.created_at, substr(w.date, 1, 10) || ' 00:00:00')
FROM workouts w
LEFT JOIN exercises c ON c.id = (
  SELECT id FROM exercises WHERE workout_id = w.id AND json_type(set_data) = 'object' LIMIT 1
)
WHERE w.user_id IS NOT NULL;

-- ── workout exercises + sets ─────────────────────────────────────────────────
CREATE TABLE workout_exercises (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL REFERENCES workouts_new(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises_new(id),
  position INTEGER NOT NULL,
  notes TEXT
);

-- Old exercise row ids are reused so the sets below can reference them.
INSERT INTO workout_exercises (id, workout_id, exercise_id, position)
SELECT e.id, e.workout_id, x.id,
       ROW_NUMBER() OVER (PARTITION BY e.workout_id ORDER BY e.rowid) - 1
FROM exercises e
JOIN workouts w ON w.id = e.workout_id
JOIN exercises_new x ON x.user_id = w.user_id AND lower(x.name) = lower(trim(e.name))
WHERE w.user_id IS NOT NULL
  AND (e.set_data IS NULL OR json_type(e.set_data) = 'array');

CREATE TABLE sets (
  id TEXT PRIMARY KEY,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  reps INTEGER,
  weight_kg REAL,                       -- NULL = bodyweight
  kind TEXT NOT NULL DEFAULT 'working', -- warmup | working | drop | failure
  rpe REAL,
  side TEXT,                            -- NULL (both) | 'L' | 'R'
  duration_s INTEGER,
  distance_m REAL
);

-- Per-set rows from set_data JSON
INSERT INTO sets (id, workout_exercise_id, position, reps, weight_kg)
SELECT lower(hex(randomblob(16))), e.id, CAST(j.key AS INTEGER),
       json_extract(j.value, '$.reps'),
       CASE
         WHEN json_extract(j.value, '$.weight') IS NULL THEN NULL
         WHEN e.unit = 'lbs' THEN round(json_extract(j.value, '$.weight') * 0.45359237, 3)
         ELSE json_extract(j.value, '$.weight')
       END
FROM exercises e
JOIN workout_exercises we ON we.id = e.id,
     json_each(e.set_data) j
WHERE json_type(e.set_data) = 'array';

-- Legacy rows without set_data: expand "sets x reps @ weight"
INSERT INTO sets (id, workout_exercise_id, position, reps, weight_kg)
WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 99)
SELECT lower(hex(randomblob(16))), e.id, n.i, e.reps,
       CASE WHEN e.weight IS NULL THEN NULL
            WHEN e.unit = 'lbs' THEN round(e.weight * 0.45359237, 3)
            ELSE e.weight END
FROM exercises e
JOIN workout_exercises we ON we.id = e.id
JOIN n ON n.i < e.sets
WHERE e.set_data IS NULL;

-- ── templates ────────────────────────────────────────────────────────────────
CREATE TABLE templates_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  tag TEXT,
  notes TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO templates_new (id, user_id, title, tag, position, created_at, updated_at)
SELECT id, user_id, title, tag,
       ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC) - 1,
       created_at, created_at
FROM templates;

CREATE TABLE template_exercises (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES templates_new(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises_new(id),
  position INTEGER NOT NULL,
  target_sets INTEGER NOT NULL DEFAULT 3,
  target_reps INTEGER,
  notes TEXT
);

INSERT INTO template_exercises (id, template_id, exercise_id, position, target_sets, target_reps)
SELECT lower(hex(randomblob(16))), t.id, x.id, CAST(je.key AS INTEGER),
       coalesce(json_extract(je.value, '$.sets'), 3),
       json_extract(je.value, '$.reps')
FROM templates t, json_each(t.exercises) je
JOIN exercises_new x ON x.user_id = t.user_id
                    AND lower(x.name) = lower(trim(json_extract(je.value, '$.name')));

-- ── swap tables ──────────────────────────────────────────────────────────────
DROP TABLE exercises;
DROP TABLE workouts;
DROP TABLE templates;
ALTER TABLE exercises_new RENAME TO exercises;
ALTER TABLE workouts_new RENAME TO workouts;
ALTER TABLE templates_new RENAME TO templates;

CREATE UNIQUE INDEX exercises_user_name ON exercises(user_id, name COLLATE NOCASE);
CREATE INDEX workouts_user_date ON workouts(user_id, date DESC);
CREATE INDEX workouts_visibility_date ON workouts(visibility, date DESC);
CREATE INDEX workout_exercises_workout ON workout_exercises(workout_id, position);
CREATE INDEX workout_exercises_exercise ON workout_exercises(exercise_id);
CREATE INDEX sets_we ON sets(workout_exercise_id, position);
CREATE INDEX templates_user ON templates(user_id, position);
CREATE INDEX template_exercises_template ON template_exercises(template_id, position);

-- ── body weight ──────────────────────────────────────────────────────────────
CREATE TABLE body_weights (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  weight_kg REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, date)
);

-- ── social ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS friendships_addressee ON friendships(addressee_id, status);

CREATE TABLE kudos (
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (workout_id, user_id)
);

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX comments_workout ON comments(workout_id, created_at);

CREATE TABLE media (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  content_type TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX media_workout ON media(workout_id, position);
