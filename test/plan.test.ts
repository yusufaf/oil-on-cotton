import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import type { CatalogItem } from '../src/lib/catalog';
import { museumSchema, type Museum } from '../src/lib/museums';
import {
	INNER_WALL,
	OUTER_WALL,
	STOREYS,
	homeRooms,
	byStorey,
	placeRooms,
	planOrder,
	roomMeta,
	type Box,
	type Hall,
} from '../src/lib/plan';
import { readRemovals, removedMuseums, visible } from '../src/lib/removals';

const museum = (id: string, automation: Museum['automation'], name = `${id} museum`): Museum =>
	({
		id,
		automation,
		shop: `${id} shop`,
		museum: name,
		wall: { name: `${id} wall`, hex: '#40424E', source: 'munsell-hamly-1949', munsell: '6.5PB 2.8/1.5', deltaE: 0.5, text: 'on-wall' },
	}) as Museum;

const pieces = (id: string, n: number) =>
	[...Array(n)].map((_, i) => ({ id: `${id}:${i}`, museum: id }) as CatalogItem);

const ids = (rooms: { museum: Museum }[]) => rooms.map((r) => r.museum.id);

const fullHall = (): Hall =>
	homeRooms(
		[museum('getty', 'auto'), museum('whitney', 'auto'), museum('lacma', 'auto'), museum('met', 'manual'), museum('moma', 'manual'), museum('guggenheim', 'auto'), museum('brooklyn', 'pending'), museum('ashmolean', 'auto')],
		[...pieces('getty', 9), ...pieces('whitney', 9), ...pieces('lacma', 9)],
		new Set(),
	);

describe('homeRooms', () => {
	it('lists open shops in input order and links only built rooms', () => {
		const hall = homeRooms(
			[museum('whitney', 'auto'), museum('lacma', 'auto'), museum('met', 'manual')],
			[...pieces('whitney', 8), ...pieces('lacma', 3)],
			new Set(),
		);
		expect(hall.open.map((r) => [r.museum.id, r.count, r.linked])).toEqual([
			['whitney', 8, true],
			['lacma', 3, false],
			['met', 0, false],
		]);
	});

	it('leaves pending and excluded shops off the plan', () => {
		const hall = homeRooms([museum('getty', 'auto'), museum('brooklyn', 'pending'), museum('aic', 'excluded')], [], new Set());
		expect(ids(hall.open)).toEqual(['getty']);
		expect(Object.keys(hall)).toEqual(['open']);
	});

	it('leaves removed shops out of the open list', () => {
		const hall = homeRooms([museum('getty', 'auto'), museum('lacma', 'auto')], pieces('getty', 8), new Set(['lacma']));
		expect(ids(hall.open)).toEqual(['getty']);
	});
});

describe('room copy', () => {
	it('states the count and the wall, or only the wall without a room', () => {
		const [getty, met] = homeRooms([museum('getty', 'auto'), museum('met', 'manual')], pieces('getty', 92), new Set()).open;
		expect(roomMeta(getty)).toBe('92 pieces · Walls: getty wall');
		expect(roomMeta(met)).toBe('Walls: met wall');
	});
});

describe('placeRooms', () => {
	it('fills each slot with its shop', () => {
		expect(placeRooms(fullHall()).map((p) => [p.slot.holds, p.kind])).toEqual([
			['getty', 'room'],
			['whitney', 'room'],
			['lacma', 'room'],
			['met', 'shop'],
			['moma', 'shop'],
			['guggenheim', 'shop'],
			['ashmolean', 'shop'],
		]);
	});

	it("leaves a removed shop's slot empty", () => {
		const hall = fullHall();
		hall.open = hall.open.filter((r) => r.museum.id !== 'lacma');
		const lacma = placeRooms(hall).find((p) => p.slot.holds === 'lacma')!;
		expect(lacma).toEqual({ kind: 'empty', slot: lacma.slot });
	});

	it('refuses an open shop that has no room on the plan', () => {
		const hall = fullHall();
		hall.open.push({ museum: museum('brooklyn', 'auto'), count: 0, linked: false });
		expect(() => placeRooms(hall)).toThrow(/no room for: brooklyn/);
	});

	it('lists placed shops in plan order, skipping empty slots', () => {
		const hall = fullHall();
		hall.open.reverse();
		hall.open = hall.open.filter((r) => r.museum.id !== 'met');
		expect(ids(planOrder(placeRooms(hall)))).toEqual(['getty', 'whitney', 'lacma', 'moma', 'guggenheim', 'ashmolean']);
	});

	it('places every open shop in the real data exactly once', () => {
		const museums = museumSchema.array().parse(parse(readFileSync('data/museums.yaml', 'utf8')));
		const removals = readRemovals();
		const items = visible(JSON.parse(readFileSync('data/catalog.json', 'utf8')) as CatalogItem[], removals);
		const hall = homeRooms(museums, items, removedMuseums(removals));
		const placed = ids(planOrder(placeRooms(hall)));
		expect(new Set(placed).size).toBe(placed.length);
		expect([...placed].sort()).toEqual(ids(hall.open).sort());
	});
});

