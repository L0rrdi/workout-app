import { error } from '@sveltejs/kit';
import type { PublicUser, SessionUser, WorkoutSummary } from '#lib/domain/types.ts';
import { type DB, all, first, marks, run, uuid } from '../db.ts';
import { SUMMARY_COLS, type SummaryRow, toSummary } from './workouts.ts';

export async function areFriends(db: DB, a: string, b: string): Promise<boolean> {
	if (a === b) return true;
	const r = await first(
		db,
		`SELECT 1 FROM friendships WHERE status = 'accepted'
		 AND ((requester_id = ?1 AND addressee_id = ?2) OR (requester_id = ?2 AND addressee_id = ?1))`,
		a,
		b
	);
	return !!r;
}

export async function friendIds(db: DB, userId: string): Promise<string[]> {
	const rows = await all<{ id: string }>(
		db,
		`SELECT CASE WHEN requester_id = ?1 THEN addressee_id ELSE requester_id END AS id
		 FROM friendships WHERE status = 'accepted' AND (requester_id = ?1 OR addressee_id = ?1)`,
		userId
	);
	return rows.map((r) => r.id);
}

export type Person = PublicUser & { friendship_id: string };

export async function friendsOverview(db: DB, userId: string): Promise<{ friends: Person[]; incoming: Person[]; outgoing: Person[] }> {
	const [friends, incoming, outgoing] = await Promise.all([
		all<Person>(
			db,
			`SELECT f.id AS friendship_id, u.id, u.name, u.picture FROM friendships f
			 JOIN users u ON u.id = CASE WHEN f.requester_id = ?1 THEN f.addressee_id ELSE f.requester_id END
			 WHERE (f.requester_id = ?1 OR f.addressee_id = ?1) AND f.status = 'accepted' ORDER BY u.name`,
			userId
		),
		all<Person>(
			db,
			`SELECT f.id AS friendship_id, u.id, u.name, u.picture FROM friendships f JOIN users u ON u.id = f.requester_id
			 WHERE f.addressee_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
			userId
		),
		all<Person>(
			db,
			`SELECT f.id AS friendship_id, u.id, u.name, u.picture FROM friendships f JOIN users u ON u.id = f.addressee_id
			 WHERE f.requester_id = ? AND f.status = 'pending' ORDER BY f.created_at DESC`,
			userId
		)
	]);
	return { friends, incoming, outgoing };
}

export async function pendingRequestCount(db: DB, userId: string): Promise<number> {
	const r = await first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM friendships WHERE addressee_id = ? AND status = 'pending'", userId);
	return r?.n ?? 0;
}

export type Relation = 'none' | 'requested' | 'incoming' | 'friends' | 'self';

export async function relationTo(db: DB, me: string, other: string): Promise<{ relation: Relation; friendship_id: string | null }> {
	if (me === other) return { relation: 'self', friendship_id: null };
	const r = await first<{ id: string; requester_id: string; status: string }>(
		db,
		`SELECT id, requester_id, status FROM friendships
		 WHERE (requester_id = ?1 AND addressee_id = ?2) OR (requester_id = ?2 AND addressee_id = ?1)`,
		me,
		other
	);
	if (!r) return { relation: 'none', friendship_id: null };
	const relation: Relation = r.status === 'accepted' ? 'friends' : r.requester_id === me ? 'requested' : 'incoming';
	return { relation, friendship_id: r.id };
}

export async function searchUsers(db: DB, me: string, q: string): Promise<(PublicUser & { relation: Relation; friendship_id: string | null })[]> {
	const query = q.trim();
	if (query.length < 2) return [];
	const like = `%${query.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
	// Email only matches exactly, so people can't be found by guessing parts of an address.
	const rows = await all<PublicUser>(
		db,
		`SELECT id, name, picture FROM users
		 WHERE (name LIKE ?1 ESCAPE '\\' OR lower(email) = lower(?2)) AND id != ?3 ORDER BY name LIMIT 20`,
		like,
		query,
		me
	);
	return Promise.all(rows.map(async (u) => ({ ...u, ...(await relationTo(db, me, u.id)) })));
}

export async function sendRequest(db: DB, me: string, targetId: string): Promise<'pending' | 'accepted'> {
	if (targetId === me) error(400, "You can't add yourself");
	if (!(await first(db, 'SELECT 1 FROM users WHERE id = ?', targetId))) error(404, 'User not found');
	const rel = await relationTo(db, me, targetId);
	if (rel.relation === 'friends') error(400, 'Already friends');
	if (rel.relation === 'requested') error(400, 'Request already sent');
	if (rel.relation === 'incoming') {
		await run(db, "UPDATE friendships SET status = 'accepted' WHERE id = ?", rel.friendship_id);
		return 'accepted';
	}
	await run(db, 'INSERT INTO friendships (id, requester_id, addressee_id) VALUES (?, ?, ?)', uuid(), me, targetId);
	return 'pending';
}

export async function acceptRequest(db: DB, me: string, friendshipId: string): Promise<void> {
	const n = await run(db, "UPDATE friendships SET status = 'accepted' WHERE id = ? AND addressee_id = ? AND status = 'pending'", friendshipId, me);
	if (!n) error(404, 'Request not found');
}

/** Decline, cancel, or unfriend. */
export async function removeFriendship(db: DB, me: string, friendshipId: string): Promise<void> {
	const n = await run(db, 'DELETE FROM friendships WHERE id = ?1 AND (requester_id = ?2 OR addressee_id = ?2)', friendshipId, me);
	if (!n) error(404, 'Not found');
}

// ── feed ─────────────────────────────────────────────────────────────────────

export interface FeedItem extends WorkoutSummary {
	created_at: string;
	user: PublicUser;
	kudos_count: number;
	comment_count: number;
	kudoed: boolean;
	media: { id: string; width: number | null; height: number | null }[];
	is_me: boolean;
}

type FeedRow = SummaryRow & { user_name: string; user_picture: string | null; kudos_count: number; comment_count: number; kudoed: number };

const FEED_COLS = `${SUMMARY_COLS}, u.name AS user_name, u.picture AS user_picture,
	(SELECT COUNT(*) FROM kudos k WHERE k.workout_id = w.id) AS kudos_count,
	(SELECT COUNT(*) FROM comments c WHERE c.workout_id = w.id) AS comment_count,
	EXISTS (SELECT 1 FROM kudos k WHERE k.workout_id = w.id AND k.user_id = ?) AS kudoed`;

async function attachMedia(db: DB, rows: FeedRow[], me: string): Promise<FeedItem[]> {
	const ids = rows.map((r) => r.id);
	const media = ids.length
		? await all<{ id: string; workout_id: string; width: number | null; height: number | null }>(
				db,
				`SELECT id, workout_id, width, height FROM media WHERE workout_id IN (${marks(ids.length)}) ORDER BY position`,
				...ids
			)
		: [];
	return rows.map((r) => {
		const { user_name, user_picture, kudoed, ...rest } = r;
		return {
			...toSummary(rest),
			user: { id: r.user_id, name: user_name, picture: user_picture },
			kudoed: !!kudoed,
			is_me: r.user_id === me,
			media: media.filter((m) => m.workout_id === r.id).map(({ workout_id: _, ...m }) => m)
		};
	});
}

/** Friends' shared workouts plus your own, newest first. */
export async function feed(db: DB, me: string, opts: { before?: string; limit?: number } = {}): Promise<FeedItem[]> {
	const ids = [me, ...(await friendIds(db, me))].slice(0, 90);
	const rows = await all<FeedRow>(
		db,
		`SELECT ${FEED_COLS} FROM workouts w JOIN users u ON u.id = w.user_id
		 WHERE w.user_id IN (${marks(ids.length)}) AND (w.visibility = 'friends' OR w.user_id = ?)
		   AND (? IS NULL OR w.date || w.created_at < ?)
		 ORDER BY w.date DESC, w.created_at DESC LIMIT ?`,
		me,
		...ids,
		me,
		opts.before ?? null,
		opts.before ?? null,
		opts.limit ?? 20
	);
	return attachMedia(db, rows, me);
}

/** One user's workouts as seen by `viewer` (profile pages). */
export async function userWorkouts(db: DB, viewer: SessionUser, ownerId: string, limit = 20): Promise<FeedItem[]> {
	const self = viewer.id === ownerId;
	if (!self && viewer.role !== 'admin' && !(await areFriends(db, viewer.id, ownerId))) return [];
	const rows = await all<FeedRow>(
		db,
		`SELECT ${FEED_COLS} FROM workouts w JOIN users u ON u.id = w.user_id
		 WHERE w.user_id = ? AND (? OR w.visibility = 'friends')
		 ORDER BY w.date DESC, w.created_at DESC LIMIT ?`,
		viewer.id,
		ownerId,
		self ? 1 : 0,
		limit
	);
	return attachMedia(db, rows, viewer.id);
}

// ── kudos & comments ─────────────────────────────────────────────────────────

export async function toggleKudos(db: DB, me: string, workoutId: string): Promise<{ kudoed: boolean; count: number }> {
	const removed = await run(db, 'DELETE FROM kudos WHERE workout_id = ? AND user_id = ?', workoutId, me);
	if (!removed) await run(db, 'INSERT INTO kudos (workout_id, user_id) VALUES (?, ?)', workoutId, me);
	const c = await first<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM kudos WHERE workout_id = ?', workoutId);
	return { kudoed: !removed, count: c?.n ?? 0 };
}

export async function kudosList(db: DB, workoutId: string): Promise<PublicUser[]> {
	return all<PublicUser>(db, 'SELECT u.id, u.name, u.picture FROM kudos k JOIN users u ON u.id = k.user_id WHERE k.workout_id = ? ORDER BY k.created_at', workoutId);
}

export interface Comment {
	id: string;
	body: string;
	created_at: string;
	user: PublicUser;
}

export async function listComments(db: DB, workoutId: string): Promise<Comment[]> {
	const rows = await all<{ id: string; body: string; created_at: string; user_id: string; name: string; picture: string | null }>(
		db,
		`SELECT c.id, c.body, c.created_at, u.id AS user_id, u.name, u.picture FROM comments c JOIN users u ON u.id = c.user_id
		 WHERE c.workout_id = ? ORDER BY c.created_at`,
		workoutId
	);
	return rows.map((r) => ({ id: r.id, body: r.body, created_at: r.created_at, user: { id: r.user_id, name: r.name, picture: r.picture } }));
}

export async function addComment(db: DB, me: string, workoutId: string, body: string): Promise<string> {
	const id = uuid();
	await run(db, 'INSERT INTO comments (id, workout_id, user_id, body) VALUES (?, ?, ?, ?)', id, workoutId, me, body);
	return id;
}

/** Authors can delete their comments; workout owners can delete any comment on their workout. */
export async function deleteComment(db: DB, me: string, commentId: string): Promise<void> {
	const n = await run(
		db,
		'DELETE FROM comments WHERE id = ? AND (user_id = ?2 OR workout_id IN (SELECT id FROM workouts WHERE user_id = ?2))',
		commentId,
		me
	);
	if (!n) error(404, 'Comment not found');
}

export async function publicProfile(db: DB, userId: string): Promise<(PublicUser & { bio: string | null; created_at: string }) | null> {
	return first(db, 'SELECT id, name, picture, bio, created_at FROM users WHERE id = ?', userId);
}

// ── notifications ────────────────────────────────────────────────────────────

export interface Notification {
	type: 'kudos' | 'comment' | 'request';
	created_at: string;
	user: PublicUser;
	workout_id: string | null;
	workout_title: string | null;
	body: string | null;
	unread: boolean;
}

const NOTIF_SQL = `
	SELECT 'kudos' AS type, k.created_at, u.id AS user_id, u.name, u.picture, w.id AS workout_id, w.title AS workout_title, NULL AS body
	FROM kudos k JOIN workouts w ON w.id = k.workout_id JOIN users u ON u.id = k.user_id
	WHERE w.user_id = ?1 AND k.user_id != ?1
	UNION ALL
	SELECT 'comment', c.created_at, u.id, u.name, u.picture, w.id, w.title, c.body
	FROM comments c JOIN workouts w ON w.id = c.workout_id JOIN users u ON u.id = c.user_id
	WHERE w.user_id = ?1 AND c.user_id != ?1
	UNION ALL
	SELECT 'request', f.created_at, u.id, u.name, u.picture, NULL, NULL, NULL
	FROM friendships f JOIN users u ON u.id = f.requester_id
	WHERE f.addressee_id = ?1 AND f.status = 'pending'`;

/** Kudos and comments others left on your workouts, plus pending friend requests. */
export async function notifications(db: DB, me: string, limit = 50): Promise<Notification[]> {
	const seen = (await first<{ s: string | null }>(db, 'SELECT notifications_seen_at AS s FROM users WHERE id = ?', me))?.s ?? '';
	const rows = await all<{ type: Notification['type']; created_at: string; user_id: string; name: string; picture: string | null; workout_id: string | null; workout_title: string | null; body: string | null }>(
		db,
		`${NOTIF_SQL} ORDER BY 2 DESC LIMIT ?2`,
		me,
		limit
	);
	return rows.map((r) => ({
		type: r.type,
		created_at: r.created_at,
		user: { id: r.user_id, name: r.name, picture: r.picture },
		workout_id: r.workout_id,
		workout_title: r.workout_title,
		body: r.body,
		unread: r.created_at > seen
	}));
}

export async function unreadCount(db: DB, me: string): Promise<number> {
	const r = await first<{ n: number }>(
		db,
		`SELECT COUNT(*) AS n FROM (${NOTIF_SQL}) WHERE created_at > coalesce((SELECT notifications_seen_at FROM users WHERE id = ?1), '')`,
		me
	);
	return r?.n ?? 0;
}

export async function markNotificationsSeen(db: DB, me: string): Promise<void> {
	await run(db, "UPDATE users SET notifications_seen_at = datetime('now') WHERE id = ?", me);
}
