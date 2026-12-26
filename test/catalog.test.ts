import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalogItemSchema, hostsSchema, type CatalogItem, type HostState } from '../src/lib/catalog';
import type { Work } from '../src/lib/curation';
import type { Museum } from '../src/lib/museums';
import { crawlMuseum, goneReport, hostsFile, leftSince, type Gone } from '../ingest/catalog';
import { fakeCrawler } from './helpers';

const museum = {
	id: 'whitney',
	storeUrl: 'https://shop.example',
	platform: 'shopify',
	currency: 'USD',
	apparelCollections: ['apparel'],
} as Museum;

const NOW = '2026-10-25T12:00:00.000Z';
const NEXT_WEEK = '2026-11-01T12:00:00.000Z';
const FIVE_WEEKS_ON = '2026-11-29T12:00:00.000Z';
const productHtml = readFileSync('test/fixtures/product-ld-offers.html', 'utf8');

// The fixture page, as a different product.
const product = (id: number, name = `Tee ${id} T-shirt`) =>
	productHtml.replaceAll('8938971988258', String(id)).replace('content="Whitney NY T-shirt"', `content="${name}"`);

const item = (handle: string, id: number): CatalogItem => ({
	id: `whitney:${id}`,
	museum: 'whitney',
	handle,
	url: `https://shop.example/products/${handle}`,
	name: `${handle} T-shirt`,
	garment: 'tee',
	price: { min: 3500, max: 3500 },
	sizes: [{ label: 'M', available: true }],
	available: true,
	firstSeen: '2026-10-01T00:00:00.000Z',
	checkedAt: '2026-10-18T12:00:00.000Z',
});

const hostWith = (skipped: Record<string, string>): HostState => ({
	lastAttempt: NOW,
	status: 'ok',
	requests: 0,
	items: 0,
	skipped,
});

function site(handles: string[], extra: Record<string, string | number | ((r: Request) => Response)> = {}) {
	return {
		'/robots.txt': 'User-agent: *\nDisallow: /cart',
		'/collections/apparel': handles.map((h) => `<a href="/products/${h}">${h}</a>`).join(''),
		...extra,
	};
}

const productPaths = (requests: { url: string }[]) =>
	requests.map((r) => new URL(r.url).pathname).filter((p) => p.startsWith('/products/'));

const LAST_WEEK = '2026-10-18T12:00:00.000Z';
// What the delisted pages answered: ShopifyAnalytics meta with no product in it.
const noProduct = (html: string) =>
	html.replace(/var meta = \{"product":\{.*?\}\};/s, 'var meta = {"page":{"pageType":"product"}};');
const crawledAt = (at: string): HostState => ({ ...hostWith({}), lastAttempt: at, lastSuccess: at });
// checkedAt is LAST_WEEK. Five rows, so dropping one leaves 4/5, which is not a count drop.
const five = () => [1, 2, 3, 4, 5].map((n) => item(`tee-${n}`, n));
const healthy = Object.fromEntries([1, 2, 3, 4].map((n) => [`/products/tee-${n}`, product(n)]));
const shop = (tee5: string | number | ((r: Request) => Response)) =>
	site(['tee-1', 'tee-2', 'tee-3', 'tee-4', 'tee-5'], { ...healthy, '/products/tee-5': tee5 });
const redirect = (to: string) => () => new Response(null, { status: 301, headers: { location: `/products/${to}` } });

