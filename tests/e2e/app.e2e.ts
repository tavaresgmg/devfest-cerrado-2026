// Fluxos de participante e equipe, conferidos no navegador com banco isolado.
import { test, expect, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });
const STAFF_PASSWORD = 'preview-only';
async function staffLogin(page: Page) {
	const response = await page.request.post('/api/staff/login', { data: { password: STAFF_PASSWORD } });
	expect(response.status()).toBe(204);
}
const at = (now: number) => ({ 'x-demo-now': String(now), 'content-type': 'application/json' });

async function login(page: Page, now?: number) {
	if (now !== undefined) await page.addInitScript((n) => localStorage.setItem('dfc26:demo-now', String(n)), now);
	await page.goto('/entrar');
	await page.getByLabel('CPF', { exact: true }).fill('52998224725');
	await page.getByLabel('E-mail da inscrição').fill('preview@example.test');
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await expect(page).toHaveURL(/\/$/);
}
const scan = (page: Page, code: string, now = 540) => page.request.post('/api/me/scan', { headers: at(now), data: { code } }).then((r) => r.json());

test('menu na ordem combinada, perfil sem ingresso e com LinkedIn, patrocinador em nova aba', async ({ page }) => {
	await login(page);
	await expect(page.getByText('Ver meu ingresso')).toHaveCount(0);
	await expect(page.getByRole('link', { name: /Google/ })).toHaveAttribute('target', '_blank');
	await expect(page.getByRole('link', { name: /Google/ })).toHaveAttribute('href', 'https://developers.google.com/');
	await page.goto('/mais');
	expect(await page.locator('.menu a').evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual([
		'/galeria', '/sorteio', '/mentorias', '/programacao?minha', '/lojinha', '/mascote', '/palestrantes', '/organizacao', '/patrocinadores', '/perfil', '/sobre'
	]);
	await page.screenshot({ path: 'test-results/reuniao-mais.png', fullPage: true });
	await page.goto('/perfil');
	await expect(page.getByText('Ingresso')).toHaveCount(0);
	await page.getByRole('textbox', { name: /LinkedIn/ }).fill('https://www.linkedin.com/in/pessoa-de-teste/');
	await page.getByRole('button', { name: 'Salvar', exact: true }).click();
	await expect(page.getByLabel('QR do seu LinkedIn').locator('svg')).toBeVisible();
	await expect(page.getByRole('textbox', { name: /LinkedIn/ })).toHaveValue('pessoa-de-teste');
	await page.goto('/organizacao');
	await expect(page.getByRole('link', { name: /GDG Goiânia/ })).toHaveAttribute('href', 'https://gdg.community.dev/gdg-goiania/');
});

test('resgata apenas artes oficiais, preserva o bônus dos créditos e mantém cupom bloqueado abaixo de 800 pontos', async ({ page }) => {
	await login(page, 540);
	for (const id of ['tatu', 'tatu-2', '2018']) expect((await page.request.get(`/api/me/mascot-art/${id}`)).status()).toBe(404);
	await page.goto('/qr');
	await expect(page.getByRole('button', { name: 'Mascote escondido' })).toHaveCount(6);
	await page.getByRole('link', { name: 'Como ganhar pontos' }).click();
	await expect(page.getByRole('heading', { name: 'Como ganhar pontos' })).toBeVisible();
	await expect(page.getByText('QR escondido pelo evento, com mascote')).toBeVisible();
	for (const code of ['m-lobo-x7k2', 'm-tatu-q3p9', 'm-cria-gt26', 'e-gdg-4k8m', 'e-wtm-7p2q', 'e-flt-1z9x']) expect((await scan(page, code)).ok).toBe(true);
	await page.goto('/qr');
	await expect(page.getByText('2 de 6')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Tatu-canastra', exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Dev do app', exact: true })).toHaveCount(0);
	expect((await scan(page, 'm-tatu-q3p9')).reason).toBe('dup');
	expect((await page.request.get('/api/me/mascot-art/2018')).status()).toBe(404);
	await page.getByRole('link', { name: 'Ver mascotes das edições' }).click();
	await expect(page.getByRole('heading', { name: 'Tatu-canastra enrolado' })).toBeVisible();
	for (const id of ['tatu', 'tatu-2']) {
		const art = await page.request.get(`/api/me/mascot-art/${id}`);
		expect(art.headers()['content-type']).toBe('image/webp');
		expect(art.headers()['cache-control']).toBe('no-store');
	}
	await page.goBack();
	await expect(page.locator('.seal').filter({ hasText: 'Todos os estandes' })).toContainText('3/9');
	await expect(page.locator('.seal').filter({ hasText: 'Todos os mascotes' })).toContainText('2/6');
	await page.screenshot({ path: 'test-results/reuniao-qr.png', fullPage: true });
	await page.goto('/lojinha');
	await expect(page.getByText('195 pontos')).toBeVisible();
	await expect(page.getByRole('button', { name: /Usar cupom/ })).toHaveCount(0);
	for (const code of ['m-seri-v8n4', 'm-arar-c2w6', 'm-tama-j5r1', 'm-pequ-h9d3']) expect((await scan(page, code)).ok).toBe(true);
	expect((await page.request.get('/api/me/mascot-art/2018')).status()).toBe(200);
	for (const id of ['2015', '2019', '2020-2021', 'criador']) expect((await page.request.get(`/api/me/mascot-art/${id}`)).status()).toBe(404);
	const codes: { kind: string; code: string; at: number }[] = await (await page.request.get('/api/dev/codes')).json();
	for (const item of codes.filter((entry) => entry.kind === 'sessao').slice(0, 3)) expect((await scan(page, item.code, item.at)).ok).toBe(true);
	await page.reload();
	await expect(page.getByText('455 pontos')).toBeVisible();
	await expect(page.getByText('Faltam 345 pontos para o primeiro cupom.')).toBeVisible();
	await expect(page.getByRole('button', { name: /Usar cupom/ })).toHaveCount(0);
	expect((await page.request.post('/api/me/redeem', { data: { item: 'cupom' } })).status()).toBe(409);
	await expect(page.locator('.voucher')).toHaveCount(0);
	await page.screenshot({ path: 'test-results/reuniao-lojinha.png', fullPage: true });
});

