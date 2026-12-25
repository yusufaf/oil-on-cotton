import type { CatalogItem } from './catalog.ts';
import { isOpen, type Museum } from './museums.ts';
import { roomMuseums } from './room.ts';

export interface HomeRoom {
	museum: Museum;
	count: number;
	linked: boolean;
}

export interface Hall {
	open: HomeRoom[];
}

// The shops the hall shows: open ones in input order, linked when they have a room page. A shop
// under terms review is not drawn, and a removed shop is left out.
export function homeRooms(museums: Museum[], items: CatalogItem[], removed: Set<string>): Hall {
	const built = new Set(roomMuseums(museums, items).map((m) => m.id));
	return {
		open: museums
			.filter((m) => isOpen(m) && !removed.has(m.id))
			.map((m) => ({
				museum: m,
				count: items.filter((i) => i.museum === m.id).length,
				linked: built.has(m.id),
			})),
	};
}

export function roomMeta(room: HomeRoom): string {
	return `${room.linked ? `${room.count} pieces · ` : ''}Walls: ${room.museum.wall.name}`;
}

export type SizeClass = 'L' | 'M' | 'S';

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Slot extends Box {
	holds: string;
	size: SizeClass;
}

// DESIGN.md, Floor plan: a fixed layout, in CSS px. Each slot names the shop it holds, so the
// weekly data never moves a room.
export const OUTER_WALL = 14;
export const INNER_WALL = 6;

export interface Storey {
	// Drawn above the storey. The ground floor needs none.
	caption?: string;
	w: number;
	h: number;
	slots: Slot[];
	doors: Box[];
	// The way in from the street, on the ground floor only.
	entrance?: Box;
	stairs: Box;
	labels: { text: string; box: Box }[];
}

export const STOREYS: Storey[] = [
	{
		w: 1100,
		h: 560,
		slots: [
			{ holds: 'getty', size: 'L', x: 8, y: 8, w: 518, h: 318 },
			{ holds: 'whitney', size: 'M', x: 640, y: 8, w: 452, h: 318 },
			{ holds: 'lacma', size: 'S', x: 8, y: 320, w: 250, h: 232 },
			{ holds: 'met', size: 'S', x: 252, y: 320, w: 274, h: 232 },
			{ holds: 'moma', size: 'S', x: 640, y: 320, w: 240, h: 232 },
			{ holds: 'guggenheim', size: 'S', x: 874, y: 320, w: 218, h: 232 },
		],
		doors: [
			{ x: 520, y: 150, w: 6, h: 64 },
			{ x: 640, y: 150, w: 6, h: 64 },
			{ x: 520, y: 400, w: 6, h: 64 },
			{ x: 640, y: 400, w: 6, h: 64 },
			{ x: 252, y: 400, w: 6, h: 64 },
			{ x: 874, y: 400, w: 6, h: 64 },
			{ x: 300, y: 320, w: 64, h: 6 },
			{ x: 760, y: 320, w: 64, h: 6 },
		],
		entrance: { x: 548, y: 546, w: 72, h: 14 },
		stairs: { x: 553, y: 240, w: 60, h: 72 },
		labels: [
			{ text: 'Hall', box: { x: 532, y: 120, w: 102, h: 20 } },
			{ text: 'Stairs', box: { x: 532, y: 316, w: 102, h: 20 } },
			{ text: 'Entrance', box: { x: 532, y: 448, w: 102, h: 20 } },
		],
	},
	{
		caption: 'Upstairs: shops outside the United States',
		w: 648,
		h: 334,
		slots: [{ holds: 'ashmolean', size: 'L', x: 8, y: 8, w: 518, h: 318 }],
		doors: [{ x: 520, y: 100, w: 6, h: 64 }],
		// Directly above the ground floor's.
		stairs: { x: 553, y: 240, w: 60, h: 72 },
		labels: [{ text: 'Stairs', box: { x: 532, y: 212, w: 102, h: 20 } }],
	},
];

export const SLOTS: Slot[] = STOREYS.flatMap((s) => s.slots);

export type Placed =
	| { kind: 'room'; slot: Slot; room: HomeRoom }
	| { kind: 'shop'; slot: Slot; room: HomeRoom }
	| { kind: 'empty'; slot: Slot };

// One entry per slot, in SLOTS order. A removed shop leaves its room empty, so the shop is
// never named. Only a museums.yaml change can open a shop the plan has no room for.
export function placeRooms(hall: Hall): Placed[] {
	const missing = hall.open.filter((r) => !SLOTS.some((s) => s.holds === r.museum.id)).map((r) => r.museum.id);
	if (missing.length > 0)
		throw new Error(`The floor plan has no room for: ${missing.join(', ')}. Draw one in STOREYS in src/lib/plan.ts.`);
	const open = new Map(hall.open.map((r) => [r.museum.id, r]));
	return SLOTS.map((slot): Placed => {
		const room = open.get(slot.holds);
		if (!room) return { kind: 'empty', slot };
		return room.linked ? { kind: 'room', slot, room } : { kind: 'shop', slot, room };
	});
}

// The open shops in the order the plan draws them, for the list under it.
export function planOrder(placed: Placed[]): HomeRoom[] {
	return placed.flatMap((p) => (p.kind === 'room' || p.kind === 'shop' ? [p.room] : []));
}

export interface PlacedStorey extends Storey {
	placed: Placed[];
	// Every shop on it was taken down.
	vacant: boolean;
}

export function byStorey(placed: Placed[]): PlacedStorey[] {
	return STOREYS.map((storey) => {
		const own = placed.filter((p) => storey.slots.includes(p.slot));
		return { ...storey, placed: own, vacant: own.every((p) => p.kind === 'empty') };
	});
}