describe('crawlMuseum', () => {
	it('fails a shop whose pages stop saying which sizes are in stock, keeping last week', async () => {
		// Only the first size's offer is left, as when a theme starts to render just the selected one.
		const oneOffer = (html: string) => html.replace(/(\?variant=47706869367074"\}),[\s\S]*?\],/, '$1],');
		const pages = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`/products/tee-${n}`, oneOffer(product(n))]));
		const { crawler } = await fakeCrawler(site(Object.keys(pages).map((p) => p.split('/')[2]), pages));
		const previous = five();
		const { items, host, gone } = await crawlMuseum(crawler, museum, previous, crawledAt(LAST_WEEK), { now: NOW });
		expect(host).toMatchObject({ status: 'error', error: 'stock is unreadable on 5 of 5 pieces with sizes', lastSuccess: LAST_WEEK });
		expect(items).toEqual(previous);
		expect(gone).toEqual([]);
	});

	it('fails a shop whose platform has no reader, keeping last week', async () => {
		const { crawler } = await fakeCrawler(site([]));
		const previous = five();
		const other = { ...museum, platform: 'other' } as unknown as Museum;
		const { items, host } = await crawlMuseum(crawler, other, previous, undefined, { now: NOW });
		expect(host.status).toBe('error');
		expect(host.error).toContain('no page reader');
		expect(items).toEqual(previous);
		expect(crawler.requests).toEqual([]);
	});

	it('reads new products, keeps facts only, and remembers non-clothing', async () => {
		const { crawler } = await fakeCrawler(
			site(['whitney-ny-t-shirt', 'mug'], {
				'/products/whitney-ny-t-shirt': productHtml,
				'/products/mug': product(2, 'Whitney Mug'),
			}),
		);
		const result = await crawlMuseum(crawler, museum, [], undefined, { now: NOW });
		expect(result.host).toMatchObject({ status: 'ok', items: 1, skipped: { mug: NOW } });
		expect(result.items).toEqual([
			{
				id: 'whitney:8938971988258',
				museum: 'whitney',
				handle: 'whitney-ny-t-shirt',
				url: 'https://shop.example/products/whitney-ny-t-shirt',
				name: 'Whitney NY T-shirt',
				garment: 'tee',
				price: { min: 3500, max: 3500 },
				sizes: [
					{ label: 'S', available: true },
					{ label: 'M', available: false },
					{ label: '2XL', available: true },
				],
				available: true,
				productType: 'Apparel',
				firstSeen: NOW,
				checkedAt: NOW,
			},
		]);
	});

	it('rereads catalog pieces every run, keeping firstSeen, but not recently skipped pages', async () => {
		const { crawler } = await fakeCrawler(
			site(['whitney-ny-t-shirt', 'mug'], { '/products/whitney-ny-t-shirt': productHtml }),
		);
		const previous = [{ ...item('whitney-ny-t-shirt', 8938971988258), firstSeen: NOW }];
		const { items, host } = await crawlMuseum(crawler, museum, previous, hostWith({ mug: NOW }), { now: NEXT_WEEK });
		expect(productPaths(crawler.requests)).toEqual(['/products/whitney-ny-t-shirt']);
		expect(items[0]).toMatchObject({ firstSeen: NOW, checkedAt: NEXT_WEEK });
		expect(items[0].sizes).toHaveLength(3);
		expect(host.skipped).toEqual({ mug: NOW });
	});

	it('rechecks a skipped page after four weeks, or at once on refresh', async () => {
		const routes = site(['mug'], { '/products/mug': product(2, 'Whitney Mug') });
		const later = await fakeCrawler(routes);
		const result = await crawlMuseum(later.crawler, museum, [], hostWith({ mug: NOW }), { now: FIVE_WEEKS_ON });
		expect(productPaths(later.crawler.requests)).toEqual(['/products/mug']);
		expect(result.host.skipped).toEqual({ mug: FIVE_WEEKS_ON });

		const refreshed = await fakeCrawler(routes);
		await crawlMuseum(refreshed.crawler, museum, [], hostWith({ mug: NOW }), { now: NEXT_WEEK, refresh: true });
		expect(productPaths(refreshed.crawler.requests)).toEqual(['/products/mug']);
	});

	it('keeps a skipped page on the monthly cycle when its recheck fails', async () => {
		const { crawler } = await fakeCrawler(site(['mug'], { '/products/mug': 500 }));
		const result = await crawlMuseum(crawler, museum, [], hostWith({ mug: NOW }), { now: FIVE_WEEKS_ON });
		expect(result.host.skipped).toEqual({ mug: NOW });
	});

	it('keeps the skip list for pages a limited run did not reach', async () => {
		const { crawler } = await fakeCrawler(site(['a-mug', 'b-mug'], { '/products/a-mug': 404 }));
		const result = await crawlMuseum(crawler, museum, [], hostWith({ 'a-mug': NOW, 'b-mug': NOW }), {
			now: NOW,
			refresh: true,
			limit: 1,
		});
		expect(result.host.skipped).toEqual({ 'b-mug': NOW });
	});

	it('drops a piece only once its own product page is gone', async () => {
		const previous = [1, 2, 3, 4, 5].map((n) => item(`tee-${n}`, n));
		const pages = Object.fromEntries([1, 2, 3, 4].map((n) => [`/products/tee-${n}`, product(n)]));
		const { crawler } = await fakeCrawler(site(['tee-1', 'tee-2', 'tee-3', 'tee-4'], { ...pages, '/products/tee-5': 404 }));
		const { items, host, gone } = await crawlMuseum(crawler, museum, previous, undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'tee-3', 'tee-4']);
		expect(gone).toEqual([{ id: 'whitney:5', handle: 'tee-5', reason: 'answered 404' }]);
	});

	it('confines a bad product page, or one robots.txt disallows, to that piece', async () => {
		const previous = [item('tee-1', 1), item('tee-2', 2)];
		const { crawler } = await fakeCrawler({
			...site(['tee-1', 'tee-2', 'whitney-ny-t-shirt'], {
				'/products/tee-1': '<html>garbage</html>',
				'/products/whitney-ny-t-shirt': productHtml,
			}),
			'/robots.txt': 'User-agent: *\nDisallow: /products/tee-2',
		});
		const { items, host } = await crawlMuseum(crawler, museum, previous, undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'whitney-ny-t-shirt']);
		expect(items[0]).toBe(previous[0]);
	});

	it('follows a renamed handle to its new page without duplicating the piece', async () => {
		const previous = [item('old-tee', 8938971988258)];
		const { crawler } = await fakeCrawler(
			site(['whitney-ny-t-shirt'], {
				'/products/whitney-ny-t-shirt': productHtml,
				'/products/old-tee': () => new Response(null, { status: 301, headers: { location: '/products/whitney-ny-t-shirt' } }),
			}),
		);
		const { items, gone } = await crawlMuseum(crawler, museum, previous, undefined, { now: NOW });
		expect(items.map((i) => [i.id, i.handle])).toEqual([['whitney:8938971988258', 'whitney-ny-t-shirt']]);
		expect(gone).toEqual([]);
	});

	it('keeps last week when the crawl finds far fewer pieces', async () => {
		const previous = [1, 2, 3, 4, 5].map((n) => item(`tee-${n}`, n));
		const { crawler } = await fakeCrawler(site(['tee-1'], { '/products/tee-1': product(1) }));
		const { items, host, gone } = await crawlMuseum(crawler, museum, previous, undefined, { now: NOW });
		expect(host).toMatchObject({ status: 'count-drop', error: 'found 1, had 5' });
		expect(items).toBe(previous);
		expect(gone).toEqual([]);
	});

	it('keeps last week when the shop throttles', async () => {
		const previous = [item('tee-1', 1)];
		const { crawler } = await fakeCrawler(
			site([], { '/collections/apparel': () => new Response(null, { status: 429, headers: { 'retry-after': '600' } }) }),
		);
		const { items, host, gone } = await crawlMuseum(crawler, museum, previous, undefined, { now: NOW });
		expect(host.status).toBe('error');
		expect(items).toBe(previous);
		expect(gone).toEqual([]);
	});
});

