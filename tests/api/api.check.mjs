// Testa o Worker e o D1 reais no simulador, com persistência isolada e dados fictícios.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const dir = await mkdtemp(join(tmpdir(), 'dfc26-check-'));
const key = 'isolated-test-key-not-a-real-credential';
const password = 'test-staff';
const staffHash = createHmac('sha256', key).update('staff-password:v1:' + password).digest('base64url');
let mf;
try {
 const worker = join(dir, 'worker.mjs');
 await build({ entryPoints: ['worker/index.ts'], bundle: true, format: 'esm', platform: 'browser', outfile: worker, external: ['cloudflare:workers'], loader: { '.webp': 'binary' } });
 const options = { script: await readFile(worker, 'utf8'), modules: true, compatibilityDate: '2026-10-01', d1Databases: ['DB'], durableObjects: { RAFFLE: { className: 'Raffle', useSQLite: true } }, resourcePersistencePath: join(dir, 'data'), bindings: { HMAC_KEY: key, STAFF_PASSWORD_HASH: staffHash, DEMO: '1' } };
 mf = new Miniflare(convertV4MiniflareOptions(options));
 let db = await mf.getD1Database('DB');
 // Estrutura inicial apenas no banco temporário vazio criado acima.
 await db.exec((await readFile('worker/schema.sql', 'utf8')).replace(/--[^\n]*/g, '').replace(/\s+/g, ' '));
 await db.prepare("INSERT INTO registrants(id,cpf_h,email_h,birth_h,ticket,nick) VALUES (1,'c1','e1','b1','TEST-1','test1')").run();
 // A migração deve preservar a pessoa que já existia.
 await db.exec((await readFile('worker/migrations/0001_mentorship_feedback.sql', 'utf8')).replace(/--[^\n]*/g, '').replace(/\s+/g, ' '));
 await db.prepare("UPDATE registrants SET points = 40 WHERE id = 1").run();
 await db.exec((await readFile('worker/migrations/0002_reuniao_1511.sql', 'utf8')).replace(/--[^\n]*/g, '').replace(/\s+/g, ' '));
 await db.exec((await readFile('worker/migrations/0003_push.sql', 'utf8')).replace(/--[^\n]*/g, '').replace(/\s+/g, ' '));
 await db.prepare('INSERT INTO raffle_entries(round,uid,at) VALUES(0,1,1)').run();
 await db.exec((await readFile('worker/migrations/0004_raffle_performance.sql', 'utf8')).replace(/\s+/g, ' '));
 await db.exec((await readFile('worker/migrations/0005_workshop_bookings.sql', 'utf8')).replace(/\s+/g, ' '));
 assert.equal((await db.prepare('SELECT entries FROM raffle_totals WHERE round=0').first()).entries,1);
 assert.deepEqual(await db.prepare('SELECT COUNT(*) n, SUM(points) p FROM registrants').first(), { n: 1, p: 40 }, 'migrações 0002 e 0003 preservam inscritos e pontos');
 await db.prepare("UPDATE registrants SET points = 0, points_at = 0 WHERE id = 1").run();
 for (let uid = 2; uid <= 40; uid++) await db.prepare('INSERT INTO registrants(id,cpf_h,email_h,birth_h,ticket,nick) VALUES (?,?,?,?,?,?)').bind(uid, 'c'+uid, 'e'+uid, 'b'+uid, 'TEST-'+uid, 'test'+uid).run();
 const cookie = (uid) => {
  const body = `${uid}.${Date.now()+864e5}`;
  return 's=' + body + '.' + createHmac('sha256', key).update('session:'+body).digest('base64url');
 };
 const staffLogin = await mf.dispatchFetch('http://localhost/api/staff/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
 assert.equal(staffLogin.status, 204);
 const staffCookie = staffLogin.headers.get('set-cookie').split(';')[0];
 const authCookie = (uid, staff) => [uid ? cookie(uid) : null, staff ? staffCookie : null].filter(Boolean).join('; ');
 async function call(path, { uid, staff, method = 'GET', body, now = -1, origin } = {}) {
  return mf.dispatchFetch('http://localhost/api'+path, { method, headers: { cookie: authCookie(uid, staff), 'x-demo-now': String(now), ...(origin ? { origin } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
 }
 assert.equal((await call('/me/mentorships')).status, 401);
 const { sessions } = JSON.parse(await readFile('src/lib/schedule.json', 'utf8'));
 const workshop = sessions.find((session) => session.track === 'workshops');
 const createWorkshop = { staff: true, method: 'POST', body: { sessionId: workshop.id, capacity: 1, opensAt: 540 } };
 const created = await call('/staff/mentorships', createWorkshop);
 assert.equal(created.status, 201);
 const reservedWorkshop = await created.json();
 assert.equal((await call('/staff/mentorships', createWorkshop)).status, 409);
 const reserveWorkshop = (uid, now) => call('/me/mentorships/' + reservedWorkshop.id, { uid, now, method: 'POST' });
 assert.equal((await reserveWorkshop(35, 539)).status, 409);
 const workshopBooking = (await (await reserveWorkshop(35, 540)).json()).find((activity) => activity.sessionId === workshop.id);
 assert.equal(workshopBooking.status, 'confirmed');
 assert.equal(workshopBooking.room, workshop.room);
 assert.equal((await (await reserveWorkshop(36, 540)).json()).find((activity) => activity.id === reservedWorkshop.id).status, 'waiting');
 const workshopQr = (uid, now) => call('/me/scan', { uid, now, method: 'POST', body: { code: reservedWorkshop.code } }).then(r => r.json());
 for (const [uid, now] of [[35, 0], [36, workshop.end + 60], [37, -1]]) assert.equal((await workshopQr(uid, now)).pts, 70);
 assert.equal((await workshopQr(37, workshop.start)).reason, 'dup');
 const bookingState = await db.prepare('SELECT uid,position,checked_in_at FROM mentorship_queue_positions WHERE mid=? ORDER BY position').bind(reservedWorkshop.id).all();
 assert.deepEqual(bookingState.results, [{ uid: 35, position: 1, checked_in_at: null }, { uid: 36, position: 2, checked_in_at: null }]);
 const workshopCheckin = await call('/me/mentorships/'+reservedWorkshop.id+'/checkin', { uid: 35, now: workshop.start, method: 'PUT' });
 assert.equal((await workshopCheckin.json()).reason, 'dup');
 assert.ok((await db.prepare('SELECT checked_in_at FROM mentorship_bookings WHERE uid=35 AND mid=?').bind(reservedWorkshop.id).first()).checked_in_at);
 await db.prepare('DELETE FROM scans WHERE uid = 35').run();
 await db.prepare('UPDATE registrants SET points = 0, points_at = 0 WHERE id = 35').run();
 await db.prepare('DELETE FROM mentorship_bookings WHERE mid = ?').bind(reservedWorkshop.id).run();
 await db.prepare('DELETE FROM mentorships WHERE id = ?').bind(reservedWorkshop.id).run();
 const codes = await (await call('/dev/codes')).json();
 const talk = codes.find((c) => c.label.startsWith('Sessão'));
 assert.ok(talk, 'grade atual tem QR de sessão');
 const talkReward = await (await call('/me/scan', { uid: 40, method: 'POST', now: -1, body: { code: talk.code } })).json();
 assert.equal(talkReward.pts,70);
 assert.ok(talkReward.mascot);
 const hiddenCode = talkReward.mascot === 'lobo' ? 'm-tatu-q3p9' : 'm-lobo-x7k2';
 assert.equal((await (await call('/me/scan', { uid: 40, method: 'POST', now: talk.at, body: { code: talk.code } })).json()).reason, 'dup');
 // Gamificação usa o mesmo Worker: limites de horário, crédito único e posts concorrentes.
 const scan = (code, now) => call('/me/scan', {uid:40, method:'POST', now, body:{code}}).then((r)=>r.json());
 assert.equal((await scan('invalid',540)).reason,'unknown');
 assert.equal((await scan('m-lobo-x7k2',-1)).reason,'early');
 assert.equal((await scan(hiddenCode,540)).pts,50);
 assert.equal((await scan(hiddenCode,540)).reason,'dup');
 assert.equal((await scan('e-gdg-4k8m',540)).pts,15);
 assert.equal((await scan('e-gdg-4k8m',540)).reason,'dup');
 assert.equal((await scan(talk.code,1440)).reason,'dup');
 const earlyClosing=await scan('fim-dfc26-b7',1049);
 assert.equal(earlyClosing.kind,'sorteio');
 assert.equal(earlyClosing.pts,0);
 assert.equal((await (await call('/me/raffle',{uid:40})).json()).entered,true);
 const closingReads=await Promise.all([1,2].map(()=>scan('fim-dfc26-b7',1050)));
 assert.deepEqual(closingReads.map(r=>r.pts??0).sort((a,b)=>a-b),[0,100]);
 assert.equal((await scan('fim-dfc26-b7',1050)).reason,'dup');
 assert.equal((await scan('fb-dfc26-r8',1050)).reason,'unknown');
 assert.equal((await call('/me/quiz',{uid:40,method:'POST',now:1200,body:{sid:'s03',answers:[0,1]}})).status,400,'quiz do protótipo indisponível na grade real');
 assert.equal((await call('/me/post',{uid:40,method:'POST',body:{url:'javascript:alert(1)'}})).status,400);
 const posts = await Promise.all(Array.from({length:8},(_,i)=>call('/me/post',{uid:40,method:'POST',body:{url:`https://example.test/post/${i}`}})));
 assert.equal(posts.filter((r)=>r.status===200).length,3,'limite de 3 posts também com pedidos concorrentes');
 assert.equal(posts.filter((r)=>r.status===409).length,5);
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=40').first()).points,325,'20 sessão + 50 mascote da sessão + 50 mascote + 15 estande + 100 fim + 90 posts');
 // Encerramento também coloca no sorteio; espaços e cabine pontuam uma vez.
 assert.equal((await (await call('/me/raffle',{uid:40})).json()).entered,true);
 assert.equal((await (await call('/me/raffle',{uid:40})).json()).entries,1);
 assert.equal((await scan('x-loja-5t2n',540)).pts,10);
 assert.equal((await (await call('/me/visit',{uid:40,method:'POST',now:-1,body:{place:'cabine'}})).json()).reason,'early');
 assert.equal((await (await call('/me/visit',{uid:40,method:'POST',now:540,body:{place:'cabine'}})).json()).pts,10);
 assert.equal((await (await call('/me/visit',{uid:40,method:'POST',now:540,body:{place:'cabine'}})).json()).reason,'dup');
 await db.prepare('UPDATE registrants SET points = 275 WHERE id=40').run();
 // Login por CPF + telefone e cadastro na hora com telefone.
 assert.equal((await call('/staff/registrant',{staff:true,method:'POST',body:{name:'Fone Teste',cpf:'52998224725',email:'fone@example.test',phone:'(62) 99999-0000'}})).status,200);
 assert.equal((await call('/login',{method:'POST',body:{cpf:'529.982.247-25',method:'phone',value:'+55 62 99999-0000'}})).status,200);
 assert.equal((await call('/login',{method:'POST',body:{cpf:'52998224725',method:'phone',value:'62988887777'}})).status,404);
 assert.equal((await call('/login',{method:'POST',body:{cpf:'52998224725',method:'email',value:'fone@example.test'}})).status,200);
 await db.prepare("DELETE FROM registrants WHERE ticket LIKE 'DFC26-L%'").run();
 // Perfil: LinkedIn aceita link ou usuário e guarda só o identificador.
 assert.equal((await (await call('/me/linkedin',{uid:40,method:'PUT',body:{linkedin:'https://www.linkedin.com/in/pessoa-teste/?x=1'}})).json()).linkedin,'pessoa-teste');
 assert.equal((await call('/me/linkedin',{uid:40,method:'PUT',body:{linkedin:'https://example.test/x y'}})).status,400);
 // Empate no ranking: fica na frente quem chegou primeiro à pontuação.
 await db.prepare('UPDATE registrants SET nick_set=1, points=275 WHERE id=39').run();
 await db.prepare('UPDATE registrants SET nick_set=1, points_at=points_at-60000 WHERE id=40').run();
 assert.equal((await (await call('/me/sync',{uid:40})).json()).ranking.rank,1,'empate: quem pontuou antes fica em 1º');
 assert.equal((await (await call('/me/sync',{uid:39})).json()).ranking.rank,2);
 await db.prepare('UPDATE registrants SET nick_set=0, points=0 WHERE id=39').run();
 // Lojinha: cupom pela faixa de pontos, uma vez; brinde uma vez.
 assert.equal((await call('/me/redeem',{uid:1,method:'POST',body:{item:'cupom'}})).status,409,'sem pontos não há cupom');
 const coupon = (uid)=>call('/me/redeem',{uid,method:'POST',body:{item:'cupom'}});
 await db.prepare('UPDATE registrants SET points = 799 WHERE id=40').run();
 assert.equal((await coupon(40)).status,409);
 await db.prepare('UPDATE registrants SET points = 800 WHERE id=40').run();
 const coupons = await Promise.all([coupon(40),coupon(40)]);
 assert.deepEqual(coupons.map(r=>r.status).sort(),[201,409]);
 assert.equal((await (await coupons.find(r=>r.ok).json()).detail),'15%');
 await db.prepare('UPDATE registrants SET points = 1200 WHERE id=40').run();
 assert.equal((await coupon(40)).status,409);
 await db.prepare('UPDATE registrants SET points = 1200 WHERE id=39').run();
 assert.equal((await (await coupon(39)).json()).detail,'25%');
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=39').first()).points,1200);
 const pack = () => call('/me/redeem',{uid:40,method:'POST',body:{item:'adesivos'}});
 await db.prepare('UPDATE registrants SET points=999 WHERE id=40').run();
 assert.equal((await pack()).status,409);
 await db.prepare('UPDATE registrants SET points=1000 WHERE id=40').run();
 assert.equal((await pack()).status,201);
 assert.equal((await pack()).status,409);
 assert.equal((await (await call('/staff/redemptions',{staff:true})).json()).length,3);
 await db.prepare('UPDATE registrants SET points = 275 WHERE id=40').run();
 await db.prepare('UPDATE registrants SET points = 0 WHERE id=39').run();
 // Concurso do nome: até 3 sugestões ocultas; finalistas fecham as sugestões e abrem o voto.
 for (const name of ['Pequi','pequi','Guará','Ipê','Buriti']) await call('/me/names',{uid:40,method:'POST',body:{name}});
 assert.deepEqual((await (await call('/me/names',{uid:40})).json()).mine,['Pequi','Guará','Ipê']);
 await call('/me/names',{uid:38,method:'POST',body:{name:'PEQUI'}});
 const names = await (await call('/staff/names',{staff:true})).json();
 assert.equal(names.find((n)=>n.name.toLowerCase()==='pequi').n,2);
 assert.equal((await call('/me/names/vote',{uid:38,method:'PUT',body:{sid:names[0].id}})).status,409,'sem finalista não há voto');
 await call('/staff/names/finalist',{staff:true,method:'POST',body:{id:names[0].id,finalist:true}});
 assert.equal((await call('/me/names',{uid:38,method:'POST',body:{name:'Tarde demais'}})).status,409);
 assert.equal((await call('/me/names/vote',{uid:38,method:'PUT',body:{sid:names[0].id}})).status,200);
 assert.equal((await (await call('/staff/names',{staff:true})).json())[0].votes,1);
 // Sorteio: QR próprio entra sem depender do dia; cada sorteado sai da lista; nova rodada zera.
 assert.equal((await scan('sorteio-dfc26-k4',-1)).reason,'dup','quem leu o encerramento já está dentro');
 assert.equal((await (await call('/me/scan',{uid:38,method:'POST',now:-1,body:{code:'sorteio-dfc26-k4'}})).json()).ok,true);
 const drawMany = (body) => call('/staff/raffle/draw',{staff:true,method:'POST',body});
 for (const count of [0, -1, 1.5, "2", null]) assert.equal((await drawMany({count})).status,400);
 assert.equal((await drawMany({count:3})).status,409);
 const previous = await (await call('/staff/raffle',{staff:true})).json();
 const listeners = await Promise.all([38,40].map(async uid => {
  const {webSocket} = await mf.dispatchFetch('http://localhost/api/me/raffle/ws',{headers:{upgrade:'websocket',cookie:cookie(uid)}});
  webSocket.accept();
  const message = new Promise((resolve,reject)=>{
   const timeout = setTimeout(()=>reject(new Error('Resultado em grupo não chegou')),2000);
   webSocket.addEventListener('message',event=>{clearTimeout(timeout);resolve(JSON.parse(event.data));},{once:true});
  });
  return {uid,webSocket,message};
 }));
 const draws = await Promise.all([1,2].map(()=>drawMany({count:2,round:previous.round,previousWinners:0})));
 assert.deepEqual(draws.map(r=>r.status).sort(),[200,409]);
 const { winners: drawn } = await draws.find(r=>r.ok).json();
 for (const {uid,webSocket,message} of listeners) {
  assert.deepEqual(await message,{t:'draw',won:true,nick:'test'+uid,count:2});
  webSocket.close();
 }
 assert.deepEqual(drawn.map((d)=>d.nick).sort(),['test38','test40']);
 assert.deepEqual(drawn.map(({ drawOrder })=>drawOrder),[1,2]);
 for(const [route, required] of [['/me/raffle',{uid:38}],['/staff/raffle',{staff:true}]]){
  const {winners}=await (await call(route,required)).json();
  assert.deepEqual(winners.map(({ drawOrder, nick })=>({ drawOrder,nick })),[...drawn].reverse().map(({ drawOrder,nick })=>({ drawOrder,nick })));
 }
 assert.equal((await call('/staff/raffle/draw',{staff:true,method:'POST'})).status,409,'ninguém é sorteado duas vezes');
 assert.equal((await (await call('/me/raffle',{uid:38})).json()).winners.filter((x)=>x.me).length,1);
 const resets=await Promise.all([1,2].map(()=>call('/staff/raffle/reset',{staff:true,method:'POST',body:{round:previous.round}})));
 assert.deepEqual(resets.map(r=>r.status).sort(),[200,409]);
 assert.deepEqual(await (await call('/me/raffle',{uid:38})).json(),{round:previous.round+1,entered:false,entries:0,winners:[]});
 const sock = await mf.dispatchFetch('http://localhost/api/me/raffle/ws',{headers:{upgrade:'websocket',cookie:cookie(38)}});
 assert.equal(sock.status,101,'WebSocket do sorteio abre para quem está logado');
 sock.webSocket.accept();
 const heard = new Promise((ok)=>sock.webSocket.addEventListener('message',(e)=>ok(JSON.parse(e.data))));
 const staffSocketPath = 'http://localhost/api/staff/raffle/ws';
 assert.equal((await mf.dispatchFetch(staffSocketPath,{headers:{upgrade:'websocket',cookie:cookie(38)}})).status,401);
 const staffSocket = await mf.dispatchFetch(staffSocketPath,{headers:{upgrade:'websocket',cookie:staffCookie}});
 assert.equal(staffSocket.status,101);
 staffSocket.webSocket.accept();
 const staffHeard = new Promise((resolve,reject)=>{
  const timer = setTimeout(()=>reject(new Error('O painel não recebeu a inscrição ao vivo')),2000);
  staffSocket.webSocket.addEventListener('message',(event)=>{ clearTimeout(timer); resolve(event.data); },{ once:true });
 });
 await call('/me/scan',{uid:38,method:'POST',now:-1,body:{code:'sorteio-dfc26-k4'}});
 assert.equal(await staffHeard,'refresh');
 assert.equal((await (await call('/staff/raffle',{staff:true})).json()).online,1,'o painel não conta como participante');
 staffSocket.webSocket.close();
 assert.equal((await (await call('/staff/raffle/draw',{staff:true,method:'POST'})).json()).drawOrder,1);
 assert.deepEqual(await heard,{t:'draw',won:true,nick:'test38'},'resultado chega na hora pelo WebSocket');
 sock.webSocket.close();
 assert.equal((await mf.dispatchFetch('http://localhost/api/me/raffle/ws',{headers:{upgrade:'websocket'}})).status,401);
 await db.prepare('UPDATE registrants SET nick_set=1 WHERE id=40').run();
 const ranked = await (await call('/me/sync',{uid:40})).json();
 assert.equal(ranked.ranking.rank,1);
 assert.equal(ranked.ranking.top[0].points,275);
 assert.equal((await call('/staff/mentorships')).status, 401);
 assert.equal((await call('/me/feedback', {uid:1, method:'PUT', origin:'https://other.test', body:{stars:5,message:''}})).status,403);
 async function slot(title, start = 600, end = 660, capacity = 20, opensAt = -1) {
  const response = await call('/staff/mentorships', { staff: true, method:'POST', body: { title, mentor:'Mentora fictícia', description:'Somente teste', start, end, room:'Sala de teste', capacity, opensAt } });
  assert.equal(response.status, 201);
  return (await response.json()).id;
 }
 // Inscrição com hora de abertura, pré-confirmação, check-in por QR e ausência automática.
 const flow = await slot('Fluxo do dia', 900, 960, 2, 840);
 const flowCode = (await (await call('/staff/codes',{staff:true})).json()).find((c)=>c.label.includes('Fluxo do dia')).code;
 assert.equal((await call('/me/mentorships/'+flow,{uid:31,method:'POST',now:839})).status,409,'antes da abertura');
 for (const uid of [31,32,33]) assert.equal((await call('/me/mentorships/'+flow,{uid,method:'POST',now:840})).status,200);
 assert.equal((await call('/me/mentorships/'+flow+'/going',{uid:31,method:'PUT',now:894})).status,409,'pré-confirmação só 5 min antes');
 assert.equal((await call('/me/mentorships/'+flow+'/going',{uid:31,method:'PUT',now:895})).status,200);
 assert.equal((await (await call('/me/scan',{uid:34,method:'POST',now:1440,body:{code:flowCode}})).json()).pts,70);
 const scanAs = (uid, now) => call('/me/mentorships/'+flow+'/checkin',{uid,method:'PUT',now}).then((r)=>r.json());
 assert.equal((await scanAs(31,880)).reason,'mt-window');
 assert.equal((await scanAs(33,895)).reason,'mt-wait');
 assert.equal((await scanAs(34,895)).reason,'mt-none');
 assert.equal((await scanAs(31,895)).pts,70,'check-in pontua');
 assert.equal((await scanAs(31,896)).reason,'dup');
 assert.equal((await (await call('/me/scan',{uid:31,method:'POST',now:896,body:{code:flowCode}})).json()).reason,'dup');
 // 32 não leu o QR até 10 min depois do início: perde a vaga e 33 sobe.
 const after = (await (await call('/me/mentorships',{uid:33,now:910})).json()).find((m)=>m.id===flow);
 assert.equal(after.status,'confirmed');
 assert.equal((await (await call('/me/mentorships',{uid:32,now:910})).json()).find((m)=>m.id===flow).status,null);
 assert.equal((await (await call('/me/mentorships',{uid:31,now:910})).json()).find((m)=>m.id===flow).checkedIn,1);
 assert.equal((await db.prepare("SELECT cancellation_reason r FROM mentorship_bookings WHERE uid=32 AND mid=?").bind(flow).first()).r,'no_show');
 assert.equal((await scanAs(33,930)).pts,70,'quem foi chamado depois faz check-in até o fim');
 assert.equal((await (await call('/me/sync',{uid:33,now:930})).json()).me.mentorships.length,1);
 await db.prepare('DELETE FROM mentorship_bookings WHERE mid=?').bind(flow).run();
 await db.prepare('UPDATE mentorships SET active=0 WHERE id=?').bind(flow).run();
 const mid = await slot('Teste de concorrência');
 const responses = await Promise.all(Array.from({length:40}, (_, i) => call('/me/mentorships/'+mid, {uid:i+1,method:'POST'})));
 assert.equal(responses.filter((r) => r.ok).length,27,'20 vagas + 7 em espera');
 let queue = await db.prepare('SELECT * FROM mentorship_queue_positions WHERE mid = ? ORDER BY position').bind(mid).all();
 assert.equal(queue.results.length,27);
 const first = queue.results[0], waiting = queue.results[20], last = queue.results[26];
 assert.equal((await call('/me/mentorships/'+mid,{uid:first.uid,method:'POST'})).status,200,'repetição idempotente');
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM mentorship_bookings WHERE uid=? AND mid=?').bind(first.uid,mid).first()).n,1);
 const overlap = await slot('Mesmo horário',630,690,1);
 assert.equal((await call('/me/mentorships/'+overlap,{uid:first.uid,method:'POST'})).status,409);
 assert.equal((await call('/me/mentorships/'+mid,{uid:first.uid,method:'DELETE'})).status,200);
 const promoted = (await (await call('/me/mentorships',{uid:waiting.uid})).json()).find((m)=>m.id===mid);
 assert.equal(promoted.status,'confirmed');
 assert.equal(promoted.position,20);
 // Uma pessoa não cancela inscrições alheias.
 assert.equal((await call('/me/mentorships/'+mid,{uid:40,method:'DELETE'})).status,200);
 assert.ok(await db.prepare('SELECT id FROM mentorship_bookings WHERE id=? AND cancelled_at IS NULL').bind(last.id).first());
 assert.equal((await call('/staff/mentorships/absence',{staff:true,method:'POST',body:{bookingId:waiting.id},now:599})).status,409);
 assert.equal((await call('/staff/mentorships/absence',{staff:true,method:'POST',body:{bookingId:waiting.id},now:600})).status,200);
 assert.equal((await call('/me/mentorships/'+mid,{uid:40,method:'POST',now:600})).status,409,'não entra após início');
 assert.equal((await call('/me/feedback',{uid:1,method:'PUT',body:{stars:6,message:''}})).status,400);
 await Promise.all(Array.from({length:10},()=>call('/me/feedback',{uid:1,method:'PUT',body:{stars:5,message:'Resposta fictícia'}})));
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=1').first()).points,30,'feedback pontua uma vez');
 assert.ok((await db.prepare('SELECT points_at FROM registrants WHERE id=1').first()).points_at > 0,'hora da pontuação gravada também pelo gatilho do feedback');
 await call('/me/feedback',{uid:1,method:'PUT',body:{stars:4,message:'Atualizado'}});
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=1').first()).points,30);
 await db.prepare("INSERT INTO scans VALUES (2,'old-feedback','feedback',NULL,30,0)").run();
 await db.prepare('UPDATE registrants SET points=30 WHERE id=2').run();
 await call('/me/feedback',{uid:2,method:'PUT',body:{stars:5,message:''}});
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=2').first()).points,30,'não duplica crédito legado');
 const calendar = await (await call('/me/agenda.ics',{uid:queue.results[2].uid})).text();
 assert.match(calendar,/Teste de concorrência/);
 // Reinicia o processo: reservas e feedback precisam continuar disponíveis.
 await mf.dispose(); mf = new Miniflare(convertV4MiniflareOptions(options)); db = await mf.getD1Database('DB');
 assert.equal((await db.prepare('SELECT message FROM event_feedback WHERE uid=1').first()).message,'Atualizado');
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM mentorship_bookings WHERE cancelled_at IS NULL').first()).n,25);
 await mf.dispose();
 mf = new Miniflare(convertV4MiniflareOptions({
  ...options,
  bindings: {...options.bindings, DEMO:'0'},
  ratelimits: { LOGIN_ACCOUNT_LIMIT: { namespace_id:'26112502', simple:{ limit:2, period:60 } } }
 }));
 db = await mf.getD1Database('DB');
 assert.equal((await call('/dev/codes')).status,404,'códigos demo fechados em produção');
 const pending = await (await call('/me/post',{uid:39,method:'POST',body:{url:'https://example.test/pending'}})).json();
 assert.equal(pending.status,'pending');
 assert.equal(pending.points,undefined);
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=39').first()).points,0,'post pendente não concede pontos');
 assert.equal((await call('/staff/posts')).status,401);
 const [post] = await (await call('/staff/posts',{staff:true})).json();
 const approve = () => call('/staff/posts/'+post.id,{staff:true,method:'PUT',body:{status:'ok'}});
 assert.deepEqual((await Promise.all([approve(),approve()])).map((r)=>r.status).sort(),[200,404]);
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=39').first()).points,30,'aprovação concede pontos uma vez');
 assert.deepEqual(await (await call('/staff/posts',{staff:true})).json(),[]);
 assert.equal((await scan('sorteio-dfc26-k4',-1)).reason,'unknown','QR de teste não funciona em produção');
 const productionCodes = await (await call('/staff/codes',{staff:true})).json();
 const raffleCode = productionCodes.find((code)=>code.kind==='sorteio');
 assert.match(raffleCode.code,/^v-/);
 const login = (method,value) => call('/login',{method:'POST',body:{cpf:'52998224725',method,value}});
 assert.equal((await login('email','wrong@example.test')).status,404);
 assert.equal((await login('phone','62988887777')).status,404);
 const limited = await login('email','fone@example.test');
 assert.equal(limited.status,429);
 assert.equal(limited.headers.get('Retry-After'),'60');
 const previewNick = (nick, uid = 39) => call('/me/nick/validate',{uid,method:'POST',body:{nick}});
 const saveNick = (body, uid = 39) => call('/me/nick',{uid,method:'PUT',body});
 assert.equal((await previewNick(' ')).status,400);
 assert.equal((await previewNick('Dev 18')).status,200);
 assert.equal((await previewNick('Dev 717')).status,200);
 for (const nick of ['idiota','arrombado','b0st4','m e r d a']) {
  assert.equal((await previewNick(nick)).status,422);
 }
 const candidate = await (await previewNick('  João  ')).json();
 assert.equal(candidate.nick,'João');
 assert.equal((await db.prepare('SELECT nick_set FROM registrants WHERE id=39').first()).nick_set,0);
 assert.equal((await saveNick({nick:candidate.nick})).status,409);
 assert.equal((await saveNick({...candidate,nick:'Maria'})).status,409);
 assert.equal((await saveNick(candidate,1)).status,409);
 const otherCandidate = await (await previewNick('Ana Clara')).json();
 await db.prepare("UPDATE registrants SET nick = 'arrombado', nick_set = 1, points = 999 WHERE id=37").run();
 await db.prepare("UPDATE registrants SET nick = 'João', nick_set = 1, points = 30 WHERE id=38").run();
 await db.prepare('UPDATE registrants SET points_at=points_at-60000 WHERE id=38').run();
 await db.prepare('UPDATE registrants SET points = 999 WHERE id=1').run();
 await db.prepare("UPDATE registrants SET ticket='DFC26-VISITANTE', nick='Visitante', nick_set=1, points=999 WHERE id=36").run();
 const saves = await Promise.all([saveNick(candidate),saveNick(candidate)]);
 assert.deepEqual(saves.map(r=>r.status),[200,200]);
 assert.equal((await saveNick(otherCandidate)).status,409);
 assert.deepEqual(await (await saves.find(r=>r.ok).json()),{nick:'João'});
 assert.equal((await call('/me/ranking')).status,401);
 const { entries } = await (await call('/me/ranking',{uid:39})).json();
 assert.deepEqual(entries.filter(entry=>entry.nick==='João'),[
  {nick:'João',points:30,position:2,isMe:false}, {nick:'João',points:30,position:3,isMe:true}
 ]);
 assert.ok(entries.every(entry=>entry.points!==999&&Object.keys(entry).length===4));
 const withoutNick = await (await call('/me/sync',{uid:1})).json();
 assert.equal(withoutNick.ranking.rank,null);
 const own = await (await call('/me/sync',{uid:39})).json();
 assert.equal(own.ranking.rank,3);
 const quick = (game,body,uid=11) => call('/me/challenges/'+game,{uid,method:'POST',body});
 const startPoints = (await db.prepare('SELECT points FROM registrants WHERE id=11').first()).points;
 const {question} = await (await call('/me/challenges',{uid:11})).json();
 const speakerTalk = sessions.find(s=>s.id===question.session);
 const speakerAnswer = {session:question.session,speaker:speakerTalk.sp[0]};
 assert.equal((await quick('speaker',{...speakerAnswer,speaker:question.choices.find(id=>id!==speakerAnswer.speaker)})).status,422);
 const speakerWins = await Promise.all([1,2].map(()=>quick('speaker',speakerAnswer).then(r=>r.json())));
 assert.deepEqual(speakerWins.map(r=>r.pts).sort(),[0,30]);
 const groups = new Map();
 for(let i=0;i<6;i++){
  const {mascot}=await (await quick('memory/card',{index:i})).json();
  groups.set(mascot,[...(groups.get(mascot)??[]),i]);
 }
 const pairs = [...groups.values()];
 assert.equal((await quick('memory',{pairs:[pairs[0],pairs[0],pairs[0]]})).status,400);
 assert.equal((await (await quick('memory',{pairs})).json()).pts,40);
 assert.equal((await (await quick('memory',{pairs})).json()).pts,0);
 const nextTalk=sessions.find(s=>s.sp.length && s.track!=='geral' && s.track!=='workshops' && s.track!==speakerTalk.track && (s.end<=speakerTalk.start || s.start>=speakerTalk.end));
 const earlier=sessions.find(s=>s.id!==nextTalk.id && s.id!==speakerTalk.id);
 const routeIds=[speakerTalk.id,nextTalk.id];
 await call('/me/agenda',{uid:11,method:'PUT',body:{agenda:[earlier.id,speakerTalk.id]}});
 assert.equal((await quick('itinerary',{sessions:[speakerTalk.id,speakerTalk.id]})).status,400);
 assert.equal((await quick('itinerary',{sessions:routeIds},36)).status,403);
 assert.equal((await (await quick('itinerary',{sessions:routeIds})).json()).pts,25);
 assert.equal((await (await quick('itinerary',{sessions:routeIds})).json()).pts,0);
 const completed=await (await call('/me/sync',{uid:11})).json();
 assert.deepEqual(completed.me.agenda,[earlier.id,...routeIds]);
 assert.equal(completed.me.points,startPoints+95);
 assert.equal(completed.me.scans.filter(s=>s.kind==='challenge').length,3);
 const {discovery}=await (await call('/me/challenges',{uid:11})).json();
 const answerTrack=sessions.find(s=>s.id===discovery.talk).track;
 assert.equal(sessions.find(s=>s.id===discovery.hint).track,answerTrack);
 assert.notEqual(discovery.talk,discovery.hint);
 const years={tatu:2026,lobo:2025,arara:2024,pequi:2023,tamandua:2022,seriema:2016};
 const chronological=[...discovery.mascots].sort((a,b)=>years[a]-years[b]);
 const tiles=[...discovery.tiles],swaps=[];
 for(let i=0;i<tiles.length;i++){const j=tiles.indexOf(i);if(j!==i){swaps.push([i,j]);[tiles[i],tiles[j]]=[tiles[j],tiles[i]];}}
 for(const [game,wrong,right,points] of [
  ['stand','unknown',discovery.stand,25],['track',discovery.tracks.find(t=>t!==answerTrack),answerTrack,20],
  ['timeline',discovery.mascots,chronological,25],['poster',[[0,0]],swaps,30]
 ]){
  assert.equal((await quick(game,{answer:wrong})).status,422);
  const wins=await Promise.all([1,2].map(()=>quick(game,{answer:right}).then(r=>r.json())));
  assert.deepEqual(wins.map(r=>r.pts).sort((a,b)=>a-b),[0,points]);
 }
 const visitorRound=(await (await call('/me/challenges',{uid:36})).json()).discovery;
 assert.equal((await quick('stand',{answer:visitorRound.stand},36)).status,403);
 const seven=(await (await call('/me/sync',{uid:11})).json()).me;
 assert.equal(seven.points,completed.me.points+100);
 assert.equal(seven.scans.filter(s=>s.kind==='challenge').length,7);
 const unsignedVisit=await mf.dispatchFetch('http://localhost/q/fim-test',{redirect:'manual'});
 assert.equal(unsignedVisit.status,303);
 assert.equal(unsignedVisit.headers.get('Location'),'/entrar?next=%2Fq%2Ffim-test');
 const closingCode=productionCodes.find(c=>c.kind==='fim').code;
 const readClosing=()=>scan(closingCode,1200);
 await readClosing();
 await call('/staff/raffle/reset',{staff:true,method:'POST'});
 const pointsBeforeRound=(await db.prepare('SELECT points FROM registrants WHERE id=40').first()).points;
 const reread=await readClosing();
 assert.equal(reread.ok,true);
 assert.equal(reread.pts,0);
 assert.equal((await readClosing()).reason,'dup');
 assert.deepEqual(await (await call('/me/raffle',{uid:40})).json(),{round:previous.round+2,entered:true,entries:1,winners:[]});
 const singleWinner=await (await call('/staff/raffle/draw',{staff:true,method:'POST'})).json();
 assert.equal(singleWinner.ticket,'TEST-40');
 assert.equal((await db.prepare('SELECT points FROM registrants WHERE id=40').first()).points,pointsBeforeRound);
 console.log('OK: login; sorteio; lojinha; mentorias; QRs; pontos; ranking completo; apelidos moderados e definitivos; posts; modo de produção.');
} finally { await mf?.dispose(); await rm(dir,{recursive:true,force:true}); }
