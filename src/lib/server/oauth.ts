// Minimal OAuth 2.1 authorization server (authorization code + PKCE S256, refresh tokens,
// dynamic client registration) for MCP clients such as Claude.
import { error } from '@sveltejs/kit';
import type { SessionUser } from '#lib/domain/types.ts';
import { randomToken, sha256 } from './auth.ts';
import { type DB, all, batch, first, run, stmt, uuid } from './db.ts';

export const SCOPE = 'workouts';
const ACCESS_TTL = 3600; // 1 hour
const REFRESH_TTL = 90 * 86400; // 90 days
const CODE_TTL = 300;

const sqlTime = (secondsFromNow: number) => new Date(Date.now() + secondsFromNow * 1000).toISOString().replace('T', ' ').slice(0, 19);

export function metadata(origin: string) {
	return {
		issuer: origin,
		authorization_endpoint: `${origin}/oauth/authorize`,
		token_endpoint: `${origin}/oauth/token`,
		registration_endpoint: `${origin}/oauth/register`,
		revocation_endpoint: `${origin}/oauth/revoke`,
		response_types_supported: ['code'],
		grant_types_supported: ['authorization_code', 'refresh_token'],
		code_challenge_methods_supported: ['S256'],
		token_endpoint_auth_methods_supported: ['none'],
		scopes_supported: [SCOPE]
	};
}

export function resourceMetadata(origin: string) {
	return {
		resource: `${origin}/mcp`,
		authorization_servers: [origin],
		scopes_supported: [SCOPE],
		bearer_methods_supported: ['header'],
		resource_name: 'Workout'
	};
}

/** https anywhere, or http only for loopback (Claude Code's local callback). */
export function validRedirectUri(uri: string): boolean {
	try {
		const u = new URL(uri);
		if (u.hash) return false;
		if (u.protocol === 'https:') return true;
		return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
	} catch {
		return false;
	}
}

export interface Client {
	id: string;
	name: string;
	redirect_uris: string[];
}

export async function registerClient(db: DB, name: string, redirectUris: string[]): Promise<Client> {
	if (!redirectUris.length || redirectUris.length > 10 || !redirectUris.every(validRedirectUri)) {
		throw new OAuthError('invalid_redirect_uri', 'redirect_uris must be https (or http on localhost)');
	}
	const id = 'wc_' + randomToken(18);
	const clean = name.trim().slice(0, 80) || 'MCP client';
	await run(db, 'INSERT INTO oauth_clients (id, name, redirect_uris) VALUES (?, ?, ?)', id, clean, JSON.stringify(redirectUris));
	return { id, name: clean, redirect_uris: redirectUris };
}

export async function getClient(db: DB, id: string): Promise<Client | null> {
	const r = await first<{ id: string; name: string; redirect_uris: string }>(db, 'SELECT id, name, redirect_uris FROM oauth_clients WHERE id = ?', id);
	return r ? { ...r, redirect_uris: JSON.parse(r.redirect_uris) as string[] } : null;
}

export class OAuthError extends Error {
	constructor(
		public code: string,
		message: string,
		public status = 400
	) {
		super(message);
	}
	response(): Response {
		return Response.json({ error: this.code, error_description: this.message }, { status: this.status, headers: CORS });
	}
}

export const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'GET, POST, OPTIONS',
	'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id',
	'access-control-expose-headers': 'www-authenticate, mcp-session-id'
};

/** Validated authorize request (shared by the consent page GET and its POST). */
export interface AuthorizeRequest {
	client: Client;
	redirect_uri: string;
	state: string | null;
	code_challenge: string;
}