describe('a page that keeps failing', () => {
	it('keeps a piece the first time its page has no product', async () => {
		expect(noProduct(productHtml)).not.toBe(productHtml);
		const previous = five();
		const { crawler } = await fakeCrawler(shop(noProduct(product(5))));
		const { items, host, gone } = await crawlMuseum(crawler, museum, previous, crawledAt(LAST_WEEK), { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'tee-3', 'tee-4', 'tee-5']);
		expect(items[4]).toBe(previous[4]);
		expect(gone).toEqual([]);
	});

	it.each([
		['has no product', noProduct(product(5)), 'meta has no product'],
		['answers 500', 500, 'answered 500'],
	])('drops a piece whose page %s on two crawls in a row', async (_, page, reason) => {
		const first = await fakeCrawler(shop(page));
		const r1 = await crawlMuseum(first.crawler, museum, five(), crawledAt(LAST_WEEK), { now: NOW });
		expect(r1.items).toHaveLength(5);
		const second = await fakeCrawler(shop(page));
		const r2 = await crawlMuseum(second.crawler, museum, r1.items, r1.host, { now: NEXT_WEEK });
		expect(r2.host.status).toBe('ok');
		expect(r2.items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'tee-3', 'tee-4']);
		expect(r2.gone).toEqual([{ id: 'whitney:5', handle: 'tee-5', reason: `${reason}; last read 2026-10-18` }]);
	});

	it('keeps a piece whose page recovers between failures', async () => {
		const failing = shop(noProduct(product(5)));
		const r1 = await crawlMuseum((await fakeCrawler(failing)).crawler, museum, five(), crawledAt(LAST_WEEK), {
			now: NOW,
		});
		const r2 = await crawlMuseum((await fakeCrawler(shop(product(5)))).crawler, museum, r1.items, r1.host, {
			now: NEXT_WEEK,
		});
		expect(r2.items[4]).toMatchObject({ checkedAt: NEXT_WEEK, firstSeen: '2026-10-01T00:00:00.000Z' });
		const r3 = await crawlMuseum((await fakeCrawler(failing)).crawler, museum, r2.items, r2.host, {
			now: FIVE_WEEKS_ON,
		});
		expect(r3.items[4]).toMatchObject({ handle: 'tee-5', checkedAt: NEXT_WEEK });
		expect(r3.gone).toEqual([]);
	});

	it('reports a piece whose page no longer reads as clothing', async () => {
		const { crawler } = await fakeCrawler(shop(product(5, 'Whitney Mug')));
		const { items, host, gone } = await crawlMuseum(crawler, museum, five(), undefined, { now: NOW });
		expect(items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'tee-3', 'tee-4']);
		expect(host.skipped).toEqual({ 'tee-5': NOW });
		expect(gone).toEqual([{ id: 'whitney:5', handle: 'tee-5', reason: 'no longer reads as clothing' }]);
	});

	it('a limited run does not move lastSuccess', async () => {
		const { crawler } = await fakeCrawler(shop(product(5)));
		const { host } = await crawlMuseum(crawler, museum, five(), crawledAt(LAST_WEEK), { now: NOW, limit: 2 });
		expect(host.lastSuccess).toBe(LAST_WEEK);
	});

	it('reports a piece whose page now redirects to another piece', async () => {
		const { crawler } = await fakeCrawler(shop(redirect('tee-4')));
		const { items, host, gone } = await crawlMuseum(crawler, museum, five(), undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'tee-3', 'tee-4']);
		expect(gone).toEqual([{ id: 'whitney:5', handle: 'tee-5', reason: 'redirects to tee-4' }]);
	});

	it('reports a piece whose handle now reads as another product', async () => {
		const { crawler } = await fakeCrawler(shop(product(88)));
		const { items, host, gone } = await crawlMuseum(crawler, museum, five(), undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => [i.id, i.handle])).toEqual([
			['whitney:1', 'tee-1'],
			['whitney:2', 'tee-2'],
			['whitney:3', 'tee-3'],
			['whitney:4', 'tee-4'],
			['whitney:88', 'tee-5'],
		]);
		expect(gone).toEqual([{ id: 'whitney:5', handle: 'tee-5', reason: 'now reads as whitney:88 at tee-5' }]);
	});

	it('reports a piece whose page redirects to an unlisted product', async () => {
		const { crawler } = await fakeCrawler({ ...shop(redirect('other')), '/products/other': product(77) });
		const { gone } = await crawlMuseum(crawler, museum, five(), undefined, { now: NOW });
		expect(gone).toEqual([{ id: 'whitney:5', handle: 'tee-5', reason: 'now reads as whitney:77 at other' }]);
	});

	it('keeps a renamed piece whose new page fails once in the same crawl', async () => {
		let calls = 0;
		const { crawler } = await fakeCrawler(
			site(['tee-1', 'tee-2', 'tee-3', 'tee-4', 'whitney-ny-t-shirt'], {
				...healthy,
				// The listed handle comes first, so its own fetch takes the 500 and old-tee's redirect reads it.
				'/products/whitney-ny-t-shirt': () =>
					calls++ === 0 ? new Response(null, { status: 500 }) : new Response(productHtml),
				'/products/old-tee': redirect('whitney-ny-t-shirt'),
			}),
		);
		const previous = [...five().slice(0, 4), item('old-tee', 8938971988258)];
		const { items, host, gone } = await crawlMuseum(crawler, museum, previous, crawledAt(LAST_WEEK), { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => i.handle)).toEqual(['tee-1', 'tee-2', 'tee-3', 'tee-4', 'whitney-ny-t-shirt']);
		expect(items[4]).toMatchObject({
			id: 'whitney:8938971988258',
			checkedAt: NOW,
			firstSeen: '2026-10-01T00:00:00.000Z',
		});
		expect(gone).toEqual([]);
	});
});

