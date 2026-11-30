import { error } from '@sveltejs/kit';
import { type DB, all, batch, first, run, stmt } from '../db.ts';

export async function updateSettings(
	db: DB,
	userId: string,
	s: { name?: string; bio?: string | null; unit?: 'kg' | 'lbs'; default_visibility?: 'private' | 'friends' }
): Promise<void> {
	const cols: string[] = [];
	const vals: unknown[] = [];
	for (const [k, v] of Object.entries(s)) {
		if (v === undefined) continue;
		cols.push(`${k} = ?`);
		vals.push(v);
	}
	if (cols.length) await run(db, `UPDATE users SET ${cols.join(', ')} WHERE id = ?`, ...vals, userId);
}

/** Delete every workout, template, exercise and body-weight entry of a user (keeps the account). */
export async function deleteAllData(db: DB, userId: string): Promise<void> {
	await batch(db, [
		stmt(db, 'DELETE FROM sets WHERE workout_exercise_id IN (SELECT we.id FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id WHERE w.user_id = ?)', userId),
		stmt(db, 'DELETE FROM workout_exercises WHERE workout_id IN (SELECT id FROM workouts WHERE user_id = ?)', userId),
		stmt(db, 'DELETE FROM workouts WHERE user_id = ?', userId),
		stmt(db, 'DELETE FROM template_exercises WHERE template_id IN (SELECT id FROM templates WHERE user_id = ?)', userId),
		stmt(db, 'DELETE FROM templates WHERE user_id = ?', userId),
		stmt(db, 'DELETE FROM exercise_aliases WHERE user_id = ?', userId),
		stmt(db, 'DELETE FROM exercises WHERE user_id = ?', userId),
		stmt(db, 'DELETE FROM body_weights WHERE user_id = ?', userId)
	]);
}

// ── admin ────────────────────────────────────────────────────────────────────

export async function adminOverview(db: DB) {
	const [counts, users, recent, topExercises] = await Promise.all([
		first<{ users: number; workouts: number; sets: number; active_30d: number }>(
			db,
			`SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM workouts) AS workouts, (SELECT COUNT(*) FROM sets) AS sets,
				(SELECT COUNT(DISTINCT user_id) FROM workouts WHERE date >= date('now', '-30 days')) AS active_30d`
		),
		all<{ id: string; name: string; email: string; picture: string | null; role: string; created_at: string; workouts: number; last_date: string | null }>(
			db,
			`SELECT u.id, u.name, u.email, u.picture, u.role, u.created_at, COUNT(w.id) AS workouts, MAX(w.date) AS last_date
			 FROM users u LEFT JOIN workouts w ON w.user_id = u.id GROUP BY u.id ORDER BY last_date DESC NULLS LAST, u.created_at DESC`
		),
		all<{ id: string; title: string; date: string; user_name: string; user_picture: string | null }>(
			db,
			`SELECT w.id, w.title, w.date, u.name AS user_name, u.picture AS user_picture FROM workouts w JOIN users u ON u.id = w.user_id
			 ORDER BY w.date DESC, w.created_at DESC LIMIT 20`
		),
		all<{ name: string; n: number }>(
			db,
			`SELECT lower(x.name) AS name, COUNT(*) AS n FROM workout_exercises we JOIN exercises x ON x.id = we.exercise_id
			 GROUP BY lower(x.name) ORDER BY n DESC LIMIT 10`
		)
	]);
	return { counts: counts!, users, recent, topExercises };
}

export async function adminUser(db: DB, id: string) {
	const user = await first<{ id: string; name: string; email: string; picture: string | null; role: string; created_at: string }>(
		db,
		'SELECT id, name, email, picture, role, created_at FROM users WHERE id = ?',
		id
	);
	if (!user) error(404, 'User not found');
	const sessions = await first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires_at > datetime('now')", id);
	return { user, activeSessions: sessions?.n ?? 0 };
}

export async function deleteUser(db: DB, adminId: string, id: string): Promise<void> {
	if (adminId === id) error(400, "You can't delete your own account here");
	await deleteAllData(db, id);
	await batch(db, [
		stmt(db, 'DELETE FROM comments WHERE user_id = ?', id),
		stmt(db, 'DELETE FROM kudos WHERE user_id = ?', id),
		stmt(db, 'DELETE FROM media WHERE user_id = ?', id),
		stmt(db, 'DELETE FROM friendships WHERE requester_id = ?1 OR addressee_id = ?1', id),
		stmt(db, 'DELETE FROM sessions WHERE user_id = ?', id),
		stmt(db, 'DELETE FROM users WHERE id = ?', id)
	]);
}

export async function setRole(db: DB, id: string, role: 'user' | 'admin'): Promise<void> {
	await run(db, 'UPDATE users SET role = ? WHERE id = ?', role, id);
}

export async function signOutEverywhere(db: DB, userId: string): Promise<void> {
	await run(db, 'DELETE FROM sessions WHERE user_id = ?', userId);
}

export async function listUsersBasic(db: DB) {
	return all<{ id: string; name: string }>(db, 'SELECT id, name FROM users ORDER BY name');
}
