// Testa os avisos por push no simulador: inscrição, lembretes, fila e limpeza. O serviço de push é simulado; a entrega real se confere num aparelho.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac, generateKeyPairSync, randomBytes, createECDH, hkdfSync, createDecipheriv, createPublicKey, verify } from 'node:crypto';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const dir = await mkdtemp(join(tmpdir(), 'dfc26-push-'));
const key = 'isolated-test-key-not-a-real-credential';
const password = 'test-staff';
const staffHash = createHmac('sha256', key).update('staff-password:v1:' + password).digest('base64url');
const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });
const VAPID_PUBLIC = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
const sent = []; let answer = 201;
let mf;
try {
 const worker = join(dir, 'worker.mjs');
 await build({ entryPoints: ['worker/index.ts'], bundle: true, format: 'esm', platform: 'browser', outfile: worker, external: ['cloudflare:workers'], loader: { '.webp': 'binary' } });
 const base = { script: await readFile(worker, 'utf8'), modules: true, compatibilityDate: '2026-10-01', d1Databases: ['DB'], durableObjects: { RAFFLE: { className: 'Raffle', useSQLite: true } }, resourcePersistencePath: join(dir, 'data'),
  outboundService: async (req) => { sent.push({ url: req.url, auth: req.headers.get('authorization'), enc: req.headers.get('content-encoding'), ttl: req.headers.get('ttl'), urgency: req.headers.get('urgency'), body: Buffer.from(await req.arrayBuffer()) }); if (answer === 0) throw new TypeError('connection lost'); return new Response(null, { status: answer }); } };
 const withKeys = { HMAC_KEY: key, STAFF_PASSWORD_HASH: staffHash, DEMO: '1', VAPID_PUBLIC, VAPID_PRIVATE: JSON.stringify(jwk) };
 mf = new Miniflare(convertV4MiniflareOptions({ ...base, bindings: withKeys }));
 const db = await mf.getD1Database('DB');
 for (const f of ['schema.sql', 'migrations/0001_mentorship_feedback.sql', 'migrations/0002_reuniao_1511.sql', 'migrations/0003_push.sql', 'migrations/0004_raffle_performance.sql', 'migrations/0005_workshop_bookings.sql'])
  await db.exec((await readFile('worker/' + f, 'utf8')).replace(/--[^\n]*/g, '').replace(/\s+/g, ' '));
 for (let uid = 1; uid <= 3; uid++) await db.prepare('INSERT INTO registrants(id,cpf_h,email_h,birth_h,ticket,nick,nick_set) VALUES (?,?,?,?,?,?,1)').bind(uid, 'c' + uid, 'e' + uid, 'b' + uid, 'TEST-' + uid, 'test' + uid).run();
 const cookie = (uid) => { const body = `${uid}.${Date.now() + 864e5}`; return 's=' + body + '.' + createHmac('sha256', key).update('session:' + body).digest('base64url'); };
 const staffLogin = await mf.dispatchFetch('http://localhost/api/staff/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
 assert.equal(staffLogin.status, 204);
 const staffCookie = staffLogin.headers.get('set-cookie').split(';')[0];
 const authCookie = (uid, staff) => [uid ? cookie(uid) : null, staff ? staffCookie : null].filter(Boolean).join('; ');
 const call = (path, { uid, staff, method = 'GET', body, now = -1 } = {}) => mf.dispatchFetch('http://localhost/api' + path, { method, headers: { cookie: authCookie(uid, staff), 'x-demo-now': String(now), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
 const json = async (p, o) => (await call(p, o)).json();
 const ecdh = {};
 const device = (n) => { const e = createECDH('prime256v1'); e.generateKeys(); ecdh[n] = e; return { endpoint: 'https://fcm.googleapis.com/fcm/send/device-' + n, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: randomBytes(16).toString('base64url') } }; };
 const arrived = async (n) => { for (let i = 0; i < 100 && sent.length < n; i++) await new Promise((r) => setTimeout(r, 30)); return sent.length; };
 const tick = (now) => json('/staff/push/tick', { staff: true, method: 'POST', body: { now } });

 // Inscrição
 assert.equal((await json('/me/push', { uid: 1 })).key, VAPID_PUBLIC);
 assert.equal((await call('/me/push', { method: 'POST', body: device(1) })).status, 401);
 assert.equal((await call('/me/push', { uid: 1, method: 'POST', body: { ...device(1), endpoint: 'https://example.test/x' } })).status, 400, 'só serviços de push conhecidos');
 const d1 = device(1);
 assert.equal((await call('/me/push', { uid: 1, method: 'POST', body: d1 })).status, 200);
 assert.equal(await arrived(1), 1, 'boas-vindas enviada ao ativar');
 assert.equal(sent[0].enc, 'aes128gcm'); assert.equal(sent[0].urgency, 'high'); assert.ok(+sent[0].ttl >= 60);
 // O aparelho consegue decifrar (RFC 8291) e a assinatura VAPID confere (RFC 8292)
 const open = (body, e, auth) => {
  const salt = body.subarray(0, 16), as = body.subarray(21, 21 + body[20]), ua = e.getPublicKey();
  const ikm = Buffer.from(hkdfSync('sha256', e.computeSecret(as), Buffer.from(auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32));
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const data = body.subarray(21 + body[20]), d = createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(data.subarray(-16));
  const plain = Buffer.concat([d.update(data.subarray(0, -16)), d.final()]);
  assert.equal(plain.at(-1), 2); return JSON.parse(plain.subarray(0, -1).toString());
 };
 assert.equal(open(sent[0].body, ecdh[1], d1.keys.auth).title, 'Avisos ativados');
 const [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(sent[0].auth); assert.equal(k, VAPID_PUBLIC);
 const [h, c, sig] = t.split('.'); const claims = JSON.parse(Buffer.from(c, 'base64url'));
 assert.equal(claims.aud, 'https://fcm.googleapis.com'); assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 86400 && /^https:/.test(claims.sub));
 assert.ok(verify('sha256', Buffer.from(h + '.' + c), { key: createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')), 'assinatura VAPID');
 await call('/me/push', { uid: 1, method: 'POST', body: d1 });
 await new Promise((r) => setTimeout(r, 200));
 assert.equal(sent.length, 1, 'reinscrever o mesmo aparelho não repete a boas-vindas');

 // Lembrete de sessão da agenda, uma vez só
 const codes = await json('/dev/codes');
 const sid = JSON.parse(await readFile('src/lib/schedule.json', 'utf8')).sessions.find((s) => s.start > 60 && s.track !== 'geral');
 await call('/me/agenda', { uid: 1, method: 'PUT', body: { agenda: [sid.id] } });
 assert.deepEqual(await tick(sid.start - 11), { queued: 0, sent: 0, gone: 0, retry: 0, failed: 0 });
 assert.equal((await tick(sid.start - 10)).sent, 1, 'lembrete 10 min antes');
 assert.equal((await tick(sid.start - 9)).queued, 0, 'não repete');

 // Mentoria: vaga que abre na espera e pré-confirmação
 const m = await json('/staff/mentorships', { staff: true, method: 'POST', now: 500, body: { title: 'Mentoria de teste', mentor: 'Pessoa', description: '', room: 'Sala 1', start: 1000, end: 1030, capacity: 1 } });
 assert.equal((await call('/me/mentorships/' + m.id, { uid: 2, method: 'POST', now: 600 })).status, 200);
 assert.equal((await call('/me/mentorships/' + m.id, { uid: 1, method: 'POST', now: 600 })).status, 200);
 assert.equal((await tick(900)).queued, 0, 'na espera não avisa');
 await call('/me/mentorships/' + m.id, { uid: 2, method: 'DELETE', now: 901 });
 assert.equal((await tick(902)).sent, 1, 'avisa a vaga que abriu');
 assert.equal((await tick(903)).queued, 0);
 assert.equal((await tick(994)).queued, 0, 'antes da janela de 5 min');
 assert.equal((await tick(995)).sent, 1, 'pré-confirmação 5 min antes');
 assert.equal((await tick(996)).queued, 0);
 const firstCheckin = await tick(1000);
 assert.equal(firstCheckin.sent, 1);
 const checkin = open(sent.at(-1).body, ecdh[1], d1.keys.auth);
 assert.equal(checkin.url, '/mentorias');
 assert.match(checkin.body, /Confirme sua presença/);
 assert.equal((await tick(1001)).queued, 0);
 assert.equal((await tick(1010)).queued, 0);

 // Sorteio e aviso geral
 await call('/me/scan', { uid: 1, method: 'POST', now: 1000, body: { code: codes.find((c) => c.kind === 'sorteio').code } });
 let before = sent.length;
 assert.equal((await call('/staff/raffle/draw', { staff: true, method: 'POST' })).status, 200);
 assert.equal(await arrived(before + 1), before + 1, 'quem ganha o sorteio recebe push');
 await call('/me/push', { uid: 3, method: 'POST', body: device(3) }); await arrived(before + 2);
 before = sent.length;
 assert.equal((await call('/staff/push', { staff: true, method: 'POST', body: { title: 'x' } })).status, 400);
 assert.equal((await json('/staff/push', { staff: true, method: 'POST', body: { title: 'Quiz relâmpago', body: 'Abra o app agora.' } })).queued, 2);
 assert.equal(await arrived(before + 2), before + 2, 'aviso geral chega a todos os aparelhos');
 assert.deepEqual(await json('/staff/push', { staff: true }), { on: true, people: 2, devices: 2, pending: 0 });

 const quickGames=['memory','speaker','itinerary','stand','track','timeline','poster'];
 for (const [uid,games] of [[1,['stand']],[3,quickGames]]) {
  for(const game of games) await db.prepare("INSERT INTO scans(uid,code,kind,ref,pts,at) VALUES (?,?,'challenge',?,1,1)").bind(uid,'challenge-'+game,game).run();
 }
 assert.equal((await tick(1049)).sent,0);
 assert.equal((await tick(1050)).sent,1);
 assert.equal(open(sent.at(-1).body,ecdh[1],d1.keys.auth).url,'/desafios');
 assert.equal((await tick(1051)).queued,0);
 // Inscrição encerrada some; erro temporário volta para a fila
 answer = 503; await json('/staff/push', { staff: true, method: 'POST', body: { title: 'Tenta de novo', body: '' } });
 for (let i = 0; i < 50 && (await json('/staff/push', { staff: true })).pending !== 2; i++) await new Promise((r) => setTimeout(r, 30));
 assert.equal((await json('/staff/push', { staff: true })).pending, 2, 'erro temporário mantém na fila');
 answer = 0; assert.equal((await tick(0)).retry, 2, 'interrupção da rede não descarta o aviso');
 assert.equal((await json('/staff/push', { staff: true })).pending, 2);
 answer = 410; assert.equal((await tick(0)).gone, 2);
 assert.deepEqual(await json('/staff/push', { staff: true }), { on: true, people: 0, devices: 0, pending: 0 });
 answer = 201;
 await call('/me/push', { uid: 1, method: 'POST', body: d1 });
 assert.equal((await call('/me/push', { uid: 2, method: 'DELETE', body: { endpoint: d1.endpoint } })).status, 200);
 assert.equal((await json('/staff/push', { staff: true })).devices, 1, 'ninguém remove o aparelho de outra pessoa');
 await call('/me/push', { uid: 1, method: 'DELETE', body: { endpoint: d1.endpoint } });
 assert.equal((await json('/staff/push', { staff: true })).devices, 0);

 // Sem chaves: push desligado, resto do app igual
 await mf.dispose();
 mf = new Miniflare(convertV4MiniflareOptions({ ...base, bindings: { HMAC_KEY: key, STAFF_PASSWORD_HASH: staffHash, DEMO: '1' } }));
 assert.equal((await json('/me/push', { uid: 1 })).key, null);
 assert.equal((await call('/me/push', { uid: 1, method: 'POST', body: d1 })).status, 400);
 assert.equal((await call('/staff/push', { staff: true, method: 'POST', body: { title: 'Sem chave', body: '' } })).status, 503);
 assert.equal((await call('/me/sync', { uid: 1 })).status, 200);
 console.log('OK: inscrição e boas-vindas; lembrete de sessão; vaga na espera e pré-confirmação da mentoria; sorteio; aviso geral; fila com nova tentativa; inscrição encerrada removida; push desligado sem chaves.');
} finally { await mf?.dispose(); await rm(dir, { recursive: true, force: true }); }