describe('whose prices a page shows', () => {
	const ukShop = { ...museum, currency: 'GBP', country: 'GB' } as Museum;
	// The fixture tee as a UK shop shows it to a shopper in `country`: a US visitor's price has no VAT.
	const ukTee = (id: number, country: string) =>
		product(id)
			.replace('"active":"USD"', '"active":"GBP"')
			.replace('Shopify.country = "US"', `Shopify.country = "${country}"`)
			.replaceAll('"price":3500', country === 'GB' ? '"price":3000' : '"price":2500');
	const byCountry = (id: number) => (r: Request) =>
		new Response(ukTee(id, new URL(r.url).searchParams.get('country') ?? 'US'));

	it("asks for the pinned country's prices on every page, and stores the plain link", async () => {
		const { crawler } = await fakeCrawler(site(['tee-1'], { '/products/tee-1': byCountry(1) }));
		const { items, host } = await crawlMuseum(crawler, ukShop, [], undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items[0]).toMatchObject({ price: { min: 3000, max: 3000 }, url: 'https://shop.example/products/tee-1' });
		const pages = crawler.requests.map((r) => new URL(r.url)).filter((u) => u.pathname !== '/robots.txt');
		expect(pages.map((u) => u.search)).toEqual(['?country=GB', '?country=GB']);
	});

	it('leaves the links of a shop with no pinned country alone', async () => {
		const { crawler } = await fakeCrawler(site(['tee-1'], { '/products/tee-1': product(1) }));
		await crawlMuseum(crawler, museum, [], undefined, { now: NOW });
		expect(crawler.requests.every((r) => new URL(r.url).search === '')).toBe(true);
	});

	it.each([
		['the wrong currency', museum, ukTee(5, 'US'), 'prices are in GBP, not USD'],
		['no stated currency', museum, product(5).replace(/Shopify\.currency = .*/, ''), 'prices are in no stated currency, not USD'],
		['the right currency for the wrong country', ukShop, ukTee(5, 'US'), 'prices are for US, not GB'],
	])('stops the whole shop at a page with %s, keeping last week', async (_, m, html, error) => {
		const { crawler } = await fakeCrawler(site(['tee-5', 'tee-1'], { '/products/tee-5': html, '/products/tee-1': html }));
		const first = await crawlMuseum(crawler, m, [], undefined, { now: NOW });
		expect(first.host).toMatchObject({ status: 'error', error, items: 0 });
		expect(first.host.lastSuccess).toBeUndefined();
		const previous = five();
		const again = await crawlMuseum(crawler, m, previous, crawledAt(LAST_WEEK), { now: NOW });
		expect(again.host).toMatchObject({ status: 'error', error, lastSuccess: LAST_WEEK });
		expect(again.items).toBe(previous);
		expect(again.gone).toEqual([]);
	});

	it('does not stop a shop at a page with no currency that is not clothing', async () => {
		const card = product(2, 'Gift Card').replace(/Shopify\.currency = .*/, '');
		const { crawler } = await fakeCrawler(site(['card', 'tee-1'], { '/products/card': card, '/products/tee-1': product(1) }));
		const { items, host } = await crawlMuseum(crawler, museum, [], undefined, { now: NOW });
		expect(host).toMatchObject({ status: 'ok', skipped: { card: NOW } });
		expect(items.map((i) => i.id)).toEqual(['whitney:1']);
	});

	it('asks again when a renamed product redirects without the country', async () => {
		const { crawler } = await fakeCrawler(
			site(['old-tee'], { '/products/old-tee': redirect('new-tee'), '/products/new-tee': byCountry(1) }),
		);
		const { items, host } = await crawlMuseum(crawler, ukShop, [], undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items[0]).toMatchObject({ handle: 'new-tee', price: { min: 3000, max: 3000 } });
	});

	it.each(['en-gb', 'en-int'])('reads a shop that answers under a locale path, /%s', async (locale) => {
		const { crawler } = await fakeCrawler(
			site([], {
				'/collections/apparel': `<a href="/${locale}/products/tee-1">tee</a>`,
				'/products/tee-1': redirect(`../${locale}/products/tee-1`),
				[`/${locale}/products/tee-1`]: byCountry(1),
			}),
		);
		const { items } = await crawlMuseum(crawler, ukShop, [], undefined, { now: NOW });
		expect(items[0]).toMatchObject({ handle: 'tee-1', url: 'https://shop.example/products/tee-1' });
	});
});

