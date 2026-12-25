import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { PRODUCT_TOKEN } from '../ingest/crawler';
import { magento, ParseError, parseCategoryPage, parseProductPage } from '../ingest/magento';
import { parseRobots } from '../ingest/robots';
import { sizesOf } from '../ingest/sizes';
import { museumSchema } from '../src/lib/museums';

const fixture = (name: string) => readFileSync(`test/fixtures/${name}.html`, 'utf8');
const lf = (html: string) => html.replace(/\r\n/g, '\n');
const STORE = 'https://store.metmuseum.org';
const ALL = `${STORE}/clothing-accessories/all-clothing-accessories`;

const grid = (...items: string[]) =>
	`<body class="catalog-category-view"><ol class="products list items product-items">${items.map((i) => `<li class="item product product-item">${i}</li>`).join('')}</ol>`;
const link = (href: string) => `<a class="product-item-link" href="${href}"></a>`;
const pager = (href: string) => `<div class="pages"><ul><li class="item pages-item-next"> <a class="link  next" href="${href}" title="Next"><span>Next</span></a></li></ul></div>`;

describe('parseCategoryPage', () => {
	it('collects unique product handles and the next page, keeping only its p parameter', () => {
		const html = fixture('met-category');
		const listing = parseCategoryPage(html, ALL);
		const linked = [...lf(html).matchAll(/<a class="product-item-link" href="([^"]+)"/g)].map(([, href]) => new URL(href).pathname.slice(1));
		expect(listing.handles).toHaveLength(52);
		expect(listing.handles).toEqual(linked);
		expect(listing.handles.slice(0, 2)).toEqual(['lyon-paisley-oversize-silk-scarf-80061642', 'chinese-peacock-velvet-burnout-scarf-80061666']);
		expect(listing.next).toBe(`${ALL}?p=2`);
	});

	it('has no next on the last page', () => {
		const listing = parseCategoryPage(fixture('met-category-last'), `${ALL}?p=4`);
		expect(listing.handles).toHaveLength(37);
		expect(listing.next).toBeUndefined();
	});

	it('drops every parameter but p from the pager', () => {
		expect(parseCategoryPage(grid(link(`${STORE}/a`)) + pager(`${ALL}?product_list_order=price&amp;p=3`), `${ALL}?p=2`).next).toBe(`${ALL}?p=3`);
		expect(parseCategoryPage(grid(link(`${STORE}/a`)) + pager(`${ALL}?p=2`), `${ALL}?p=2`).next).toBeUndefined();
		expect(parseCategoryPage(grid(link(`${STORE}/a`)) + pager(`${ALL}?product_list_order=price`), ALL).next).toBeUndefined();
	});

	it('ignores links outside the product grid and other origins', () => {
		const html = `${link(`${STORE}/nav-piece`)}${grid(link(`${STORE}/in-grid`), link('https://elsewhere.example/other'))}${link(`${STORE}/after`)}`;
		expect(parseCategoryPage(html, ALL).handles).toEqual(['in-grid']);
	});

	it('takes the url key from a category-prefixed product link', () => {
		const html = grid(link(`${STORE}/clothing-accessories/scarf-x`), link(`${STORE}/scarf-x`), `<a href="/scarf-y?utm=1#top" class="product photo product-item-photo"></a>`);
		expect(parseCategoryPage(html, ALL).handles).toEqual(['scarf-x', 'scarf-y']);
	});

	it('skips a product link with no url key', () => {
		const html = grid(link(`${STORE}/catalog/product/view/id/192292/s/the-met-facade-tote-80056987/category/57/`), link(`${STORE}/scarf-x`));
		expect(parseCategoryPage(html, ALL).handles).toEqual(['scarf-x']);
	});

	it('lists nothing from a page with no product grid', () => {
		expect(parseCategoryPage(`<body class="cms-index-index">${link(`${STORE}/a`)}`, ALL)).toEqual({ handles: [], next: undefined });
	});
});

