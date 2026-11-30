import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Versões instaladas de verdade, para a tela "Sobre"
const v = (pkg: string) => JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')).version as string;
const STACK = {
	svelte: v('svelte'), kit: v('@sveltejs/kit'), vite: v('vite'), hono: v('hono'), wrangler: v('wrangler'),
	zxing: v('zxing-wasm'), detector: v('barcode-detector'), qrcode: v('qrcode-generator')
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			serviceWorker: { register: false },
			adapter: adapter({ fallback: 'index.html', precompress: false })
		})
	],
	define: { __STACK__: JSON.stringify(STACK) },
	server: { proxy: { '/api': 'http://localhost:8787', '/equipe/entrar': 'http://localhost:8787' } },
	preview: { proxy: { '/api': 'http://localhost:8787', '/equipe/entrar': 'http://localhost:8787' } }
});
