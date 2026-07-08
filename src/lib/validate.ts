// src/lib/validate.ts
//
// Small validators for API request bodies.
// Each function returns an error message string, or null if the input is valid.
// Used by the API endpoints to reject bad input with a 400 instead of crashing.

export function validateWorkout(body: unknown): string | null {
  if (!body || typeof body !== 'object') return 'Body must be a JSON object';
  const w = body as Record<string, unknown>;

  if (w.id != null && (typeof w.id !== 'string' || w.id.length > 64)) {
    return 'id must be a string (max 64 chars)';
  }
  if (typeof w.title !== 'string' || !w.title.trim()) return 'title is required';
  if (w.title.length > 200) return 'title too long (max 200 chars)';
  if (typeof w.date !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(w.date)) {
    return 'date must start with YYYY-MM-DD';
  }
  if (w.notes != null && (typeof w.notes !== 'string' || w.notes.length > 5000)) {
    return 'notes must be a string (max 5000 chars)';
  }
  if (w.tag != null && (typeof w.tag !== 'string' || w.tag.length > 50)) {
    return 'tag must be a string (max 50 chars)';
  }
  if (w.visibility != null && w.visibility !== 'private' && w.visibility !== 'public') {
    return "visibility must be 'private' or 'public'";
  }
  if (
    w.duration_minutes != null &&
    (typeof w.duration_minutes !== 'number' ||
      !Number.isFinite(w.duration_minutes) ||
      w.duration_minutes < 0 ||
      w.duration_minutes > 1440)
  ) {
    return 'duration_minutes must be a number between 0 and 1440';
  }
  if (!Array.isArray(w.exercises)) return 'exercises must be an array';
  if (w.exercises.length > 100) return 'too many exercises (max 100)';

  for (const e of w.exercises) {
    const err = validateExercise(e);
    if (err) return err;
  }
  return null;
}

function validateExercise(e: unknown): string | null {
  if (!e || typeof e !== 'object') return 'each exercise must be an object';
  const x = e as Record<string, unknown>;

  if (typeof x.name !== 'string' || !x.name.trim() || x.name.length > 100) {
    return 'exercise name is required (max 100 chars)';
  }
  if (typeof x.sets !== 'number' || !Number.isFinite(x.sets) || x.sets < 1 || x.sets > 100) {
    return 'sets must be a number between 1 and 100';
  }
  if (typeof x.reps !== 'number' || !Number.isFinite(x.reps) || x.reps < 0 || x.reps > 1000) {
    return 'reps must be a number between 0 and 1000';
  }
  if (
    x.weight != null &&
    (typeof x.weight !== 'number' || !Number.isFinite(x.weight) || x.weight < 0 || x.weight > 10000)
  ) {
    return 'weight must be a number between 0 and 10000';
  }
  if (x.unit != null && x.unit !== 'kg' && x.unit !== 'lbs') {
    return "unit must be 'kg' or 'lbs'";
  }
  if (x.raw != null && (typeof x.raw !== 'string' || x.raw.length > 500)) {
    return 'raw must be a string (max 500 chars)';
  }
  if (x.set_data != null && (typeof x.set_data !== 'string' || x.set_data.length > 10000)) {
    return 'set_data must be a string (max 10000 chars)';
  }
  return null;
}