test('galeria avisa sobre a parceira e pontua a cabine uma vez', async ({ page }) => {
	await page.route('https://whelydameira.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>Provedor externo</p>' }));
	await login(page, 540);
	const points = async () => (await (await page.request.get('/api/me/sync', { headers: at(540) })).json()).me.points;
	const before = await points();
	await page.goto('/galeria');
	await page.screenshot({ path: 'test-results/reuniao-galeria-aviso.png' });
	await page.getByRole('button', { name: 'Entendi, abrir a cabine' }).click();
	await expect(page.locator('iframe')).toHaveCount(1);
	await expect.poll(points).toBe(before + 10);
	await page.reload();
	await expect(page.locator('iframe')).toHaveCount(1);
	expect(await points()).toBe(before + 10);
});

test('concurso do nome: sugestões ocultas, finalistas pela equipe e voto', async ({ page }) => {
	await login(page);
	await page.goto('/mascote');
	for (const name of ['Pequizito', 'Guará']) {
		await page.getByLabel('Sugestão de nome').fill(name);
		await page.getByRole('button', { name: 'Enviar' }).click();
		await expect(page.locator('.mine li').filter({ hasText: name })).toBeVisible();
	}
	await page.goto('/equipe?area=mascote');
	await page.getByLabel('Senha da equipe').fill(STAFF_PASSWORD);
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await page.getByRole('button', { name: 'Ver sugestões e votos' }).click();
	await page.locator('.name').filter({ hasText: 'Guará' }).getByRole('button', { name: 'Finalista' }).click();
	await expect(page.getByText('Votação aberta.')).toBeVisible();
	await page.goto('/mascote');
	await page.getByRole('radio', { name: /Guará/ }).click();
	await expect(page.getByRole('radio', { name: /Guará/ })).toHaveAttribute('aria-checked', 'true');
	await page.screenshot({ path: 'test-results/reuniao-nome.png' });
});

