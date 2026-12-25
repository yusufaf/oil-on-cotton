// Parsers for public Magento 2 storefront HTML (The Met Store). They read facts only; descriptions and
// images may be present in the parsed JSON but are never copied out of these functions.
// Stock comes from the main add-to-cart button: the store's GA stock field (dimension10) and its
// microdata availability disagree with what shoppers see, so neither is read.

import { attribute, decodeEntities, scripts, tryDecode, tryUrl } from './html.ts';
import { ParseError, type Listing, type ProductPage, type Reader, type Variant } from './reader.ts';

export { ParseError };

type Json = Record<string, unknown>;

const PROVIDER = 'Magento_Catalog/js/product/view/provider';

function tags(html: string, name: string): { tag: string; index: number }[] {
	const pattern = new RegExp(`<${name}\\b(?:[^>"']|"[^"]*"|'[^']*')*>`, 'gi');
	return [...html.matchAll(pattern)].map((match) => ({ tag: match[0], index: match.index }));
}

function classes(tag: string): string[] {
	return (attribute(tag, 'class') ?? '').split(/\s+/).filter(Boolean);
}

function isObject(value: unknown): value is Json {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The slice from an opening tag to its next closing tag (Magento does not nest these).
function block(html: string, start: number, close: string): string {
	const end = html.indexOf(close, start);
	return html.slice(start, end === -1 ? undefined : end);
}

function cents(amount: unknown): number {
	return Math.round(Number(amount) * 100);
}

export function parseCategoryPage(html: string, pageUrl: string): Listing {
	const list = tags(html, 'ol').find(({ tag }) => classes(tag).includes('product-items'));
	if (!list) return { handles: [], next: undefined };
	const origin = new URL(pageUrl).origin;
	const handles = new Set<string>();
	for (const { tag } of tags(block(html, list.index, '</ol>'), 'a')) {
		const kind = classes(tag);
		if (!kind.includes('product-item-link') && !kind.includes('product-item-photo')) continue;
		const href = attribute(tag, 'href');
		const url = href ? tryUrl(href, pageUrl) : undefined;
		if (!url || url.origin !== origin) continue;
		const segments = url.pathname.split('/').filter(Boolean);
		// /catalog/product/view/id/<id>/.../category/<id>/ is a product with no url key.
		if (segments.length === 0 || segments[0] === 'catalog') continue;
		const handle = tryDecode(segments[segments.length - 1]);
		if (handle) handles.add(handle);
	}
	return { handles: [...handles], next: nextPage(html, pageUrl) };
}

// The pager's next link, reduced to its p parameter: any other parameter (sort order, page size)
// is disallowed by the store's robots.txt.
function nextPage(html: string, pageUrl: string): string | undefined {
	const item = tags(html, 'li').find(({ tag }) => classes(tag).includes('pages-item-next'));
	let link = item ? tags(block(html, item.index, '</li>'), 'a')[0]?.tag : undefined;
	link ??= tags(html, 'a').find(({ tag }) => {
		const kind = classes(tag);
		return kind.includes('next') && (kind.includes('link') || kind.includes('action'));
	})?.tag;
	const href = link && attribute(link, 'href');
	const url = href ? tryUrl(href, pageUrl) : undefined;
	const current = new URL(pageUrl);
	const page = url?.origin === current.origin ? url.searchParams.get('p') : null;
	if (!page || !/^\d+$/.test(page) || Number(page) <= (Number(current.searchParams.get('p')) || 1)) return undefined;
	return `${current.origin}${current.pathname}?p=${page}`;
}

function find(values: unknown[], test: (value: Json) => boolean): Json | undefined {
	const visit = (value: unknown, depth: number): Json | undefined => {
		if (depth > 6 || typeof value !== 'object' || value === null) return undefined;
		if (isObject(value) && test(value)) return value;
		for (const child of Object.values(value)) {
			const found = visit(child, depth + 1);
			if (found) return found;
		}
		return undefined;
	};
	for (const value of values) {
		const found = visit(value, 0);
		if (found) return found;
	}
	return undefined;
}

// The main add-to-cart form's product input; related-product and listing tiles carry their own.
function productId(html: string): number {
	const at = html.indexOf('id="product_addtocart_form"');
	if (at !== -1) {
		const start = html.lastIndexOf('<form', at);
		for (const { tag } of tags(block(html, start === -1 ? at : start, '</form>'), 'input')) {
			const value = attribute(tag, 'name') === 'product' ? attribute(tag, 'value') : undefined;
			if (value && /^\d+$/.test(value)) return Number(value);
		}
	}
	throw new ParseError('no Magento product id');
}

function meta(html: string, property: string): string | undefined {
	const tag = tags(html, 'meta').find(({ tag }) => attribute(tag, 'property') === property)?.tag;
	return tag && attribute(tag, 'content');
}

// The page title first: the store writes og:title without escaping, so a name holding a double
// quote (Renaissance "M" Unisex Tee) is cut short there.
function productName(html: string, provider: Json | undefined): string {
	const heading = tags(html, 'h1').find(({ tag }) => classes(tag).includes('page-title'));
	const span = heading && block(html, heading.index, '</h1>').match(/<span\b[^>]*class="base"[^>]*>([^<]*)<\/span>/i)?.[1];
	const names = [span && decodeEntities(span), typeof provider?.name === 'string' ? provider.name : undefined, meta(html, 'og:title')];
	const name = names.map((n) => n?.trim()).find(Boolean);
	if (!name) throw new ParseError('no product name');
	return name;
}

function pageAvailable(html: string, provider: Json | undefined): boolean {
	const button = tags(html, 'button').find(({ tag }) => attribute(tag, 'id') === 'product-addtocart-button')?.tag;
	if (button) {
		const label = (attribute(button, 'data-label-default') ?? attribute(button, 'title') ?? '').trim();
		return !classes(button).includes('oos') && !/^out of stock$/i.test(label);
	}
	const salable = provider?.is_salable;
	if (salable === '1' || salable === 1 || salable === true) return true;
	if (salable === '' || salable === '0' || salable === 0 || salable === false) return false;
	throw new ParseError('no stock marker');
}

function options(attribute: Json): Json[] {
	return Array.isArray(attribute.options) ? attribute.options.filter(isObject) : [];
}

function products(option: Json): string[] {
	return Array.isArray(option.products) ? option.products.map(String) : [];
}

function amount(price: unknown): unknown {
	return isObject(price) ? price.amount : undefined;
}

// Children come only from the options' product lists: ids found only in stock_status or
// instockproducts belong to no size a shopper can pick.
function configurableVariants(config: Json, inStock: boolean): Variant[] {
	const attributes = Object.values(isObject(config.attributes) ? config.attributes : {})
		.filter(isObject)
		.map((attribute, order) => ({ attribute, order, position: Number(attribute.position) || 0 }))
		.sort((a, b) => a.position - b.position || a.order - b.order)
		.map(({ attribute }) => attribute);
	const children = [...new Set(attributes.flatMap((attribute) => options(attribute).flatMap(products)))];
	if (children.length === 0) return [];
	const stock = config.stock_status;
	const prices = isObject(config.optionPrices) ? config.optionPrices : {};
	return children.map((child) => {
		if (!isObject(stock) || typeof stock[child] !== 'boolean') throw new ParseError('no stock marker');
		const childPrices = isObject(prices[child]) ? prices[child] : {};
		const price = cents(amount(childPrices.finalPrice));
		if (!(price > 0)) throw new ParseError('no price');
		const old = cents(amount(childPrices.oldPrice));
		return {
			id: Number(child),
			options: attributes.flatMap((attribute) => {
				const label = options(attribute).find((option) => products(option).includes(child))?.label;
				return typeof label === 'string' ? [label] : [];
			}),
			price,
			compareAt: old > price ? old : undefined,
			available: inStock && stock[child] === true,
		};
	});
}

// Never the member price (itemprop lowPrice, the second regular-price span, memberDiscountPct).
function simpleVariant(html: string, id: number, provider: Json | undefined, available: boolean): Variant {
	const info = isObject(provider?.price_info) ? provider.price_info : {};
	let price = cents(info.final_price);
	if (!(price > 0)) price = cents(meta(html, 'product:price:amount'));
	if (!(price > 0)) throw new ParseError('no price');
	const regular = cents(info.regular_price);
	return { id, options: [], price, compareAt: regular > price ? regular : undefined, available };
}

function currencyOf(html: string): string | undefined {
	const meta = tags(html, 'meta').find(({ tag }) => attribute(tag, 'itemprop') === 'priceCurrency')?.tag;
	return meta && attribute(meta, 'content');
}

export function parseProductPage(html: string, _handle: string): ProductPage {
	const body = tags(html, 'body')[0]?.tag;
	// A retired product can redirect to its category or the home page; neither is a product.
	if (!body || !classes(body).includes('catalog-product-view')) throw new ParseError('not a product page');
	const id = productId(html);
	const inits = scripts(html, 'text/x-magento-init');
	const providerData = (value: Json) => {
		const holder = value[PROVIDER];
		const data = isObject(holder) && isObject(holder.data) ? holder.data : undefined;
		const items = data && isObject(data.items) ? data.items : undefined;
		return items && isObject(items[String(id)]) ? (items[String(id)] as Json) : undefined;
	};
	const holder = find(inits, (value) => providerData(value) !== undefined);
	const provider = holder && providerData(holder);
	const config = find(inits, (value) => isObject(value.attributes) && isObject(value.optionPrices) && String(value.productId) === String(id));
	const name = productName(html, provider);
	const available = pageAvailable(html, provider);
	const variants = config ? configurableVariants(config, available) : [];
	return { id, name, variants: variants.length > 0 ? variants : [simpleVariant(html, id, provider, available)], currency: currencyOf(html) };
}

export const magento: Reader = {
	listingUrl: (origin, collection) => `${origin}/${collection}`,
	parseListing: parseCategoryPage,
	productUrl: (origin, handle) => `${origin}/${encodeURIComponent(handle)}`,
	// Handles are a product's url key, the last path segment, so a category-prefixed link names the same piece.
	handleOf: (url) => tryDecode(url.pathname.split('/').filter(Boolean).at(-1) ?? '') ?? '',
	parseProduct: parseProductPage,
};
