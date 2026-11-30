let keyCache: { raw: string; key: CryptoKey } | null = null;
async function hmacKey(raw: string) {
	if (keyCache?.raw !== raw) {
		const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
		keyCache = { raw, key };
	}
	return keyCache.key;
}
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function hmac(raw: string, data: string) {
	return b64url(await crypto.subtle.sign('HMAC', await hmacKey(raw), new TextEncoder().encode(data)));
}

export async function verifiesHmac(key: string, message: string, signature?: string) {
	if (!signature || !/^[a-zA-Z0-9_-]{43}$/.test(signature)) return false;
	const bytes = Uint8Array.from(atob(signature.replace(/-/g, '+').replace(/_/g, '/') + '='), (ch) => ch.charCodeAt(0));
	return crypto.subtle.verify('HMAC', await hmacKey(key), bytes, new TextEncoder().encode(message));
}