describe('crawlMuseum on Magento', () => {
	const metMuseum = {
		id: 'met',
		storeUrl: 'https://store.example',
		platform: 'magento',
		currency: 'USD',
		apparelCollections: ['clothing-accessories/all-clothing-accessories'],
	} as Museum;
	const CATEGORY = '/clothing-accessories/all-clothing-accessories';
	const TEE = 'met-logo-tee-metlogounisextee';
	const SCARF = 'celestial-beaded-scarf-80054250';
	const TOTE = 'the-met-facade-tote-80056987';
	const fixtureHtml = (name: string) => readFileSync(`test/fixtures/${name}.html`, 'utf8');
	// A fixture page as another product: its entity id and name swapped.
	const metProduct = (fixture: 'met-product-sized' | 'met-product-simple', id: number, name?: string) => {
		const [ownId, ownName] = fixture === 'met-product-sized' ? ['187629', 'Met Logo Tee'] : ['165355', 'Celestial Beaded Scarf'];
		const html = fixtureHtml(fixture).replaceAll(ownId, String(id));
		return name ? html.replaceAll(ownName, name) : html;
	};
	const category = (handles: string[], next?: string) =>
		`<body class="page-products catalog-category-view"><ol class="products list items product-items">${handles
			.map((h) => `<li class="item product product-item"><a href="https://store.example/${h}" class="product photo product-item-photo"></a><a class="product-item-link" href="https://store.example/${h}"></a></li>`)
			.join('')}</ol>${next ? `<ul><li class="item pages-item-next"><a class="link  next" href="https://store.example${CATEGORY}?p=${next}">Next</a></li></ul>` : ''}`;
	const metSite = (handles: string[], extra: Record<string, string | number | ((r: Request) => Response)> = {}) => ({
		'/robots.txt': 'User-agent: *\nDisallow: /checkout/\nDisallow: /*product_list_order=',
		[CATEGORY]: category(handles),
		...extra,
	});
	const metItem = (handle: string, id: number): CatalogItem => ({
		...item(handle, id),
		id: `met:${id}`,
		museum: 'met',
		url: `https://store.example/${handle}`,
	});
	const moved = (to: string) => () => new Response(null, { status: 301, headers: { location: to } });

	it('reads a paged category into facts-only rows keyed by the Magento id', async () => {
		const { crawler } = await fakeCrawler({
			...metSite([], {
				[CATEGORY]: category([TEE, SCARF], '2'),
				[`${CATEGORY}?p=2`]: category([TOTE]),
				[`/${TEE}`]: metProduct('met-product-sized', 187629),
				[`/${SCARF}`]: metProduct('met-product-simple', 165355),
				[`/${TOTE}`]: metProduct('met-product-simple', 192292, 'The Met Facade Tote'),
			}),
		});
		const { items, host } = await crawlMuseum(crawler, metMuseum, [], undefined, { now: NOW });
		expect(host.status).toBe('ok');
		expect(items.map((i) => [i.id, i.handle, i.url, i.garment])).toEqual([
			['met:165355', SCARF, `https://store.example/${SCARF}`, 'scarf'],
			['met:187629', TEE, `https://store.example/${TEE}`, 'tee'],
		]);
		expect(items[1].sizes).toEqual(['S', 'M', 'L', 'XL', '2XL'].map((label) => ({ label, available: true })));
		expect(items[1].price).toEqual({ min: 3700, max: 3700 });
		expect(items[0].sizes).toEqual([{ label: 'One size', available: true }]);
		expect(items[0].price).toEqual({ min: 17500, max: 17500 });
		expect(host.skipped).toEqual({ [TOTE]: NOW });
		const paths = crawler.requests.map((r) => new URL(r.url).pathname + new URL(r.url).search);
		expect(paths).toEqual(['/robots.txt', CATEGORY, `${CATEGORY}?p=2`, `/${TEE}`, `/${SCARF}`, `/${TOTE}`]);
	});

	it('drops a Magento piece only once its page answers 404', async () => {
		const { crawler } = await fakeCrawler(metSite([TEE], { [`/${TEE}`]: metProduct('met-product-sized', 187629), [`/${SCARF}`]: 404 }));
		const previous = [metItem(SCARF, 165355)];
		const { items, gone } = await crawlMuseum(crawler, metMuseum, previous, undefined, { now: NOW });
		expect(items.map((i) => i.id)).toEqual(['met:187629']);
		expect(gone).toEqual([{ id: 'met:165355', handle: SCARF, reason: 'answered 404' }]);
	});

	it('follows a renamed url key without duplicating the piece', async () => {
		const { crawler } = await fakeCrawler(
			metSite(['old-tee', TEE], { '/old-tee': moved(`/${TEE}`), [`/${TEE}`]: metProduct('met-product-sized', 187629) }),
		);
		const { items } = await crawlMuseum(crawler, metMuseum, [], undefined, { now: NOW });
		expect(items.map((i) => [i.id, i.handle])).toEqual([['met:187629', TEE]]);
	});

	it('adds no row when a Magento product redirects to its category', async () => {
		const { crawler } = await fakeCrawler(
			metSite(['retired-tee', TEE], { '/retired-tee': moved(CATEGORY), [`/${TEE}`]: metProduct('met-product-sized', 187629) }),
		);
		const { items, host } = await crawlMuseum(crawler, metMuseum, [], undefined, { now: NOW });
		expect(items.map((i) => i.handle)).toEqual([TEE]);
		expect(host.skipped).toEqual({});
	});
});

