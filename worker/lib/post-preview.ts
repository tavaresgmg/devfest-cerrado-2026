function instagramUrl(raw: string, base?: URL) {
	try {
		const url = new URL(raw, base);
		return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
			['instagram.com','www.instagram.com'].includes(url.hostname) ? url : null;
	} catch {
		return null;
	}
}

function embedUrl(url: URL) {
	const match = /^\/(?:[\w.]+\/)?(p|reel)\/([\w-]+)\/?$/.exec(url.pathname);
	return match ? `https://www.instagram.com/${match[1]}/${match[2]}/embed/captioned/` : null;
}

export async function postPreview(raw: string) {
	let url = instagramUrl(raw);
	const fallback = { message: 'Abra a publicação original para conferir o conteúdo.', embed: url && embedUrl(url) };
	if (!url || !/^\/(p|reel|share|stories)\//.test(url.pathname)) return fallback;
	try {
		const signal = AbortSignal.timeout(6500);
		for (let redirects = 0; redirects <= 3; redirects++) {
			const response = await fetch(url, {redirect:'manual',signal,headers:{Accept:'text/html'}});
			if (response.status >= 300 && response.status < 400) {
				const location = response.headers.get('location');
				if (!location) return fallback;
				const next = instagramUrl(location,url);
				if (!next) return fallback;
				url = next;
				continue;
			}
			if (!response.ok) return fallback;
			const tags = new Map<string,string>();
			const body = new HTMLRewriter().on('meta[property]', {element(el) {
				const key = el.getAttribute('property'), value = el.getAttribute('content');
				if (key && value && ['og:title','og:description','og:url'].includes(key)) tags.set(key,value);
			}}).transform(response);
			await body.body?.pipeTo(new WritableStream({write(){}}));
			const canonical = instagramUrl(tags.get('og:url') ?? url.href);
			const embed = canonical && embedUrl(canonical);
			if (embed) return {embed,title:tags.get('og:title'),description:tags.get('og:description')};
			if (canonical && /^\/stories\/[\w.]+\/\d+\/?$/.test(canonical.pathname))
				return {title:tags.get('og:title'),message:'O Instagram identificou este Story. Abra o original para assistir.'};
			return {message:'O Instagram abriu um perfil ou uma página de acesso. Confira o link original.'};
		}
	} catch { return fallback; }
	return fallback;
}
