/// <reference lib="webworker" />
// App shell offline: arquivos com hash ficam em cache para sempre; navegação cai no index.html sem rede.
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `dfc26-${version}`;
const STATIC = new Set([...immutable, ...assets].map((f) => '/' + f.path));
const PRECACHE = [
	'/',
	...immutable.filter(({ path }) => !path.endsWith('.wasm')).map((f) => f.path),
	...assets.filter(({ path }) => /^(fonts|icons)\//.test(path)).map((f) => f.path)
];

sw.addEventListener('install', (e) => {
	e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => sw.skipWaiting()));
});
sw.addEventListener('activate', (e) => {
	e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('dfc26-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => sw.clients.claim()));
});
sw.addEventListener('fetch', (e) => {
	const url = new URL(e.request.url);
	if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname === '/equipe' || url.pathname.startsWith('/equipe/')) return;
	if (e.request.mode === 'navigate') {
		e.respondWith(fetch(e.request).catch(async () => (await (await caches.open(CACHE)).match('/')) ?? Response.error()));
		return;
	}
	if (!STATIC.has(url.pathname)) return;
	e.respondWith((async () => {
		const cache = await caches.open(CACHE);
		const cached = await cache.match(e.request);
		if (cached) return cached;
		const response = await fetch(e.request);
		if (response.ok) await cache.put(e.request, response.clone()).catch(() => {});
		return response;
	})());
});

// Avisos por push: sempre mostra uma notificação (push silencioso faz o navegador cancelar a inscrição)
sw.addEventListener('push', (e) => {
	let d = { title: 'DevFest Cerrado 2026', body: '', url: '/', tag: 'dfc26' };
	try { d = { ...d, ...e.data?.json() }; } catch { /* aviso sem conteúdo legível: mostra o título padrão */ }
	e.waitUntil(sw.registration.showNotification(d.title, { body: d.body, tag: d.tag, icon: '/icons/push-devfest.png', badge: '/icons/push-badge.png', data: { url: d.url } }));
});
sw.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const target = new URL(e.notification.data?.url ?? '/', sw.location.origin);
	e.waitUntil(sw.clients.openWindow(target.origin === sw.location.origin ? target.href : sw.location.origin + '/'));
});
