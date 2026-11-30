// Prévia local com pessoas e mentorias fictícias; nunca usa o banco da organização.
import { createServer } from 'node:http';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { createHmac, randomBytes } from 'node:crypto';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
const dir = await mkdtemp(join(tmpdir(), 'dfc26-preview-'));
const bundle = await build({ entryPoints: ['worker/index.ts'], bundle: true, format: 'esm', platform: 'browser', write: false, external: ['cloudflare:workers'], loader: { '.webp': 'binary' } });
const root = resolve('build');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
async function asset(request) {
 const url = new URL(request.url);
 let path = resolve(root, '.' + decodeURIComponent(url.pathname));
 if (!path.startsWith(root + '/')) path = join(root, 'index.html');
 let data;
 try { data = await readFile(path); } catch { path = join(root, 'index.html'); data = await readFile(path); }
 return new Response(data, { headers: { 'content-type': mime[extname(path)] ?? 'application/octet-stream' } });
}
const key = randomBytes(32).toString('hex');
const password = 'preview-only';
const passwordHash = createHmac('sha256', key).update('staff-password:v1:' + password).digest('base64url');
const mf = new Miniflare(convertV4MiniflareOptions({ script: bundle.outputFiles[0].text, modules: true, compatibilityDate: '2026-10-01', d1Databases: ['DB'], durableObjects: { RAFFLE: { className: 'Raffle', useSQLite: true } }, resourcePersistencePath: dir, serviceBindings: { ASSETS: asset }, bindings: { HMAC_KEY: key, STAFF_PASSWORD_HASH: passwordHash, DEMO: '1' } }));
const db = await mf.getD1Database('DB');
const migrations = (await readdir('worker/migrations')).sort().map((file) => 'worker/migrations/' + file);
for (const file of ['worker/schema.sql', ...migrations]) await db.exec((await readFile(file, 'utf8')).replace(/--[^\n]*/g, '').replace(/\s+/g, ' '));
const port = Number(process.env.DFC26_PREVIEW_PORT ?? 4175);
const origin = `http://127.0.0.1:${port}`;
const login = await mf.dispatchFetch(origin + '/api/staff/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
if (login.status !== 204) throw new Error('Falha ao autenticar a equipe fictícia.');
const staffCookie = login.headers.get('set-cookie').split(';')[0];
await mf.dispatchFetch(origin + '/api/staff/registrant', { method: 'POST', headers: { 'content-type': 'application/json', cookie: staffCookie }, body: JSON.stringify({ name: 'Pessoa de Teste', cpf: '52998224725', email: 'preview@example.test', ticket: 'PREVIEW-ONLY' }) });
await db.prepare('UPDATE registrants SET nick_set=1').run();
await db.prepare("INSERT INTO mentorships(id,title,mentor,description,start,end,room,capacity) VALUES ('preview','Mentoria de demonstração','Mentora fictícia','Dados fictícios para validar esta prévia local.',600,630,'Local de teste',3)").run();
const server = createServer(async (req, res) => {
 try {
  const url = new URL(req.url, origin);
  if (url.pathname.startsWith('/api/') || url.pathname === '/equipe' || url.pathname.startsWith('/equipe/')) {
   const chunks = []; for await (const chunk of req) chunks.push(chunk);
   const response = await mf.dispatchFetch(url.href, { method: req.method, redirect: 'manual', headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
   res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer())); return;
  }
  const response = await asset(new Request(url.href));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
 } catch { res.writeHead(500); res.end('Erro na prévia local'); }
});
server.listen(port, '127.0.0.1', () => console.log('Prévia isolada: ' + origin));
async function stop() { server.close(); await mf.dispose(); await rm(dir, { recursive: true, force: true }); process.exit(); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);
