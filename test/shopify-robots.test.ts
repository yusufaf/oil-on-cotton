import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { PRODUCT_TOKEN } from '../ingest/crawler';
import { parseRobots } from '../ingest/robots';
import { shopify } from '../ingest/shopify';
import { museumSchema } from '../src/lib/museums';

// The Met's robots.txt is pinned in magento.test.ts.
const PINNED_ELSEWHERE = new Set(['met']);

// Every listing page and one product page the crawl fetched, read from a dry run's request log.
const PAGES: Record<string, { next: string[]; product: string; blocked: string }> = {
	guggenheim: {
		next: [2, 3, 4, 5, 6].map((n) => `/collections/shop-by-category-apparel-accessories?page=${n}`),
		product: '/products/guggenheim-rotunda-tee',
		blocked: '/checkout',
	},
};

const museums = museumSchema.array().parse(parse(readFileSync('data/museums.yaml', 'utf8')));
const shops = readdirSync('test/fixtures')
	.map((name) => /^(.+)-robots\.txt$/.exec(name)?.[1])
	.filter((id): id is string => id !== undefined && !PINNED_ELSEWHERE.has(id));

describe.each(shops)('%s robots.txt', (id) => {
	const museum = museums.find((m) => m.id === id);
	const robots = parseRobots(readFileSync(`test/fixtures/${id}-robots.txt`, 'utf8'), PRODUCT_TOKEN);

	it('belongs to an automated shop with clothing collections', () => {
		expect(museum?.platform).toBe('shopify');
		expect(museum?.automation).toBe('auto');
		expect(museum?.apparelCollections.length).toBeGreaterThan(0);
		expect(PAGES[id]?.next.length).toBeGreaterThan(0);
	});

	it('allows every page the crawl fetches', () => {
		for (const collection of museum!.apparelCollections) {
			const path = new URL(shopify.listingUrl(museum!.storeUrl, collection)).pathname;
			expect(robots.isAllowed(path), path).toBe(true);
		}
		for (const path of [...PAGES[id].next, PAGES[id].product]) expect(robots.isAllowed(path), path).toBe(true);
	});

	it('still disallows a private path', () => {
		expect(robots.isAllowed(PAGES[id].blocked)).toBe(false);
	});
});