describe('goneReport', () => {
	it('says when no rows leave', () => {
		expect(goneReport([], [])).toBe('This data PR removes no rows from the catalog.\n');
	});

	it('lists the rows that leave, and the hung pieces among them', () => {
		const gone: Gone[] = [
			{ id: 'getty:1', handle: 'a-scarf', reason: 'meta has no product; last read 2026-10-26' },
			{ id: 'getty:2', handle: 'b-hat', reason: 'answered 404' },
		];
		const works = [{ id: 'irises', pieces: [{ id: 'getty:2', label: 'Irises hat', verified: '2026-11-01' }] }] as Work[];
		expect(goneReport(gone, works)).toBe(
			[
				'Rows this data PR removes from the catalog:',
				'',
				'- getty:1 `a-scarf`: meta has no product; last read 2026-10-26',
				'- getty:2 `b-hat`: answered 404',
				'',
				'Hung pieces among them, which leave their labels:',
				'',
				'- irises: getty:2 (Irises hat)',
			].join('\n') + '\n',
		);
	});
});

describe('leftSince', () => {
	it('names every row main has that the new catalog lacks, with its reason', () => {
		const base = [item('a', 1), item('b', 2), item('c', 3), item('d', 4)];
		const gone: Gone[] = [
			{ id: 'whitney:1', handle: 'a', reason: 'answered 404' },
			{ id: 'whitney:9', handle: 'new-tee', reason: 'answered 410' },
		];
		expect(leftSince(base, [item('d', 4)], gone, new Set(['whitney:2']))).toEqual([
			{ id: 'whitney:1', handle: 'a', reason: 'answered 404' },
			{ id: 'whitney:2', handle: 'b', reason: 'taken down in data/removals.yaml' },
			{ id: 'whitney:3', handle: 'c', reason: 'left in an earlier crawl of this data PR' },
			{ id: 'whitney:9', handle: 'new-tee', reason: 'answered 410' },
		]);
	});

	it('is empty when nothing left, and names an id dropped at two handles once', () => {
		const base = [item('a', 1)];
		expect(leftSince(base, base, [], new Set())).toEqual([]);
		const g: Gone = { id: 'whitney:5', handle: 'tee-5', reason: 'answered 404' };
		expect(leftSince([], [], [g, g], new Set())).toEqual([g]);
	});
});