describe.each(STOREYS.map((s, i) => [i, s] as const))('floor plan geometry, storey %i', (_, storey) => {
	const inside = (b: Box, outer: Box) => b.x >= outer.x && b.y >= outer.y && b.x + b.w <= outer.x + outer.w && b.y + b.h <= outer.y + outer.h;
	const shell: Box = { x: 0, y: 0, w: storey.w, h: storey.h };
	const interior: Box = { x: OUTER_WALL, y: OUTER_WALL, w: storey.w - 2 * OUTER_WALL, h: storey.h - 2 * OUTER_WALL };
	const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
	const meet = (a: Box, b: Box) => Math.min(overlap(a.x, a.x + a.w, b.x, b.x + b.w), overlap(a.y, a.y + a.h, b.y, b.y + b.h));

	it('draws rooms at DESIGN.md sizes inside the shell', () => {
		for (const slot of storey.slots) {
			if (slot.size === 'L') expect([slot.w, slot.h]).toEqual([518, 318]);
			if (slot.size === 'M') expect([slot.w, slot.h]).toEqual([452, 318]);
			if (slot.size === 'S') {
				expect(slot.h).toBe(232);
				expect(slot.w).toBeGreaterThanOrEqual(218);
				expect(slot.w).toBeLessThanOrEqual(274);
			}
			const margin = OUTER_WALL - INNER_WALL;
			expect(inside(slot, { x: margin, y: margin, w: storey.w - 2 * margin, h: storey.h - 2 * margin })).toBe(true);
		}
	});

	it('meets rooms only along a shared wall', () => {
		for (const [i, a] of storey.slots.entries()) {
			for (const b of storey.slots.slice(i + 1)) expect(meet(a, b), `${a.holds} and ${b.holds}`).toBeLessThanOrEqual(INNER_WALL);
		}
	});

	it('cuts every doorway through a wall', () => {
		const bands = (s: Box): Box[] => [
			{ x: s.x, y: s.y, w: INNER_WALL, h: s.h },
			{ x: s.x + s.w - INNER_WALL, y: s.y, w: INNER_WALL, h: s.h },
			{ x: s.x, y: s.y, w: s.w, h: INNER_WALL },
			{ x: s.x, y: s.y + s.h - INNER_WALL, w: s.w, h: INNER_WALL },
		];
		for (const door of storey.doors) {
			expect(storey.slots.some((s) => bands(s).some((band) => inside(door, band))), JSON.stringify(door)).toBe(true);
		}
		if (storey.entrance) expect(inside(storey.entrance, { ...shell, y: storey.h - OUTER_WALL, h: OUTER_WALL })).toBe(true);
	});

	it('stands the stairs and the labels in the hall, clear of the rooms and each other', () => {
		const drawn = [storey.stairs, ...storey.labels.map((l) => l.box)];
		for (const [i, b] of drawn.entries()) {
			expect(inside(b, interior)).toBe(true);
			for (const other of [...storey.slots, ...drawn.slice(i + 1)]) expect(meet(b, other), JSON.stringify(b)).toBe(0);
		}
	});
});

describe('storeys', () => {
	it('puts shops in the United States downstairs and the rest upstairs', () => {
		const museums = museumSchema.array().parse(parse(readFileSync('data/museums.yaml', 'utf8')));
		for (const [i, storey] of STOREYS.entries()) {
			for (const { holds } of storey.slots) {
				const abroad = (museums.find((m) => m.id === holds)!.country ?? 'US') !== 'US';
				expect(abroad, holds).toBe(i > 0);
			}
		}
	});

	it('marks a storey vacant once its every shop is taken down', () => {
		const hall = fullHall();
		expect(byStorey(placeRooms(hall)).map((s) => s.vacant)).toEqual([false, false]);
		hall.open = hall.open.filter((r) => r.museum.id !== 'ashmolean' && r.museum.id !== 'lacma');
		expect(byStorey(placeRooms(hall)).map((s) => s.vacant)).toEqual([false, true]);
	});

	it('has one entrance, and the stairs of every storey in line', () => {
		expect(STOREYS.filter((s) => s.entrance)).toEqual([STOREYS[0]]);
		for (const s of STOREYS) expect(s.stairs).toEqual(STOREYS[0].stairs);
	});
});
