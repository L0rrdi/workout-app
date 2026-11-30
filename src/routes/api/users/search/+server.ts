// src/routes/api/users/search/+server.ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from '@sveltejs/kit';
import { getUser } from '#lib/auth.ts';

// GET /api/users/search?q= — find people by name or email, with friendship status
export const GET: RequestHandler = async ({ url, request, platform }) => {
	const db = platform?.env.DB;
	if (!db) return json({ error: 'Database not available' }, { status: 500 });

	const user = await getUser(request, db);
	if (!user) return json({ error: 'Unauthorized' }, { status: 401 });

	const q = (url.searchParams.get('q') ?? '').trim();
	if (q.length < 2) return json([]);
	if (q.length > 100) return json({ error: 'Query too long' }, { status: 400 });

	// Escape LIKE wildcards in the user's query
	const like = `%${q.replace(/[%_]/g, (c) => '\\' + c)}%`;

	const rows = await db
		.prepare(
			`
    SELECT id, name, picture FROM users
    WHERE (name LIKE ?1 ESCAPE '\\' OR email LIKE ?1 ESCAPE '\\') AND id != ?2
    ORDER BY name LIMIT 10
  `
		)
		.bind(like, user.id)
		.all<{ id: string; name: string; picture: string | null }>();

	// Annotate each result with the friendship status relative to me
	const rels = await db
		.prepare(
			`
    SELECT id, requester_id, addressee_id, status FROM friendships
    WHERE requester_id = ?1 OR addressee_id = ?1
  `
		)
		.bind(user.id)
		.all<{ id: string; requester_id: string; addressee_id: string; status: string }>();

	const relByUser = new Map<string, { friendship_id: string; relation: string }>();
	for (const r of rels.results) {
		const otherId = r.requester_id === user.id ? r.addressee_id : r.requester_id;
		const relation =
			r.status === 'accepted' ? 'friends' : r.requester_id === user.id ? 'requested' : 'incoming';
		relByUser.set(otherId, { friendship_id: r.id, relation });
	}

	return json(
		rows.results.map((u) => ({
			...u,
			relation: relByUser.get(u.id)?.relation ?? 'none',
			friendship_id: relByUser.get(u.id)?.friendship_id ?? null
		}))
	);
};
