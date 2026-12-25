import { describe, expect, it } from 'vitest';
import type { Artist } from '../src/lib/artists';
import { type CatalogItem, garments } from '../src/lib/catalog';
import { isChildSize } from '../src/lib/kids';
import type { Museum } from '../src/lib/museums';
import {
	bareStops,
	checkLedes,
	fillLede,
	GROUPS,
	groupCounts,
	isKids,
	kindLabel,
	priceParts,
	priceText,
	roomFacts,
	roomMuseums,
	sizesLine,
	sortKeys,
} from '../src/lib/room';

const CHECKED = '2026-10-26T16:00:00.000Z';
const NOW = new Date('2026-10-31T12:00:00.000Z');

let next = 1;
const piece = (extra: Partial<CatalogItem> = {}): CatalogItem => ({
	id: `whitney:${next++}`,
	museum: 'whitney',
	handle: 'h',
	url: 'https://shop.example/products/h',
	name: 'Plain T-shirt',
	garment: 'tee',
	price: { min: 3500, max: 3500 },
	sizes: [{ label: 'M', available: true }],
	available: true,
	firstSeen: CHECKED,
	checkedAt: CHECKED,
	...extra,
});

const sizes = (...labels: string[]) => labels.map((label) => ({ label, available: true }));

describe('isKids, on every catalog name that mentions children (2026-10-26)', () => {
	it.each([
		['Getty Villa Museum Pegasus Youth T-Shirt', sizes('XS', 'S', 'M', 'L'), true],
		['Apple Juice 3D Kids Socks', sizes('One size'), true],
		['Kids Socks That Protect Bees', sizes('One size'), true],
		['Socks That Support Youth Sports', sizes('S', 'M'), false],
		['Kids Socks That Support Youth Sports', sizes('One size'), true],
		['Kids Socks That Protect Owls', sizes('One size'), true],
		['Youth ALL FOR ART Adjustable Baseball Cap - Travertine', sizes('One size'), true],
		['Start Small and Dream Big Youth T-shirt', sizes('S', 'M', 'L', 'XL'), true],
		['Basquiat "Pez Dispenser" Blue Kids T-shirt', sizes('Kids 2', 'Kids 16'), true],
		['Basquiat "Pez Dispenser" White Kids T-shirt', sizes('Kids 2', 'Kids 16'), true],
		['Keith Haring Radiant Baby Onesie', sizes('One size'), true],
		['Keith Haring Radiant Baby Kids T-shirt', sizes('Kids 2', 'Kids 12'), true],
		['Roy Lichtenstein Kids T-shirt', sizes('2T', '4T'), true],
		['Sweet Dreams, Baby! Baseball Hat', sizes('One size'), false],
		['Emerging Artist Baby Hat', sizes('0M', '3M', '6M'), true],
		['Whitney Ailey Dancer Kids T-shirt', sizes('S', 'M', 'L', 'XL'), true],
		['Calder Kid’s T-shirt', sizes('Kids 2', 'Kids 12'), true],
		['Baby Blue Beanie', sizes('One size'), false],
	])('%s: %s', (name, s, kids) => {
		expect(isKids({ name, sizes: s })).toBe(kids);
	});

	it('reads every child size label ingest writes, and no adult one', () => {
		for (const label of ['Kids 8', 'Youth S', 'Toddler M', '2T', '6M', '6-12 months', '4Y']) {
			expect(isChildSize(label), label).toBe(true);
		}
		for (const label of ['M', '2XL', 'S/M', "Women's M", 'One size']) {
			expect(isChildSize(label), label).toBe(false);
		}
	});
});