describe('hostsFile', () => {
	const hosts = () => ({
		whitney: hostWith({ 'zine-tote': NOW, 'apron-blue': NOW, 'mug-2': NEXT_WEEK }),
		getty: hostWith({ 'b-pin': NOW, 'a-cap': NOW }),
	});

	it('writes shops and each skip list sorted by key, as tab-indented JSON', () => {
		const input = hosts();
		const out = hostsFile(input);
		const parsed = JSON.parse(out);
		expect(Object.keys(parsed)).toEqual(['getty', 'whitney']);
		expect(Object.keys(parsed.whitney.skipped)).toEqual(['apron-blue', 'mug-2', 'zine-tote']);
		expect(Object.keys(parsed.getty.skipped)).toEqual(['a-cap', 'b-pin']);
		expect(parsed).toEqual(input);
		expect(out.endsWith('}\n')).toBe(true);
		expect(out).toContain('\n\t"getty": {');
	});

	it('gives the same file whatever order the crawl met the skipped pages in', async () => {
		const mugs = Object.fromEntries(
			['z-mug', 'a-mug', 'm-mug'].map((h, n) => [`/products/${h}`, product(n + 1, 'Whitney Mug')]),
		);
		const crawl = async (order: string[]) =>
			crawlMuseum((await fakeCrawler(site(order, mugs))).crawler, museum, [], undefined, { now: NOW });
		const first = await crawl(['z-mug', 'a-mug', 'm-mug']);
		const second = await crawl(['m-mug', 'z-mug', 'a-mug']);
		expect(Object.keys(first.host.skipped)).toEqual(['z-mug', 'a-mug', 'm-mug']);
		expect(hostsFile({ whitney: first.host })).toBe(hostsFile({ whitney: second.host }));
		const written = JSON.parse(hostsFile({ whitney: first.host }));
		expect(Object.keys(written.whitney.skipped)).toEqual(['a-mug', 'm-mug', 'z-mug']);
	});

	it('reads back through hostsSchema and does not change its input', () => {
		const input = hosts();
		const before = Object.keys(input.whitney.skipped);
		expect(hostsSchema.parse(JSON.parse(hostsFile(input)))).toEqual(input);
		expect(Object.keys(input.whitney.skipped)).toEqual(before);
	});
});

