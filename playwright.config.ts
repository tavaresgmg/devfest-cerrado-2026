import { defineConfig } from '@playwright/test';

const port = Number(process.env.DFC26_PREVIEW_PORT ?? 4175);

export default defineConfig({
	webServer: { command: 'VITE_DEMO=1 npm run build && node scripts/preview-isolated.mjs', port },
	use: { baseURL: `http://127.0.0.1:${port}`, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } },
	testMatch: '**/*.e2e.{ts,js}'
});
