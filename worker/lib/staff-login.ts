import { staffArea, staffAreaUrl } from '../../src/lib/staff-areas';

export function staffDestination(path: unknown) {
	if (typeof path !== 'string' || !path.startsWith('/equipe')) return '/equipe';
	const [pathname, query] = path.split('?');
	if (pathname === '/equipe/qrs' || pathname === '/equipe/qrs/') {
		return new URLSearchParams(query).get('grupo') === 'sorteio' ? '/equipe/qrs?grupo=sorteio' : '/equipe/qrs';
	}
	return pathname === '/equipe' || pathname === '/equipe/' ? staffAreaUrl(staffArea(new URLSearchParams(query).get('area'))) : '/equipe';
}

export function staffLoginPage(next: ReturnType<typeof staffDestination>, status: 200 | 401 | 429 = 200) {
	const error = status === 429 ? 'Muitas tentativas. Aguarde um minuto e tente novamente.' : status === 401 ? 'Senha da equipe incorreta.' : '';
	return new Response(`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Acesso da equipe | DevFest Cerrado</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef3fa;color:#171c25;font:16px system-ui,sans-serif;padding:20px}
main{width:min(100%,400px);background:#fff;border:2px solid #171c25;border-radius:20px;padding:24px}h1{font-size:26px;line-height:1.1;margin:0 0 18px}p,label{margin:0 0 8px}label{display:block;font-weight:650}
input,button{font:inherit;width:100%;min-height:46px;border:2px solid #171c25;border-radius:10px;padding:8px 12px}
button{margin-top:12px;background:#ffbf24;color:#171c25;font-weight:700;cursor:pointer}input:focus-visible,button:focus-visible{outline:3px solid #2265d3;outline-offset:3px}[role=alert]{color:#a32123;margin-top:12px}
</style></head>
<body><main><p>DevFest Cerrado 2026</p><h1>Acesso da equipe</h1>
<form method="post" action="/api/staff/login">
<input type="hidden" name="next" value="${next}">
<label for="password">Senha da equipe</label>
<input id="password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
<button type="submit">Entrar</button>
${error ? `<p role="alert">${error}</p>` : ''}
</form></main></body></html>`, {
		status,
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Cache-Control': 'no-store',
			'X-Robots-Tag': 'noindex, nofollow',
			'X-Content-Type-Options': 'nosniff',
			'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
		}
	});
}