export async function parseAuthorize(db: DB, p: URLSearchParams): Promise<AuthorizeRequest> {
	const client = await getClient(db, p.get('client_id') ?? '');
	if (!client) error(400, 'Unknown client. Re-add the connector in Claude.');
	const redirect_uri = p.get('redirect_uri') ?? '';
	if (!client.redirect_uris.includes(redirect_uri)) error(400, 'redirect_uri does not match the registered client');
	if (p.get('response_type') !== 'code') error(400, 'response_type must be code');
	const code_challenge = p.get('code_challenge') ?? '';
	if (p.get('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(code_challenge)) error(400, 'PKCE (S256) is required');
	return { client, redirect_uri, state: p.get('state'), code_challenge };
}

/** User approved: upsert the grant and return a one-time code. */
export async function issueCode(db: DB, user: SessionUser, req: AuthorizeRequest): Promise<string> {
	await run(db, 'INSERT OR IGNORE INTO oauth_grants (id, client_id, user_id, scope) VALUES (?, ?, ?, ?)', uuid(), req.client.id, user.id, SCOPE);
	const grant = await first<{ id: string }>(db, 'SELECT id FROM oauth_grants WHERE client_id = ? AND user_id = ?', req.client.id, user.id);
	const code = randomToken(32);
	await run(
		db,
		'INSERT INTO oauth_codes (code_hash, grant_id, redirect_uri, code_challenge, expires_at) VALUES (?, ?, ?, ?, ?)',
		await sha256(code),
		grant!.id,
		req.redirect_uri,
		req.code_challenge,
		sqlTime(CODE_TTL)
	);
	return code;
}

async function pkceS256(verifier: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
	return btoa(String.fromCharCode(...new Uint8Array(buf)))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}

async function issueTokens(db: DB, grantId: string) {
	const access = 'wa_' + randomToken(32);
	const refresh = 'wr_' + randomToken(32);
	await batch(db, [
		stmt(db, "DELETE FROM oauth_tokens WHERE grant_id = ? AND expires_at < datetime('now')", grantId),
		stmt(db, 'INSERT INTO oauth_tokens (token_hash, grant_id, kind, expires_at) VALUES (?, ?, ?, ?)', await sha256(access), grantId, 'access', sqlTime(ACCESS_TTL)),
		stmt(db, 'INSERT INTO oauth_tokens (token_hash, grant_id, kind, expires_at) VALUES (?, ?, ?, ?)', await sha256(refresh), grantId, 'refresh', sqlTime(REFRESH_TTL))
	]);
	return { access_token: access, token_type: 'Bearer', expires_in: ACCESS_TTL, refresh_token: refresh, scope: SCOPE };
}

export async function exchangeToken(db: DB, form: URLSearchParams) {
	const grantType = form.get('grant_type');
	if (grantType === 'authorization_code') {
		const code = form.get('code') ?? '';
		const verifier = form.get('code_verifier') ?? '';
		const hash = await sha256(code);
		const row = await first<{ grant_id: string; redirect_uri: string; code_challenge: string; expires_at: string; client_id: string }>(
			db,
			`SELECT c.grant_id, c.redirect_uri, c.code_challenge, c.expires_at, g.client_id
			 FROM oauth_codes c JOIN oauth_grants g ON g.id = c.grant_id WHERE c.code_hash = ?`,
			hash
		);
		// Codes are single-use: delete before validating.
		await run(db, 'DELETE FROM oauth_codes WHERE code_hash = ?', hash);
		if (!row || row.expires_at < sqlTime(0)) throw new OAuthError('invalid_grant', 'Code is invalid or expired');
		if (form.get('client_id') && form.get('client_id') !== row.client_id) throw new OAuthError('invalid_grant', 'Code was issued to another client');
		if (form.get('redirect_uri') && form.get('redirect_uri') !== row.redirect_uri) throw new OAuthError('invalid_grant', 'redirect_uri mismatch');
		if (!verifier || (await pkceS256(verifier)) !== row.code_challenge) throw new OAuthError('invalid_grant', 'PKCE verification failed');
		return issueTokens(db, row.grant_id);
	}
	if (grantType === 'refresh_token') {
		const hash = await sha256(form.get('refresh_token') ?? '');
		const row = await first<{ grant_id: string; client_id: string }>(
			db,
			`SELECT t.grant_id, g.client_id FROM oauth_tokens t JOIN oauth_grants g ON g.id = t.grant_id
			 WHERE t.token_hash = ? AND t.kind = 'refresh' AND t.expires_at > datetime('now')`,
			hash
		);
		if (!row) throw new OAuthError('invalid_grant', 'Refresh token is invalid or expired');
		if (form.get('client_id') && form.get('client_id') !== row.client_id) throw new OAuthError('invalid_grant', 'Wrong client');
		await run(db, 'DELETE FROM oauth_tokens WHERE token_hash = ?', hash); // rotate
		return issueTokens(db, row.grant_id);
	}
	throw new OAuthError('unsupported_grant_type', 'Use authorization_code or refresh_token');
}

export async function revokeToken(db: DB, token: string): Promise<void> {
	await run(db, 'DELETE FROM oauth_tokens WHERE token_hash = ?', await sha256(token));
}

/** Resolve a Bearer access token to its user (and touch the grant's last-used time). */
export async function userFromAccessToken(db: DB, token: string): Promise<{ user: SessionUser; grantId: string } | null> {
	const row = await first<SessionUser & { grant_id: string; last_used_at: string | null }>(
		db,
		`SELECT u.id, u.email, u.name, u.picture, u.role, u.unit, u.default_visibility, g.id AS grant_id, g.last_used_at
		 FROM oauth_tokens t JOIN oauth_grants g ON g.id = t.grant_id JOIN users u ON u.id = g.user_id
		 WHERE t.token_hash = ? AND t.kind = 'access' AND t.expires_at > datetime('now')`,
		await sha256(token)
	);
	if (!row) return null;
	if (!row.last_used_at || row.last_used_at < sqlTime(-300)) {
		await run(db, "UPDATE oauth_grants SET last_used_at = datetime('now') WHERE id = ?", row.grant_id);
	}
	const { grant_id, last_used_at: _, ...user } = row;
	return { user, grantId: grant_id };
}

export async function listGrants(db: DB, userId: string) {
	return all<{ id: string; client_name: string; created_at: string; last_used_at: string | null }>(
		db,
		`SELECT g.id, c.name AS client_name, g.created_at, g.last_used_at FROM oauth_grants g JOIN oauth_clients c ON c.id = g.client_id
		 WHERE g.user_id = ? ORDER BY coalesce(g.last_used_at, g.created_at) DESC`,
		userId
	);
}

export async function revokeGrant(db: DB, userId: string, grantId: string): Promise<void> {
	await batch(db, [
		stmt(db, 'DELETE FROM oauth_tokens WHERE grant_id IN (SELECT id FROM oauth_grants WHERE id = ? AND user_id = ?)', grantId, userId),
		stmt(db, 'DELETE FROM oauth_codes WHERE grant_id IN (SELECT id FROM oauth_grants WHERE id = ? AND user_id = ?)', grantId, userId),
		stmt(db, 'DELETE FROM oauth_grants WHERE id = ? AND user_id = ?', grantId, userId)
	]);
}
