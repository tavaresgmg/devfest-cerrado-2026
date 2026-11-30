// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

declare global {
	const __STACK__: Record<'svelte' | 'kit' | 'vite' | 'hono' | 'wrangler' | 'zxing' | 'detector' | 'qrcode', string>;
}

export {};
