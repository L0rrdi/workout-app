/// <reference lib="webworker" />
// PWA service worker.
//  - Build output + static files: cache-first (immutable per version).
//  - Page navigations and their __data.json: network-first, falling back to the last
//    cached copy so the app (and a workout in progress) still opens with no signal.
//  - API, auth, OAuth and MCP traffic: never cached.
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `app-${version}`;
const PAGES = `pages-${version}`;
const PRECACHE = [...immutable, ...assets].map((a) => '/' + a.path);
const NEVER = ['/api/', '/auth/', '/oauth/', '/mcp', '/.well-known/', '/login'];

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((c) => c.addAll(PRECACHE))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PAGES).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

// The page asks us to forget cached pages on sign-out (they contain personal data).
sw.addEventListener('message', (event) => {
	if (event.data === 'clear-pages') event.waitUntil(caches.delete(PAGES));
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin) return;
	if (NEVER.some((p) => url.pathname.startsWith(p))) return;

	if (PRECACHE.includes(url.pathname)) {
		event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)));
		return;
	}

	const isData = url.pathname.endsWith('/__data.json');
	if (req.mode === 'navigate' || isData) {
		event.respondWith(
			fetch(req)
				.then((res) => {
					if (res.ok && res.type === 'basic') {
						const copy = res.clone();
						caches.open(PAGES).then((c) => c.put(req, copy));
					}
					return res;
				})
				.catch(async () => (await caches.match(req, { ignoreSearch: isData })) ?? Response.error())
		);
	}
});