describe('kindLabel and groups', () => {
	it('marks kids pieces, except onesies', () => {
		expect(kindLabel(piece({ name: 'Calder Kid’s T-shirt' }))).toBe('T-shirt (kids)');
		expect(kindLabel(piece({ name: 'Radiant Baby Onesie', garment: 'onesie' }))).toBe('Onesie');
		expect(kindLabel(piece({ garment: 'sweater', name: 'Laughing Cat Sweater' }))).toBe('Sweater');
	});

	it('groups kinds as the spike does and leaves out empty groups', () => {
		const groups = groupCounts([{ garment: 'tee' }, { garment: 'sweater' }, { garment: 'sweatshirt' }, { garment: 'tie' }]);
		expect(groups.map((g) => [g.label, g.count])).toEqual([
			['T-shirts', 1],
			['Sweatshirts', 2],
			['Scarves and ties', 1],
		]);
	});

	it('names tops in the T-shirt group only when the room has one', () => {
		expect(groupCounts([{ garment: 'tee' }, { garment: 'top' }])[0]).toMatchObject({ label: 'T-shirts and tops', count: 2 });
		expect(groupCounts([{ garment: 'top' }])[0]).toMatchObject({ id: 'tees', label: 'T-shirts and tops', count: 1 });
		expect(kindLabel(piece({ garment: 'top', name: 'Getty Pride Tank top' }))).toBe('Top');
		const camisole = piece({ garment: 'top', name: 'Youth Camisole', sizes: [{ label: 'One size', available: true }] });
		expect(kindLabel(camisole)).toBe('Top (kids)');
	});

	it('labels trousers and files them under Other', () => {
		expect(kindLabel(piece({ garment: 'trousers', name: 'Linen Trousers' }))).toBe('Trousers');
		expect(groupCounts([{ garment: 'trousers' }]).map((g) => [g.label, g.count])).toEqual([['Other', 1]]);
	});

	it('labels sleepwear and files it under Other', () => {
		expect(kindLabel(piece({ garment: 'sleepwear', name: "Women's Cotton Pajamas" }))).toBe('Sleepwear');
		expect(kindLabel(piece({ garment: 'sleepwear', name: 'Steinlen Cats Youth Pajama Set' }))).toBe('Sleepwear (kids)');
		expect(kindLabel(piece({ garment: 'sleepwear', name: 'Monet Water Lilies Kids PJs' }))).toBe('Sleepwear (kids)');
		expect(groupCounts([{ garment: 'sleepwear' }]).map((g) => [g.label, g.count])).toEqual([['Other', 1]]);
	});

	it('puts every kind in exactly one group', () => {
		for (const garment of garments) {
			expect(GROUPS.filter((g) => g.garments.includes(garment)), garment).toHaveLength(1);
		}
	});
});

