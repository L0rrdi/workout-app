import { redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { getDb } from '#lib/server/db.ts';
import { SESSION_COOKIE, userFromSession } from '#lib/server/auth.ts';
import { DEFAULT_TZ } from '#lib/domain/dates.ts';

/** Paths reachable without a session. `/mcp` and `/oauth` do their own (bearer/OAuth) auth. */
const PUBLIC = ['/login', '/auth/', '/oauth/', '/.well-known/', '/mcp', '/manifest.webmanifest'];

function isPublic(path: string): boolean {
	return PUBLIC.some((p) => path === p || path.startsWith(p));
}

function validTz(tz: string | undefined): string {
	if (!tz) return DEFAULT_TZ;
	try {
		new Intl.DateTimeFormat('en', { timeZone: tz });
		return tz;
	} catch {
		return DEFAULT_TZ;
	}
}

export const handle: Handle = async ({ event, resolve }) => {
	const db = getDb();
	event.locals.db = db;
	event.locals.tz = validTz(event.cookies.get('tz'));

	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.user = token ? await userFromSession(db, token) : null;

	const { pathname, search } = event.url;
	if (!event.locals.user && !isPublic(pathname)) {
		if (pathname.startsWith('/api/')) return Response.json({ message: 'Unauthorized' }, { status: 401 });
		redirect(303, `/login?next=${encodeURIComponent(pathname + search)}`);
	}
	if ((pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) && event.locals.user?.role !== 'admin') {
		return new Response('Not found', { status: 404 });
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	if (pathname.startsWith('/api/')) response.headers.set('Cache-Control', 'no-store');
	return response;
};

// App errors (error(...)) and framework errors keep their status/message; unknown errors are logged.
export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind === 'unknown') {
		console.error(`[500] ${event.request.method} ${event.url.pathname}`, error);
		return { message: 'Something went wrong.' };
	}
};
