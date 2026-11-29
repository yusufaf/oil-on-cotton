// Which URLs scripts/fetch-pages.ts may request: storefront pages only, never a platform API or a
// product JSON endpoint (AGENTS.md). Pages are extensionless or .html; the routes below are the
// Shopify and Magento machine and account routes, refused at the top of the path.
const MACHINE_ROUTES =
	/^(api.*|graphql.*|rest|ajax|apps|\.well-known|recommendations|search|catalogsearch|cart|checkout|account|customer|wishlist)$/i;
// Listing page numbers: Magento's ?p=, Shopify's ?page=.
const PAGE_PARAMS = new Set(['p', 'page']);

export function isShopPage(url: URL): boolean {
	if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') return url.search === '';
	// An encoded slash or backslash could hide a route inside one segment.
	if (/%2f|%5c/i.test(url.pathname)) return false;
	let segments: string[];
	try {
		segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
	} catch {
		return false;
	}
	if (segments.length > 0 && MACHINE_ROUTES.test(segments[0])) return false;
	const last = segments.at(-1) ?? '';
	if (last.includes('.') && !/^[^.]+\.html$/i.test(last)) return false;
	// A page number is the only parameter a page fetch needs; others select JSON views or sections.
	return [...url.searchParams].every(([key, value]) => PAGE_PARAMS.has(key) && /^\d+$/.test(value));
}
