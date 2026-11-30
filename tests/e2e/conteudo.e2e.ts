import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('dfc26:demo-now', '540'));
	await page.goto('/entrar');
	await page.getByLabel('CPF', { exact: true }).fill('52998224725');
	await page.getByLabel('E-mail da inscrição').fill('preview@example.test');
	await page.getByRole('button', { name: 'Entrar', exact: true }).click();
	await expect(page).toHaveURL(/\/$/);
});

test('patrocinadores após A seguir e comitê acessível pelo menu', async ({ page }) => {
	const sections = await page.locator('.sec h2').allTextContents();
	expect(sections.at(-1)).toBe('Patrocinadores');
	expect(sections.at(-2)).toMatch(/A seguir/);
	await expect(page.getByRole('img', { name: 'Google', exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Mais', exact: true }).click();
	await page.getByRole('link', { name: 'Organização Comitê e comunidade' }).click();
	await expect(page.getByRole('heading', { name: 'Organização', exact: true })).toBeVisible();
	await expect(page.getByText('Diego Sampaio', { exact: true })).toBeVisible();
	await expect(page.getByText('Wendel', { exact: true })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Mais', exact: true })).toHaveAttribute('aria-current', 'page');
});

for (const width of [320, 390, 1280]) {
	test(`dupla com fichas próprias em ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('/programacao');
		await page.getByRole('button', { name: /A Nova Era do Agtech/ }).first().click();
		const dialog = page.getByRole('dialog');
		await expect(dialog).toHaveCSS('opacity', '1');
		const people = dialog.locator('.person');
		await expect(people).toHaveCount(2);
		await expect(people).toContainText(['Giovanna Vargas', 'Luca Plaster']);
		await expect(people.locator('img')).toHaveCount(0);
		expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
		await page.screenshot({ path: `test-results/dupla-${width}.png` });
		await people.nth(0).click();
		const profile = page.getByRole('dialog', { name: 'Giovanna Vargas' });
		await expect(profile).toContainText('WiMilk');
	});
}

test('Sandro, Rubens e Álvaro mantêm os dados associados', async ({ page }) => {
	await page.goto('/palestrantes');
	await expect(page.locator('.person').nth(0)).toContainText('Alexandre Uehara');
	await expect(page.locator('.person').filter({ hasText: 'Mikaeri Ohana' })).toBeVisible();
	await page.getByRole('button', { name: /Sandro Moreira/ }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('mais de 10 anos');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: /Rubens de Almeida Zimbres/ }).click();
	await expect(dialog).toContainText('Senior AI Security Engineer');
	await expect(dialog).not.toContainText('mais de 10 anos');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: /Alvaro David/ }).click();
	await expect(dialog).toContainText('Apaixonado por comunidades');
	await expect(dialog).toContainText('Lições aprendidas do SRE para GenAI');
	await expect(dialog).not.toContainText('Biografia a confirmar');
});

test('galeria preserva provedor, câmera delegada, aviso de álbum público e saída', async ({ page }) => {
	// A disponibilidade do provedor e câmera física são verificadas separadamente.
	await page.route('https://whelydameira.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<p>Provedor externo</p>' }));
	await page.goto('/galeria');
	// Aviso de dados da parceira antes de carregar qualquer conteúdo dela
	await expect(page.locator('iframe')).toHaveCount(0);
	await expect(page.getByText('ficam guardadas com ela')).toBeVisible();
	await expect(page.getByText('aparecem no álbum público', { exact: false })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Tratamento de dados e privacidade' })).toHaveAttribute('href', 'https://whelydameira.com/devfestcerrado/privacidade');
	await page.getByRole('button', { name: 'Entendi, abrir a cabine' }).click();
	const booth = page.locator('iframe');
	await expect(booth).toHaveAttribute('src', 'https://whelydameira.com/devfestcerrado');
	await expect(booth).toHaveAttribute('allow', /camera https:\/\/whelydameira.com/);
	await page.getByRole('button', { name: 'Álbum', exact: true }).click();
	await expect(booth).toHaveAttribute('src', 'https://whelydameira.com/devfestcerrado/album');
	await expect(booth).toHaveAttribute('title', /Álbum público/);
	await expect(booth).toHaveAttribute('allow', '');
	await expect(page.locator('iframe')).toHaveCount(1);
	await page.getByText('Ajuda', { exact: true }).click();
	await expect(page.getByRole('link', { name: 'Abrir no navegador' })).toHaveAttribute('href', 'https://whelydameira.com/devfestcerrado/album');
	await page.getByRole('link', { name: 'Voltar ao app' }).click();
	await expect(page).toHaveURL(/\/mais$/);
	await expect(page.locator('iframe')).toHaveCount(0);
});