describe('parseProductPage', () => {
	it('reads each size and colour of a configurable product with its price and stock', () => {
		const page = parseProductPage(fixture('met-product-sized'), 'met-logo-tee-metlogounisextee');
		expect(page.id).toBe(187629);
		expect(page.name).toBe('Met Logo Tee');
		expect(page.variants).toHaveLength(20);
		expect(page.variants[0]).toEqual({ id: 186289, options: ['Small', 'Gray'], price: 3700, compareAt: undefined, available: true });
		expect(page.variants.every((v) => v.price === 3700 && v.compareAt === undefined)).toBe(true);
		expect(page.variants.filter((v) => !v.available).map((v) => [v.id, v.options[1]])).toEqual([
			[187488, 'Rainbow'],
			[187491, 'Rainbow'],
			[187494, 'Rainbow'],
			[187497, 'Rainbow'],
			[187500, 'Rainbow'],
		]);
		expect(sizesOf(page.variants)).toEqual(['S', 'M', 'L', 'XL', '2XL'].map((label) => ({ label, available: true })));
	});

	it('ignores instockproducts and children with no listed option', () => {
		const page = parseProductPage(fixture('met-product-size-gap'), 'michael-kors-ombre-nudes-tee-mkombretee');
		expect(page.id).toBe(210977);
		expect(page.variants.map((v) => [v.id, v.options, v.price, v.available])).toEqual([
			[210515, ['X-Small'], 6950, false],
			[210521, ['Medium'], 6950, true],
			[210524, ['Large'], 6950, true],
			[210527, ['X-Large'], 6950, true],
			[210530, ['XX-Large'], 6950, true],
		]);
	});

	it('marks every size of a sold-out configurable unavailable', () => {
		const page = parseProductPage(fixture('met-product-sold-out'), 'william-morris-wild-tulip-women-s-cotton-pajamas-tulippajamas');
		expect(page.id).toBe(194527);
		expect(page.name).toBe("William Morris Wild Tulip Women's Cotton Pajamas");
		expect(page.variants).toEqual([{ id: 193297, options: ['Small/Medium'], price: 8900, compareAt: undefined, available: false }]);
	});

	it('lets an out-of-stock button override the size stock (derived)', () => {
		const html = fixture('met-product-sized').replace('class="action primary tocart "', 'class="action primary tocart oos"');
		expect(parseProductPage(html, 'tee').variants.every((v) => v.available === false)).toBe(true);
	});

	it('reads a simple product as one variant', () => {
		expect(parseProductPage(fixture('met-product-simple'), 'celestial-beaded-scarf-80054250')).toEqual({
			id: 165355,
			name: 'Celestial Beaded Scarf',
			currency: 'USD',
			variants: [{ id: 165355, options: [], price: 17500, compareAt: undefined, available: true }],
		});
	});

	it('reads stock from the add-to-cart button, not the GA stock field', () => {
		const html = fixture('met-product-simple-ga-out');
		expect(html).toContain('"dimension10": "Out of stock"');
		const page = parseProductPage(html, 'lyon-paisley-oversize-silk-scarf-80061642');
		expect(page.id).toBe(210413);
		expect(page.variants).toEqual([{ id: 210413, options: [], price: 18500, compareAt: undefined, available: true }]);
	});

	it('marks a sold-out simple product unavailable (derived)', () => {
		const html = fixture('met-product-simple')
			.replace('data-label-default="Add to Bag"', 'data-label-default="Out Of Stock"')
			.replace('class="action primary tocart "', 'class="action primary tocart oos"');
		expect(parseProductPage(html, 'scarf').variants[0].available).toBe(false);
		const labelOnly = fixture('met-product-simple').replace('data-label-default="Add to Bag"', 'data-label-default="Out Of Stock"');
		expect(parseProductPage(labelOnly, 'scarf').variants[0].available).toBe(false);
	});

	it('falls back to is_salable when the page has no add-to-cart button (derived)', () => {
		const noButton = fixture('met-product-simple').replace(/<button[\s\S]*?<\/button>/, '');
		expect(parseProductPage(noButton, 'scarf').variants[0].available).toBe(true);
		expect(parseProductPage(noButton.replace('"is_salable": "1"', '"is_salable": ""'), 'scarf').variants[0].available).toBe(false);
	});

	it('takes a sale price as compareAt, and ignores one equal to the price (derived)', () => {
		const simple = fixture('met-product-simple').replace('"final_price": 175', '"final_price": 140');
		expect(parseProductPage(simple, 'scarf').variants[0]).toMatchObject({ price: 14000, compareAt: 17500 });
		const sized = fixture('met-product-sized').replace('"186289": {"oldPrice": {"amount": 37}', '"186289": {"oldPrice": {"amount": 50}');
		const variants = parseProductPage(sized, 'tee').variants;
		expect(variants[0]).toMatchObject({ id: 186289, price: 3700, compareAt: 5000 });
		expect(variants.slice(1).every((v) => v.compareAt === undefined)).toBe(true);
	});

	it('never reads the member price', () => {
		for (const name of ['met-product-sized', 'met-product-simple', 'met-product-sold-out']) {
			const prices = parseProductPage(fixture(name), 'x').variants.flatMap((v) => [v.price, v.compareAt]);
			expect(prices, name).not.toContain(3145);
			expect(prices, name).not.toContain(14875);
			expect(prices, name).not.toContain(7565);
		}
	});

	it('reads only the main product config and provider entry (derived)', () => {
		const tileConfig = fixture('met-category').match(/<script type="text\/x-magento-init">[\s\S]*?<\/script>/)![0];
		const otherProvider =
			'<script type="text/x-magento-init">{"*": {"Magento_Catalog/js/product/view/provider": {"data": {"items": {"1": {"id": 1, "is_salable": "", "price_info": {"final_price": 1, "regular_price": 999}}}}}}}</script>';
		const sized = fixture('met-product-sized');
		expect(parseProductPage(sized.replace('<h1', `${tileConfig}${otherProvider}<h1`), 'tee')).toEqual(parseProductPage(sized, 'tee'));
		const simple = fixture('met-product-simple');
		expect(parseProductPage(simple.replace('<h1', `${otherProvider}<h1`), 'scarf')).toEqual(parseProductPage(simple, 'scarf'));
	});

	it('reads a name holding double quotes, which og:title cuts short (derived)', () => {
		// As the store writes it: og:title unescaped, the page title and provider data escaped.
		const html = fixture('met-product-simple')
			.replace('content="Celestial Beaded Scarf"', 'content="Renaissance "M" Unisex Tee"')
			.replace('>Celestial Beaded Scarf</span>', '>Renaissance &quot;M&quot; Unisex Tee</span>')
			.replace('"name": "Celestial Beaded Scarf"', '"name": "Renaissance \\"M\\" Unisex Tee"');
		expect(parseProductPage(html, 'x').name).toBe('Renaissance "M" Unisex Tee');
		const providerOnly = html.replace(/<h1[\s\S]*?<\/h1>/, '');
		expect(parseProductPage(providerOnly, 'x').name).toBe('Renaissance "M" Unisex Tee');
		const ogOnly = fixture('met-product-simple')
			.replace(/<h1[\s\S]*?<\/h1>/, '')
			.replace('"name": "Celestial Beaded Scarf", ', '');
		expect(parseProductPage(ogOnly, 'x').name).toBe('Celestial Beaded Scarf');
	});

	it('reads the currency its prices are in', () => {
		const html = fixture('met-product-sized');
		expect(parseProductPage(html, 'x').currency).toBe('USD');
		const tag = '<meta itemprop="priceCurrency" content="USD"/>';
		expect(html).toContain(tag);
		expect(parseProductPage(html.replace(tag, tag.replace('USD', 'GBP')), 'x').currency).toBe('GBP');
		expect(parseProductPage(html.replace(tag, ''), 'x').currency).toBeUndefined();
	});

	it('refuses a category page as a product', () => {
		expect(() => parseProductPage(fixture('met-category'), 'x')).toThrow(new ParseError('not a product page'));
	});

	it('never returns descriptions or images', () => {
		for (const name of ['met-product-sized', 'met-product-size-gap', 'met-product-sold-out', 'met-product-simple', 'met-product-simple-ga-out']) {
			expect(JSON.stringify(parseProductPage(fixture(name), 'x')), name).not.toMatch(/description|image|url/i);
		}
	});

	it('fails loudly without a product id', () => {
		const html = fixture('met-product-simple').replace(/<input type="hidden" name="product"[^>]*>/, '');
		expect(() => parseProductPage(html, 'x')).toThrow(new ParseError('no Magento product id'));
	});

	it('fails loudly without a price', () => {
		const html = fixture('met-product-simple')
			.replace('"final_price": 175', '"final_price": 0')
			.replace(/<meta property="product:price:amount"[^>]*>/, '');
		expect(() => parseProductPage(html, 'x')).toThrow(new ParseError('no price'));
		const metaOnly = fixture('met-product-simple').replace('"final_price": 175', '"final_price": 0');
		expect(parseProductPage(metaOnly, 'x').variants[0].price).toBe(17500);
	});

	it('fails loudly without a stock marker', () => {
		const simple = fixture('met-product-simple')
			.replace(/<button[\s\S]*?<\/button>/, '')
			.replace(/<script type="text\/x-magento-init">\{"\*": \{"Magento_Catalog[\s\S]*?<\/script>/, '');
		expect(() => parseProductPage(simple, 'x')).toThrow(new ParseError('no stock marker'));
		const sized = fixture('met-product-sized').replace(/, "stock_status": \{[^}]*\}/, '');
		expect(() => parseProductPage(sized, 'x')).toThrow(new ParseError('no stock marker'));
	});

	it('reads the fixtures the same with CRLF and LF line endings', () => {
		for (const name of ['met-product-sized', 'met-product-simple', 'met-product-sold-out']) {
			const html = lf(fixture(name));
			expect(parseProductPage(html.replace(/\n/g, '\r\n'), 'x'), name).toEqual(parseProductPage(html, 'x'));
		}
		const category = lf(fixture('met-category'));
		expect(parseCategoryPage(category.replace(/\n/g, '\r\n'), ALL)).toEqual(parseCategoryPage(category, ALL));
	});
});

describe("the Met's robots.txt", () => {
	it('allows every path the reader fetches', () => {
		const robots = parseRobots(readFileSync('test/fixtures/met-robots.txt', 'utf8'), PRODUCT_TOKEN);
		const met = museumSchema
			.array()
			.parse(parse(readFileSync('data/museums.yaml', 'utf8')))
			.find((m) => m.id === 'met')!;
		expect(met.apparelCollections.length).toBeGreaterThan(0);
		for (const collection of met.apparelCollections) {
			const path = new URL(magento.listingUrl(STORE, collection)).pathname;
			for (const query of ['', '?p=2', '?p=4']) expect(robots.isAllowed(path + query), path + query).toBe(true);
		}
		expect(robots.isAllowed('/celestial-beaded-scarf-80054250')).toBe(true);
		expect(robots.isAllowed('/checkout/')).toBe(false);
		expect(robots.isAllowed('/catalogsearch/result/?q=tee')).toBe(false);
		expect(robots.isAllowed('/clothing-accessories/all-clothing-accessories?product_list_limit=36')).toBe(false);
	});
});

describe('magento reader', () => {
	it('builds category and product URLs and reads a handle from the last path segment', () => {
		expect(magento.listingUrl(STORE, 'clothing-accessories/all-clothing-accessories')).toBe(ALL);
		expect(magento.productUrl(STORE, 'met-logo-tee-metlogounisextee')).toBe(`${STORE}/met-logo-tee-metlogounisextee`);
		expect(magento.handleOf(new URL(`${STORE}/clothing-accessories/met-facade-folding-umbrella-80055116`))).toBe('met-facade-folding-umbrella-80055116');
	});
});
