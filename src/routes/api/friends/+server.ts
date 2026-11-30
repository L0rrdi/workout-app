// src/routes/api/friends/+server.ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { getUser } from '#lib/auth.ts';

// GET /api/friends — your friends + pending requests (both directions)
export const GET: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const [friends, incoming, outgoing] = await Promise.all([
		db
			.prepare(
				`
      SELECT f.id AS friendship_id, u.id, u.name, u.picture
      FROM friendships f
      JOIN users u ON u.id = CASE WHEN f.requester_id = ?1 THEN f.addressee_id ELSE f.requester_id END
      WHERE (f.requester_id = ?1 OR f.addressee_id = ?1) AND f.status = 'accepted'
      ORDER BY u.name
    `
			)
			.bind(user.id)
			.all(),
		db
			.prepare(
				`
      SELECT f.id AS friendship_id, u.id, u.name, u.picture
      FROM friendships f
      JOIN users u ON u.id = f.requester_id
      WHERE f.addressee_id = ?1 AND f.status = 'pending'
      ORDER BY f.created_at DESC
    `
			)
			.bind(user.id)
			.all(),
		db
			.prepare(
				`
      SELECT f.id AS friendship_id, u.id, u.name, u.picture
      FROM friendships f
      JOIN users u ON u.id = f.addressee_id
      WHERE f.requester_id = ?1 AND f.status = 'pending'
      ORDER BY f.created_at DESC
    `
			)
			.bind(user.id)
			.all()
	]);

	return json({
		friends: friends.results,
		incoming: incoming.results,
		outgoing: outgoing.results
	});
};

// POST /api/friends — send a friend request { user_id }
export const POST: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const body = (await request.json()) as { user_id?: unknown };
	const targetId = body.user_id;
	if (typeof targetId !== 'string' || !targetId)
		return json({ error: 'user_id is required' }, { status: 400 });
	if (targetId === user.id) return json({ error: "You can't add yourself" }, { status: 400 });

	const target = await db.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first();
	if (!target) return json({ error: 'User not found' }, { status: 404 });

	// Existing relationship in either direction?
	const existing = await db
		.prepare(
			`
    SELECT id, requester_id, status FROM friendships
    WHERE (requester_id = ?1 AND addressee_id = ?2) OR (requester_id = ?2 AND addressee_id = ?1)
  `
		)
		.bind(user.id, targetId)
		.first<{ id: string; requester_id: string; status: string }>();

	if (existing) {
		if (existing.status === 'accepted') return json({ error: 'Already friends' }, { status: 400 });
		// They already requested you — accept instead of creating a duplicate
		if (existing.requester_id === targetId) {
			await db
				.prepare("UPDATE friendships SET status = 'accepted' WHERE id = ?")
				.bind(existing.id)
				.run();
			return json({ success: true, status: 'accepted' });
		}
		return json({ error: 'Request already sent' }, { status: 400 });
	}

	await db
		.prepare('INSERT INTO friendships (id, requester_id, addressee_id) VALUES (?, ?, ?)')
		.bind(crypto.randomUUID(), user.id, targetId)
		.run();

	return json({ success: true, status: 'pending' });
};

// PUT /api/friends — accept an incoming request { id }
export const PUT: RequestHandler = async ({ request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const body = (await request.json()) as { id?: unknown };
	if (typeof body.id !== 'string') return json({ error: 'id is required' }, { status: 400 });

	const result = await db
		.prepare(
			`
    UPDATE friendships SET status = 'accepted'
    WHERE id = ? AND addressee_id = ? AND status = 'pending'
  `
		)
		.bind(body.id, user.id)
		.run();

	if (!result.meta.changes) return json({ error: 'Request not found' }, { status: 404 });
	return json({ success: true });
};

// DELETE /api/friends?id= — decline a request, cancel yours, or unfriend
export const DELETE: RequestHandler = async ({ url, request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const id = url.searchParams.get('id');
	if (!id) return json({ error: 'id is required' }, { status: 400 });

	const result = await db
		.prepare(
			`
    DELETE FROM friendships
    WHERE id = ?1 AND (requester_id = ?2 OR addressee_id = ?2)
  `
		)
		.bind(id, user.id)
		.run();

	if (!result.meta.changes) return json({ error: 'Not found' }, { status: 404 });
	return json({ success: true });
};
