// src/service-worker.ts
//
// SvelteKit service worker (auto-registered by the framework).
// Strategy:
//   - Build assets + static files: cache-first (they're immutable per version)
//   - GET /api/workouts: network-first, falling back to the last cached copy
//     (so the app still shows your workouts at the gym with bad signal)
//   - Everything else: network, with a cached-page fallback for navigations
/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />

import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE = `cache-${version}`;
const ASSETS = [...build, ...files];

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(ASSETS))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;

	const url = new URL(request.url);
	if (url.origin !== location.origin) return;
	// Never intercept auth flows
	if (url.pathname.startsWith('/auth/')) return;

	// Immutable build/static assets: cache-first
	if (ASSETS.includes(url.pathname)) {
		event.respondWith(
			caches.match(request).then((cached) => cached ?? fetch(request))
		);
		return;
	}

	// Workout data: network-first with cache fallback (offline read support)
	if (url.pathname === '/api/workouts') {
		event.respondWith(
			fetch(request)
				.then((res) => {
					if (res.ok) {
						const copy = res.clone();
						caches.open(CACHE).then((cache) => cache.put(request, copy));
					}
					return res;
				})
				.catch(async () => {
					const cached = await caches.match(request);
					return cached ?? Response.json({ error: 'offline' }, { status: 503 });
				})
		);
		return;
	}

	// Pages: network-first, cached copy as offline fallback
	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request)
				.then((res) => {
					if (res.ok) {
						const copy = res.clone();
						caches.open(CACHE).then((cache) => cache.put(request, copy));
					}
					return res;
				})
				.catch(async () => {
					const cached = await caches.match(request);
					return cached ?? Response.error();
				})
		);
	}
});
