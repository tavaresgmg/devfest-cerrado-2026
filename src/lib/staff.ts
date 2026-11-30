export async function staffFetch(path: string, options?: RequestInit) {
	const response = await fetch('/api/staff/' + path, { ...options, cache: 'no-store' });
	if (response.status === 401) {
		const next = encodeURIComponent(location.pathname + location.search);
		location.replace('/equipe/entrar?next=' + next);
	}
	return response;
}
