// Parsers for public Shopify storefront HTML. They read facts only; descriptions and
// images may be present in the parsed JSON but are never copied out of these functions.

import { attribute, decodeEntities, scripts, tryDecode, tryUrl } from './html.ts';
import { ParseError, type Listing, type ProductPage, type Reader, type Variant } from './reader.ts';

export { ParseError };

export function parseCollectionPage(html: string, pageUrl: string): Listing {
	const handles = new Set<string>();
	for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
		const href = attribute(tag, 'href');
		const raw = href && tryUrl(href, pageUrl)?.pathname.match(/^(?:\/[a-z]{2}(?:-[a-z]{2,3})?)?(?:\/collections\/[^/]+)?\/products\/([^/?#]+)\/?$/i)?.[1];
		const handle = raw && tryDecode(raw);
		if (handle) handles.add(handle);
	}
	const nextTag = [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => tag).find((tag) => attribute(tag, 'rel') === 'next');
	const nextHref = nextTag && attribute(nextTag, 'href');
	return { handles: [...handles], next: nextHref ? tryUrl(nextHref, pageUrl)?.href : undefined };
}

interface MetaProduct {
	id: number;
	type?: string;
	variants: { id: number; price: number; public_title: string | null }[];
}

// Shopify injects `var meta = {...}` (ShopifyAnalytics) on every product page, whatever the theme.
function analyticsMeta(html: string): MetaProduct {
	const json = html.match(/var meta = (\{.*?\});\s*(?:\n|for \(|window\.)/s)?.[1];
	if (!json) throw new ParseError('no ShopifyAnalytics meta');
	const product = (JSON.parse(json) as { product?: MetaProduct }).product;
	if (!product?.id || !Array.isArray(product.variants)) throw new ParseError('meta has no product');
	return product;
}

interface ThemeVariant {
	id: number;
	options?: string[];
	option1?: string | null;
	option2?: string | null;
	option3?: string | null;
	price?: number;
	compare_at_price?: number | null;
	available?: boolean;
}

interface ThemeProduct {
	handle?: string;
	tags?: unknown;
	variants?: unknown;
}

function isThemeVariantList(value: unknown): value is ThemeVariant[] {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		value.every((v) => typeof v === 'object' && v !== null && typeof v.id === 'number' && typeof v.available === 'boolean')
	);
}

// Themes embed the Liquid `product | json` shape in different places. Search the page's JSON
// scripts for a variant list whose ids match the meta variants, and pick up tags beside it.
function themeVariants(html: string, ids: Set<number>, handle: string) {
	let best: { variants: ThemeVariant[]; tags?: string[]; overlap: number } | undefined;
	const visit = (value: unknown, parent: ThemeProduct | undefined, depth: number) => {
		if (depth > 4 || typeof value !== 'object' || value === null) return;
		if (isThemeVariantList(value)) {
			const overlap = value.filter((v) => ids.has(v.id)).length;
			if (overlap > 0 && (!best || overlap > best.overlap)) {
				const tags =
					parent?.handle === handle && Array.isArray(parent.tags) ? parent.tags.filter((t) => typeof t === 'string') : undefined;
				best = { variants: value, tags, overlap };
			}
			return;
		}
		for (const child of Object.values(value)) visit(child, value as ThemeProduct, depth + 1);
	};
	for (const json of scripts(html, 'application/json')) visit(json, undefined, 0);
	return best;
}

interface LdOffer {
	url?: string;
	availability?: string;
}

function ldProduct(html: string): { name?: string; offers: LdOffer[] } | undefined {
	for (const json of scripts(html, 'application/ld+json')) {
		const nodes = Array.isArray(json) ? json : [json];
		for (const node of nodes as Record<string, unknown>[]) {
			if (node?.['@type'] !== 'Product' && node?.['@type'] !== 'ProductGroup') continue;
			const offers = node.offers;
			return {
				name: typeof node.name === 'string' ? node.name : undefined,
				offers: (Array.isArray(offers) ? offers : offers ? [offers] : []) as LdOffer[],
			};
		}
	}
	return undefined;
}

function ldAvailability(offers: LdOffer[]): Map<number, boolean> {
	const byVariant = new Map<number, boolean>();
	for (const offer of offers) {
		const id = offer.url?.match(/[?&]variant=(\d+)/)?.[1];
		if (id && offer.availability) byVariant.set(Number(id), /InStock|LimitedAvailability|OnlineOnly/i.test(offer.availability));
	}
	return byVariant;
}

// Flex 7 puts only the selected variant in its JSON, and marks the others in the size menu:
// <option value="L">L - Sold Out</option>. With two menus, what one marks sold out depends on the
// choice in the other, so only a lone menu is read. Other products' pickers are ignored, and a label
// worded any other way leaves its stock unknown.
function menuAvailability(html: string, ids: Set<number>): Map<string, boolean> {
	const byTitle = new Map<string, boolean>();
	const picker =
		[...html.matchAll(/<kit-variant-picker\b[^>]*>[\s\S]*?<\/kit-variant-picker>/gi)]
			.map(([element]) => element)
			.find((element) => ids.has(Number(attribute(element.slice(0, element.indexOf('>') + 1), 'data-variant-id')))) ?? '';
	const menus = [...picker.matchAll(/<select\b[\s\S]*?<\/select>/gi)];
	if (menus.length !== 1) return byTitle;
	for (const [, attrs, text] of menus[0][0].matchAll(/<option\b([^>]*)>([^<]*)/gi)) {
		const value = attribute(`<option${attrs}>`, 'value');
		if (!value) continue;
		const label = decodeEntities(text).replace(/\s+/g, ' ').trim();
		if (/\sdisabled\b/i.test(attrs) || /\b(sold out|unavailable)\b/i.test(label)) byTitle.set(value, false);
		else if (label === value.replace(/\s+/g, ' ').trim()) byTitle.set(value, true);
	}
	return byTitle;
}

// Shopify writes these on every storefront page, for the market the visitor was placed in.
function market(html: string): Pick<ProductPage, 'currency' | 'country'> {
	return {
		currency: html.match(/\bShopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/)?.[1],
		country: html.match(/\bShopify\.country\s*=\s*"([A-Z]{2})"/)?.[1],
	};
}

export function parseProductPage(html: string, handle: string): ProductPage {
	const meta = analyticsMeta(html);
	const ids = new Set(meta.variants.map((v) => v.id));
	const theme = themeVariants(html, ids, handle);
	const themeById = new Map(theme?.variants.map((v) => [v.id, v]));
	const ld = ldProduct(html);
	const ldAvailable = ldAvailability(ld?.offers ?? []);
	const menuAvailable = menuAvailability(html, ids);

	const ogTitle = [...html.matchAll(/<meta\b[^>]*>/gi)]
		.map(([tag]) => tag)
		.find((tag) => attribute(tag, 'property') === 'og:title');
	const name = (ogTitle && attribute(ogTitle, 'content')) || ld?.name;
	if (!name) throw new ParseError('no product name');

	const variants = meta.variants.map((mv): Variant => {
		const tv = themeById.get(mv.id);
		const options =
			tv?.options ??
			[tv?.option1, tv?.option2, tv?.option3].filter((o): o is string => typeof o === 'string');
		const compareAt = tv?.compare_at_price ?? undefined;
		return {
			id: mv.id,
			options: options.length > 0 ? options : (mv.public_title ?? '').split(' / ').filter(Boolean),
			price: mv.price,
			compareAt: compareAt && compareAt > mv.price ? compareAt : undefined,
			available: tv?.available ?? ldAvailable.get(mv.id) ?? menuAvailable.get(mv.public_title ?? ''),
		};
	});

	return {
		id: meta.id,
		name: name.trim(),
		productType: meta.type || undefined,
		tags: theme?.tags,
		variants,
		...market(html),
	};
}

export const shopify: Reader = {
	listingUrl: (origin, collection) => `${origin}/collections/${collection}`,
	parseListing: parseCollectionPage,
	productUrl: (origin, handle) => `${origin}/products/${encodeURIComponent(handle)}`,
	// A shop can answer under a locale path: /en-gb/products/<handle>, or /en-int for the rest of the world.
	handleOf: (url) => decodeURIComponent(url.pathname.replace(/^(?:\/[a-z]{2}(?:-[a-z]{2,3})?)?\/products\//i, '')),
	parseProduct: parseProductPage,
};