describe('children’s sizing', () => {
	const kidsTee = (name: string) =>
		productHtml.replace('content="Whitney NY T-shirt"', `content="${name}"`).replaceAll('SMALL \\/ ', '4 \\/ ');

	it.each([
		['Children’s T-shirt', true],
		['Childrens T-shirt', true],
		['Baby Blue T-shirt', false],
	])('%s gets kids sizes: %s', async (name, kids) => {
		const { crawler } = await fakeCrawler(site(['t'], { '/products/t': kidsTee(name) }));
		const { items } = await crawlMuseum(crawler, museum, [], undefined, { now: NOW });
		expect(items[0].sizes.some((s) => s.label === 'Kids 4')).toBe(kids);
	});
});

describe('stock', () => {
	it('is in stock when only an unrecognised size is', async () => {
		const html = productHtml
			.replaceAll('SMALL', 'Mystery')
			.replaceAll('XXL', 'M')
			.replace(/("name":"M \\?\/ BLACK","availability":"https:\/\/schema.org\/)InStock/, '$1OutOfStock');
		const { crawler } = await fakeCrawler(site(['t'], { '/products/t': html }));
		const { items } = await crawlMuseum(crawler, museum, [], undefined, { now: NOW });
		expect(items[0].sizes).toEqual([{ label: 'M', available: false }]);
		expect(items[0].available).toBe(true);
	});
});

describe('catalog schema', () => {
	it('rejects descriptions and images', () => {
		expect(() => catalogItemSchema.parse({ ...item('a', 1), description: 'x' })).toThrow();
		expect(() => catalogItemSchema.parse({ ...item('a', 1), image: 'https://x/y.jpg' })).toThrow();
	});
});
