import type { Cookies } from '@sveltejs/kit';
import type { SessionUser } from '#lib/domain/types.ts';
import { type DB, first, run, uuid } from './db.ts';

export const SESSION_COOKIE = 'session';
const SESSION_DAYS = 60;
const REFRESH_BELOW_DAYS = 30;

export async function sha256(input: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(bytes = 32): string {
	const b = crypto.getRandomValues(new Uint8Array(bytes));
	return btoa(String.fromCharCode(...b))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

function sqlTime(msFromNow: number): string {
	return new Date(Date.now() + msFromNow).toISOString().replace('T', ' ').slice(0, 19);
}

const USER_COLS = 'u.id, u.email, u.name, u.picture, u.role, u.unit, u.default_visibility';

/** Create a session; returns the raw token (only its hash is stored). */
export async function createSession(db: DB, userId: string): Promise<string> {
	const token = randomToken();
	await run(
		db,
		'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)',
		await sha256(token),
		userId,
		sqlTime(SESSION_DAYS * 86400_000)
	);
	return token;
}

export async function userFromSession(db: DB, token: string): Promise<SessionUser | null> {
	const hash = await sha256(token);
	const row = await first<SessionUser & { expires_at: string }>(
		db,
		`SELECT ${USER_COLS}, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
		 WHERE s.id = ? AND s.expires_at > datetime('now')`,
		hash
	);
	if (!row) return null;
	// Sliding expiry: extend active sessions so regular users never get logged out.
	if (row.expires_at < sqlTime(REFRESH_BELOW_DAYS * 86400_000)) {
		await run(db, 'UPDATE sessions SET expires_at = ? WHERE id = ?', sqlTime(SESSION_DAYS * 86400_000), hash);
	}
	const { expires_at: _, ...user } = row;
	return user;
}

export async function destroySession(db: DB, token: string): Promise<void> {
	await run(db, 'DELETE FROM sessions WHERE id = ?', await sha256(token));
}

export function setSessionCookie(cookies: Cookies, token: string): void {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		secure: true,
		sameSite: 'lax',
		maxAge: SESSION_DAYS * 86400
	});
}

export async function getUserById(db: DB, id: string): Promise<SessionUser | null> {
	return first<SessionUser>(db, `SELECT ${USER_COLS} FROM users u WHERE u.id = ?`, id);
}

export interface GoogleProfile {
	id: string;
	email: string;
	name: string;
	picture?: string;
}

/** Insert or update a user from their Google profile; returns the user id. */
export async function upsertGoogleUser(db: DB, g: GoogleProfile, adminEmail: string | undefined): Promise<string> {
	const isAdmin = !!adminEmail && g.email.toLowerCase() === adminEmail.toLowerCase();
	await run(
		db,
		`INSERT INTO users (id, google_id, email, name, picture, role) VALUES (?, ?, ?, ?, ?, ?)
		 ON CONFLICT(google_id) DO UPDATE SET email = excluded.email, picture = excluded.picture,
		   role = CASE WHEN excluded.role = 'admin' THEN 'admin' ELSE users.role END`,
		uuid(),
		g.id,
		g.email,
		g.name || g.email,
		g.picture ?? null,
		isAdmin ? 'admin' : 'user'
	);
	const row = await first<{ id: string }>(db, 'SELECT id FROM users WHERE google_id = ?', g.id);
	if (!row) throw new Error('user upsert failed');
	await run(db, "DELETE FROM sessions WHERE expires_at < datetime('now')");
	return row.id;
}

/** Only allow same-origin relative redirects. */
export function safeNext(next: string | null | undefined): string {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
	return next;
}