test('mentoria: abre no horário, pré-confirmação na tela inicial, check-in pelo app', async ({ page }) => {
	await login(page, 700);
	await staffLogin(page);
	const created = await (await page.request.post('/api/staff/mentorships', { headers: at(700), data: { title: 'Carreira em IA', mentor: 'Mentora fictícia', description: '', start: 780, end: 840, opensAt: 720, room: 'Mesa 2', capacity: 1 } })).json();
	await page.goto('/mentorias');
	await expect(page.getByRole('button', { name: 'Inscrições abrem às 12h' })).toBeDisabled();
	await page.evaluate(() => localStorage.setItem('dfc26:demo-now', '720'));
	await page.addInitScript(() => localStorage.setItem('dfc26:demo-now', localStorage.getItem('dfc26:keep-now') ?? '720'));
	await page.reload();
	await page.locator('article').filter({ hasText: 'Carreira em IA' }).getByRole('button', { name: 'Reservar vaga' }).click();
	await expect(page.getByText('Vaga confirmada', { exact: true })).toBeVisible();
	await page.evaluate(() => localStorage.setItem('dfc26:keep-now', '776'));
	await page.goto('/');
	await expect(page.getByText('Você vai à mentoria Carreira em IA?')).toBeVisible();
	await page.screenshot({ path: 'test-results/reuniao-mentoria-confirmar.png' });
	await page.getByRole('button', { name: 'Vou', exact: true }).click();
	await page.getByRole('button', { name: 'Confirmar presença', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Confirmar presença', exact: true })).toHaveCount(0);
	await page.goto('/mentorias');
	await expect(page.getByText('Presença confirmada')).toBeVisible();
});

test('sorteio: entra pelo QR e a tela mostra o resultado', async ({ page }) => {
	await login(page);
	await page.goto('/sorteio');
	await expect(page.getByRole('button', { name: 'Ler QR do sorteio' })).toBeVisible();
	expect((await scan(page, 'sorteio-dfc26-k4', -1)).ok).toBe(true);
	await page.reload();
	await expect(page.getByText('Deixe esta tela aberta')).toBeVisible();
	await page.screenshot({ path: 'test-results/reuniao-sorteio-dentro.png' });
	await staffLogin(page);
	expect((await page.request.post('/api/staff/raffle/draw')).status()).toBe(200);
	await expect(page.getByRole('alertdialog', { name: 'Você ganhou o sorteio' })).toBeVisible({ timeout: 25000 });
	await expect(page.locator('.winners li').first()).toContainText('1º sorteado:');
	await page.screenshot({ path: 'test-results/reuniao-sorteio-ganhou.png' });
	await page.reload();
	const prize = page.getByRole('alertdialog', { name: 'Você ganhou o sorteio' });
	await expect(prize).toBeVisible();
	await prize.getByRole('button', {name:'Fechar'}).click();
	await page.getByRole('button', {name:'Mostrar meu prêmio'}).click();
	await expect(prize).toBeVisible();
});

test('login por telefone e folha de QR codes da equipe', async ({ page }) => {
	await staffLogin(page);
	expect((await page.request.post('/api/staff/registrant', { data: { name: 'Fone', cpf: '11144477735', email: 'fone@example.test', phone: '62 99999-0000' } })).status()).toBe(200);
	await page.goto('/entrar');
	await page.getByLabel('CPF', { exact: true }).fill('11144477735');
	await page.getByRole('button', { name: 'Telefone' }).click();
	await page.getByLabel(/Telefone da inscrição/).fill('(62) 99999-0000');
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Escolha seu apelido' })).toBeVisible();
	await page.goto('/equipe/qrs');
	await expect(page).toHaveURL(/\/equipe\/qrs$/);
	await expect(page.locator('article').filter({ hasText: 'Entra no sorteio' }).first().locator('svg')).toBeVisible();
	await expect(page.locator('article').filter({ hasText: 'Carreira em IA' })).toBeVisible();
	expect(await page.locator('article').count()).toBeGreaterThan(40);
	await page.emulateMedia({ media: 'print' });
	await page.screenshot({ path: 'test-results/reuniao-qrs-impressao.png' });
});

test('área da equipe exige senha, compartilha a sessão e encerra no botão Sair', async ({ page }) => {
	expect((await page.request.get('/api/staff/raffle', { headers: { 'x-staff-key': STAFF_PASSWORD } })).status()).toBe(401);
	const response = await page.request.get('/equipe/qrs', { maxRedirects: 0 });
	expect(response.status()).toBe(303);
	expect(response.headers().location).toBe('/equipe/entrar?next=%2Fequipe%2Fqrs');
	await page.goto('/equipe/qrs');
	await expect(page.getByRole('heading', { name: 'Acesso da equipe' })).toBeVisible();
	await page.getByLabel('Senha da equipe').fill('incorreta');
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText('Senha da equipe incorreta.');
	await page.getByLabel('Senha da equipe').fill(STAFF_PASSWORD);
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await expect(page).toHaveURL(/\/equipe\/qrs$/);
	await expect(page.locator('article').first()).toBeVisible();
	await page.getByRole('link', { name: 'Voltar', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
	await page.getByRole('navigation', { name: 'Ferramentas da equipe' }).getByRole('link', { name: 'Credenciamento' }).click();
	await page.getByLabel('CPF ou código do ingresso').fill('PREVIEW-ONLY');
	await page.getByRole('button', { name: 'Buscar' }).click();
	await expect(page.getByText('Ingresso PREVIEW-ONLY')).toBeVisible();
	await page.getByRole('link', { name: 'Sorteio', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Sorteio', exact: true })).toBeVisible();
	await expect(page.getByRole('region', { name: 'Ordem do sorteio' }).getByText('1º sorteado:', { exact: false })).toBeVisible();
	await page.getByRole('link', { name: 'Abrir QR do sorteio' }).click();
	await page.getByRole('button', { name: 'Projetar QR do sorteio' }).click();
	await expect(page.getByRole('dialog', { name: 'DevFest Cerrado · Sorteio' }).locator('svg')).toBeVisible();
	await page.getByRole('button', { name: 'Fechar projeção' }).click();
	await page.getByRole('button', { name: 'Sair da equipe' }).click();
	await expect(page.getByRole('heading', { name: 'Acesso da equipe' })).toBeVisible();
	expect((await page.request.get('/api/staff/session')).status()).toBe(401);
});
