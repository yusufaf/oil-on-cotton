// Which URLs scripts/fetch-pages.ts may request: storefront pages only, never a platform API or a
// product JSON endpoint (AGENTS.md). An allowlist, so a new machine endpoint is refused by default.
const MACHINE_SEGMENTS = /^(api|graphql|\.well-known|recommendations|search|cart|checkout|account|customer)$/i;

export function isShopPage(url: URL): boolean {
	if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') return url.search === '';
	let segments: string[];
	try {
		segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
	} catch {
		return false;
	}
	if (segments.some((segment) => MACHINE_SEGMENTS.test(segment))) return false;
	const last = segments.at(-1) ?? '';
	if (last.includes('.') && !last.endsWith('.html')) return false;
	// A listing's page number is the only parameter a page fetch needs; others select JSON views or sections.
	return [...url.searchParams.keys()].every((key) => key === 'p');
}
