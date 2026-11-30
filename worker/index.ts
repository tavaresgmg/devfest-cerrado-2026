import { Hono } from 'hono';
import { EVENT } from '../src/lib/content';
import type { AppEnv, Env } from './env';
import { drain, tick } from './push';
import { originGuard, requireSession, requireStaff } from './middleware';
import { raffleStub } from './lib/raffle';
import { readToken, sessionCookies } from './lib/session';
import { staffDestination, staffLoginPage } from './lib/staff-login';
import { staffSession } from './lib/staff-session';
import auth from './routes/auth';
import challenges from './routes/challenges';
import codes from './routes/codes';
import feedback from './routes/feedback';
import me from './routes/me';
import mentorships from './routes/mentorships';
import names from './routes/names';
import posts from './routes/posts';
import push from './routes/push';
import quiz from './routes/quiz';
import raffle from './routes/raffle';
import ranking from './routes/ranking';
import registrants from './routes/registrants';
import scan from './routes/scan';
import shop from './routes/shop';
import staffAuth from './routes/staff-auth';
import staffOverview from './routes/staff-overview';
export { Raffle } from './raffle-object';

const app = new Hono<AppEnv>().basePath('/api');

app.use('*', originGuard);
app.route('/', auth);
app.use('/me/*', requireSession);
app.route('/', staffAuth);
app.use('/staff/*', requireStaff);
app.route('/', staffOverview);
app.route('/', me);
app.route('/', mentorships);
app.route('/', feedback);
app.route('/', ranking);
app.route('/', challenges);
app.route('/', scan);
app.route('/', raffle);
app.route('/', names);
app.route('/', shop);
app.route('/', quiz);
app.route('/', posts);
app.route('/', registrants);
app.route('/', codes);
app.route('/', push);
app.notFound((c) => c.json({ error: 'not_found' }, 404));

export default {
	async fetch(req: Request, env: Env, ctx: ExecutionContext) {
		const url = new URL(req.url);
		if (url.pathname.startsWith('/q/') && (req.method === 'GET' || req.method === 'HEAD')) {
			const uid = await readToken(env, sessionCookies(req).token);
			const headers = { 'Cache-Control': 'private, no-store' };
			if (!uid) return new Response(null, { status: 303, headers: { ...headers, Location: '/entrar?next=' + encodeURIComponent(url.pathname + url.search) } });
			const asset = await env.ASSETS.fetch(req);
			const response = new Response(asset.body, asset);
			response.headers.set('Cache-Control', headers['Cache-Control']);
			return response;
		}
		if (url.pathname === '/equipe' || url.pathname.startsWith('/equipe/')) {
			const token = /(?:^|;\s*)dfc_staff=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1];
			const authorized = await staffSession(env, token);
			if (url.pathname === '/equipe/entrar' || url.pathname === '/equipe/entrar/') {
				const next = staffDestination(url.searchParams.get('next'));
				return authorized ? new Response(null, { status: 303, headers: { Location: next, 'Cache-Control': 'no-store' } }) : staffLoginPage(next);
			}
			if (!authorized) {
				const next = encodeURIComponent(staffDestination(url.pathname + url.search));
				return new Response(null, { status: 303, headers: { Location: '/equipe/entrar?next=' + next, 'Cache-Control': 'no-store' } });
			}
			const asset = await env.ASSETS.fetch(req);
			const response = new Response(asset.body, asset);
			response.headers.set('Cache-Control', 'private, no-store');
			return response;
		}
		if (url.pathname.startsWith('/img/mascotes/')) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
		if (url.pathname === '/api/staff/raffle/ws') {
			const origin = req.headers.get('origin');
			if (req.headers.get('upgrade') !== 'websocket' || !env.RAFFLE || (origin && origin !== url.origin)) return new Response(null, { status: 400 });
			const token = /(?:^|;\s*)dfc_staff=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1];
			if (!(await staffSession(env, token))) return new Response(null, { status: 401 });
			return raffleStub(env)!.fetch('https://raffle/staff/ws?expires=' + token!.split('.')[0], { headers: req.headers });
		}
		// O WebSocket do sorteio vai direto ao Durable Object, depois de conferir origem e sessão
		if (url.pathname === '/api/me/raffle/ws') {
			const origin = req.headers.get('origin');
			if (req.headers.get('upgrade') !== 'websocket' || !env.RAFFLE || (origin && new URL(origin).host !== url.host)) return new Response(null, { status: 400 });
			const uid = await readToken(env, sessionCookies(req).token);
			if (!uid) return new Response(null, { status: 401 });
			return raffleStub(env)!.fetch('https://raffle/ws?uid=' + uid, { headers: req.headers });
		}
		return app.fetch(req, env, ctx);
	},
	// Cron de 1 minuto (wrangler.jsonc): gera os lembretes do horário real do evento e esvazia a fila de push
	async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
		ctx.waitUntil(tick(env, Math.floor((Date.now() - EVENT.dayStart) / 60000)).then(() => drain(env)));
	}
};
