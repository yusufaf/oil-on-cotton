import { describe, expect, it } from 'vitest';
import { KINDS } from '../ingest/classify';
import { isForChildren } from '../src/lib/kids';

// Letter sizes say nothing about age, so only the name can make these pieces for children.
const sizes = [{ label: 'S' }, { label: 'M' }];

describe('isForChildren, by name', () => {
	it.each([
		'Art Lover Youth Hooded Sweatshirt',
		'Art Lover Youth Hooded  Sweatshirt',
		'Haring Kids Bandana',
		'Calder Youth Polo Shirt',
		'Monet Kids Mittens',
		'Calder Kids Top Hat',
	])('%s is for children', (name) => {
		expect(isForChildren(name, sizes)).toBe(true);
	});

	it.each(['Socks That Support Youth Sports', 'Johnson Three Children Silk Neckerchief'])('%s is for adults', (name) => {
		expect(isForChildren(name, sizes)).toBe(false);
	});
});

// Spells out the nouns a pattern accepts: its literal words, alone or up to three together
// ("bow tie", "t-shirt").
function nounsOf(pattern: RegExp): string[] {
	const words = [...new Set(pattern.source.replace(/\\\w/g, ' ').match(/[a-z]+/g) ?? [])];
	const extend = (nouns: string[]) =>
		nouns.flatMap((a) => words.flatMap((b) => ['', ' ', '-'].map((join) => a + join + b)));
	const pairs = extend(words);
	const whole = new RegExp(`^(?:${pattern.source})$`, 'i');
	return [...new Set([...words, ...pairs, ...extend(pairs)])].filter((noun) => whole.test(noun));
}

describe('isForChildren, on every garment noun the classifier knows', () => {
	const garments = KINDS.filter(([kind]) => kind !== undefined);

	it.each(garments)('%s: %s', (_kind, pattern) => {
		const nouns = nounsOf(pattern);
		expect(nouns).not.toEqual([]);
		expect(nouns.filter((noun) => !isForChildren(`Calder Kids ${noun}`, sizes))).toEqual([]);
	});
});
