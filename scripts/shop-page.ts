// Which URLs scripts/fetch-pages.ts may request: storefront pages only, never a platform API or a
// product JSON endpoint (AGENTS.md). When in doubt it refuses: a refused page costs one fixture,
// a fetched endpoint breaks the rule.
// Machine routes, refused in any path segment (a locale or store-code prefix can come first).
const MACHINE_ROUTES =
	/^(api.*|graphql.*|rest|soap|swagger|ajax|apps|\.well-known|recommendations|catalogsearch)$/i;
// Words that are also ordinary slugs (/collections/search), refused only at the top of the path.
const TOP_ROUTES = /^(search|cart|checkout|account|customer|wishlist|sales)$/i;
const DATA_EXTENSION = /\.(json|js|xml|txt|csv)(\.|$)/i;
// Listing page numbers: Magento's ?p=, Shopify's ?page=.
const PAGE_PARAMS = new Set(['p', 'page']);

export function isShopPage(url: URL): boolean {
	if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') return url.search === '';
	// An encoded slash, backslash or percent sign could hide a route or extension from these checks.
	if (/%2f|%5c|%25/i.test(url.pathname)) return false;
	let segments: string[];
	try {
		segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
	} catch {
		return false;
	}
	if (segments.some((segment) => MACHINE_ROUTES.test(segment))) return false;
	if (segments.length > 0 && TOP_ROUTES.test(segments[0])) return false;
	const last = segments.at(-1) ?? '';
	if (DATA_EXTENSION.test(last) || (last.includes('.') && !/\.html$/i.test(last))) return false;
	// A page number and Shopify's country are the only parameters a page fetch needs; others select
	// JSON views or sections.
	return [...url.searchParams].every(
		([key, value]) => (PAGE_PARAMS.has(key) && /^\d+$/.test(value)) || (key === 'country' && /^[A-Z]{2}$/.test(value)),
	);
}
