// Tiny fetch wrapper for the app's JSON API. Throws Error(message) on non-2xx.
export async function api<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
	const res = await fetch(url, {
		method,
		headers: body === undefined ? undefined : { 'content-type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const text = await res.text();
	let data: unknown = null;
	try {
		data = text ? JSON.parse(text) : null;
	} catch {
		data = null;
	}
	if (!res.ok) {
		const msg = (data as { message?: string } | null)?.message ?? `Request failed (${res.status})`;
		throw new Error(msg);
	}
	return data as T;
}

/** Local storage that never throws (private mode, quota, disabled storage). */
export const store = {
	get<T>(key: string): T | null {
		try {
			const v = localStorage.getItem(key);
			return v ? (JSON.parse(v) as T) : null;
		} catch {
			return null;
		}
	},
	set(key: string, value: unknown): void {
		try {
			localStorage.setItem(key, JSON.stringify(value));
		} catch {
			/* ignore */
		}
	},
	remove(key: string): void {
		try {
			localStorage.removeItem(key);
		} catch {
			/* ignore */
		}
	}
};