describe('priceText and sizesLine', () => {
	it("shows a price in the shop's own currency", () => {
		expect(priceText(piece({ price: { min: 2500, max: 2500 } }), NOW, 'GBP')).toEqual({ text: '£25' });
		expect(priceText(piece({ price: { min: 2495, max: 4995 } }), NOW, 'EUR')).toEqual({ text: '€24.95–€49.95' });
		const sale = piece({ price: { min: 3600, max: 3600, compareAt: 5500 } });
		expect(priceText(sale, NOW, 'GBP')).toMatchObject({ text: '£36', was: '£55' });
	});

	it('shows whole dollars, cents when needed, ranges, and sold out', () => {
		expect(priceText(piece(), NOW, 'USD').text).toBe('$35');
		expect(priceText(piece({ price: { min: 4875, max: 4875 } }), NOW, 'USD').text).toBe('$48.75');
		expect(priceText(piece({ price: { min: 3500, max: 5500, compareAt: 6000 } }), NOW, 'USD')).toEqual({ text: '$35–$55' });
		expect(priceText(piece({ available: false }), NOW, 'USD')).toEqual({ text: 'Sold out' });
	});

	it('shows a sale for 14 days after the last check, then the price alone', () => {
		const sale = piece({ price: { min: 4875, max: 4875, compareAt: 6500 } });
		expect(priceText(sale, NOW, 'USD')).toEqual({ text: '$48.75', was: '$65', saleAsOf: '26 October' });
		expect(priceText(sale, new Date('2026-11-09T16:00:00.000Z'), 'USD').was).toBe('$65');
		expect(priceText(sale, new Date('2026-11-09T16:00:01.000Z'), 'USD')).toEqual({ text: '$48.75' });
	});

	it('lists sizes in stock, then those sold out, and nothing for one-size or sold-out pieces', () => {
		const mixed = piece({
			sizes: [
				{ label: 'S', available: true },
				{ label: 'M', available: true },
				{ label: '2XL', available: false },
			],
		});
		expect(sizesLine(mixed, priceText(mixed, NOW, 'USD'))).toBe('S, M · 2XL sold out');
		const oneSize = piece({ sizes: [{ label: 'One size', available: true }] });
		expect(sizesLine(oneSize, priceText(oneSize, NOW, 'USD'))).toBeUndefined();
		const gone = piece({ sizes: [{ label: 'S', available: false }], available: false });
		expect(sizesLine(gone, priceText(gone, NOW, 'USD'))).toBeUndefined();
		const stale = piece({ sizes: [{ label: 'S', available: false }], available: true });
		expect(sizesLine(stale, priceText(stale, NOW, 'USD'))).toBeUndefined();
	});

	it('opens the sizes line with the sale date', () => {
		const sale = piece({ price: { min: 4875, max: 4875, compareAt: 6500 } });
		expect(sizesLine(sale, priceText(sale, NOW, 'USD'))).toBe('On sale as of 26 October · M');
		const oneSize = { ...sale, sizes: [{ label: 'One size', available: true }] };
		expect(sizesLine(oneSize, priceText(oneSize, NOW, 'USD'))).toBe('On sale as of 26 October');
	});
});

describe('priceParts and bareStops', () => {
	it('splits a price at its full stops and commas', () => {
		expect(priceParts('$187.50')).toEqual(['$187', '.', '50']);
		expect(priceParts('$1,250.50')).toEqual(['$1', ',', '250', '.', '50']);
		expect(priceParts('$35.50–$55')).toEqual(['$35', '.', '50–$55']);
		expect(priceParts('$27')).toEqual(['$27']);
		expect(priceParts('Sold out')).toEqual(['Sold out']);
	});

	it('finds prices whose full stop or comma is bare', () => {
		const stop = (c: string) => `<span class="stop" data-astro-cid-b>${c}</span>`;
		expect(bareStops('<span class="price" data-astro-cid-a>$187.50</span>')).toEqual(['$187.50']);
		expect(bareStops(`<span class="price" data-astro-cid-a>$187${stop('.')}50</span>`)).toEqual([]);
		expect(bareStops(`<span class="price">$1${stop(',')}250.50</span>`)).toEqual(['$1,250.50']);
		expect(bareStops('<span class="sale price" data-astro-cid-a>$9.50</span>')).toEqual(['$9.50']);
		expect(bareStops('<span class="prices">$9.50</span>')).toEqual([]);
		const sale = `<span class="price">\n\t$48${stop('.')}75\n\t<span class="was">was <del>$65.50</del></span></span>`;
		expect(bareStops(sale)).toEqual(['$65.50']);
		expect(bareStops('<span class="price">$27</span><span class="price">Price</span>')).toEqual([]);
		expect(bareStops('<p>From $27 to $187.50.</p><p class="credit">84.XM.1</p>')).toEqual([]);
	});
});

describe('sortKeys', () => {
	it('breaks ties by id and ignores quotes when sorting by name', () => {
		const a = piece({ id: 'whitney:2', name: 'Robert Indiana “LOVE” T-Shirt', price: { min: 7200, max: 7200 } });
		const b = piece({ id: 'whitney:1', name: 'Robert Indiana "Love" Patch Dad Cap', price: { min: 7200, max: 7200 } });
		const c = piece({ id: 'whitney:3', name: 'Basquiat Crown Hat', price: { min: 5500, max: 9000 } });
		const keys = sortKeys([a, b, c]);
		expect([c, b, a].map((p) => keys.get(p.id)!.asc)).toEqual([0, 1, 2]);
		expect([c, b, a].map((p) => keys.get(p.id)!.desc)).toEqual([0, 1, 2]);
		expect([c, b, a].map((p) => keys.get(p.id)!.name)).toEqual([0, 1, 2]);
	});
});

