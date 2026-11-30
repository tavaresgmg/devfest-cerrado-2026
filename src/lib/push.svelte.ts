// Avisos por push neste aparelho. No iPhone só existe com o app instalado na tela inicial (iOS 16.4+).
import { api, app, openSheet, toast } from './store.svelte.ts';

const ios = typeof navigator !== 'undefined' && /iPhone|iPad/.test(navigator.userAgent);
const standalone = typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches;
export const push = $state({ state: 'unsupported' as 'unsupported' | 'install' | 'off' | 'on' | 'blocked', busy: false });

// Em desenvolvimento o service worker não é registrado: não esperar para sempre
const ready = () => Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 4000))]);
const keyBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function initPush() {
	if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
		push.state = ios && !standalone ? 'install' : 'unsupported';
		return;
	}
	if (Notification.permission === 'denied') return void (push.state = 'blocked');
	const sub = await (await ready())?.pushManager.getSubscription().catch(() => null);
	push.state = sub && Notification.permission === 'granted' ? 'on' : 'off';
	// Reenvia a inscrição: liga o aparelho à conta atual depois de trocar de login
	if (sub && push.state === 'on' && app.authed) api('/me/push', { body: sub.toJSON() }).catch(() => {});
}

export async function enablePush() {
	if (push.state === 'install') return openSheet({ type: 'install' });
	push.busy = true;
	try {
		if ((await Notification.requestPermission()) !== 'granted') return void (push.state = Notification.permission === 'denied' ? 'blocked' : 'off');
		const reg = await ready();
		const { key } = await api<{ key: string | null }>('/me/push');
		if (!reg || !key) return toast('Avisos indisponíveis agora. Tente de novo mais tarde.');
		const opts = { userVisibleOnly: true, applicationServerKey: keyBytes(key) };
		// Inscrição antiga feita com outra chave do servidor: refaz
		const sub = await reg.pushManager.subscribe(opts).catch(async () => { await (await reg.pushManager.getSubscription())?.unsubscribe(); return reg.pushManager.subscribe(opts); });
		await api('/me/push', { body: sub.toJSON() });
		push.state = 'on';
	} catch { toast('Não foi possível ativar os avisos. Tente de novo.'); } finally { push.busy = false; }
}

export async function disablePush() {
	if (push.state !== 'on') return;
	const sub = await (await ready())?.pushManager.getSubscription().catch(() => null);
	if (sub) {
		await api('/me/push', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => {});
		await sub.unsubscribe().catch(() => {});
	}
	push.state = 'off';
}