describe('rooms and ledes', () => {
	const museum = (id: string, automation: Museum['automation']) => ({ id, automation }) as Museum;
	const basquiat: Artist = { id: 'jean-michel-basquiat', name: 'Jean-Michel Basquiat', wikidata: 'Q1', aliases: ['Basquiat'], works: [] };
	const calder: Artist = { id: 'alexander-calder', name: 'Alexander Calder', wikidata: 'Q2', aliases: ['Calder'], works: [] };

	it('gives a page only to automated shops with at least 8 pieces', () => {
		const items = [...Array(8)].map(() => piece());
		const museums = [museum('whitney', 'auto'), museum('met', 'manual'), museum('lacma', 'auto')];
		expect(roomMuseums(museums, items).map((m) => m.id)).toEqual(['whitney']);
		expect(roomMuseums(museums, items.slice(1))).toEqual([]);
	});

	it('needs a lede for every room, and refuses one for a shop with no room unless it was taken down or awaits its first crawl', () => {
		expect(() => checkLedes(['whitney', 'getty'], ['whitney'], new Set())).toThrow('data/rooms.yaml has no lede for: getty');
		expect(() => checkLedes(['whitney'], ['whitney', 'getty'], new Set())).toThrow(
			"data/rooms.yaml has ledes for rooms that don't exist: getty",
		);
		expect(() => checkLedes(['whitney'], ['whitney', 'getty'], new Set(['getty']))).not.toThrow();
		expect(() => checkLedes(['whitney'], ['whitney', 'getty', 'nowhere'], new Set(['getty']))).toThrow(
			"data/rooms.yaml has ledes for rooms that don't exist: nowhere",
		);
		// An automated shop's lede waits for its first crawl to give it a room.
		expect(() => checkLedes(['whitney'], ['whitney', 'met'], new Set(), new Set(['whitney', 'met']))).not.toThrow();
		expect(() => checkLedes(['whitney'], ['whitney', 'nowhere'], new Set(), new Set(['whitney', 'met']))).toThrow(
			"data/rooms.yaml has ledes for rooms that don't exist: nowhere",
		);
	});

	const items = [
		piece({ name: 'Basquiat Crown Hat', price: { min: 5500, max: 5500 } }),
		piece({ name: 'Basquiat Pez Tee', price: { min: 7800, max: 7800 } }),
		piece({ name: 'Gone Scarf', price: { min: 50000, max: 50000 }, available: false, checkedAt: '2026-10-25T09:00:00.000Z' }),
	];
	const facts = roomFacts(items, [basquiat, calder], 'USD');

	it('counts pieces, prices of every listed piece, artists, and the oldest check', () => {
		expect(facts).toMatchObject({ count: 3, min: 5500, max: 50000, oldestCheck: '2026-10-25T09:00:00.000Z' });
		expect(facts.artists.get('jean-michel-basquiat')).toBe(2);
	});

	it('fills slots and refuses any it cannot back with a fact', () => {
		expect(fillLede('whitney', '{count} pieces, {min} to {max}. Basquiat on {artist:jean-michel-basquiat}.', facts)).toBe(
			'3 pieces, $55 to $500. Basquiat on 2.',
		);
		expect(fillLede('ashmolean', '{min} to {max}', { ...facts, currency: 'GBP' })).toBe('£55 to £500');
		expect(() => fillLede('whitney', '{cheapest}', facts)).toThrow('Lede for whitney: {cheapest} is not a known slot');
		expect(() => fillLede('whitney', '{artist:nobody}', facts)).toThrow('names no artist');
		expect(() => fillLede('whitney', '{artist:alexander-calder}', facts)).toThrow('is 0 in this room');
	});
});
