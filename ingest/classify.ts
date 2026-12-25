import { GARMENT_NOUNS, type Garment } from '../src/lib/garment-nouns.ts';

// `undefined` marks things that are not clothing. A set or pack that ends a name is a bundle
// ("Necktie and Pocket Square Gift Set"), not one garment, except a pajama set.
export const KINDS: [Garment | undefined, RegExp][] = [
	...GARMENT_NOUNS,
	[
		undefined,
		/\b(key ?chain|keyring|pin|patch|magnet|ornament|tote|bag|pouch|backpack|mug|book|candle|card|puzzle|toy|plush|crown|umbrella|wallet|earring|necklace|bracelet|brooch|sunglasses|set|pack|clip|bar|kit)(e?s)?\b/gi,
	],
];

// A count of pieces makes a bundle wherever it sits: "3-Pack Crew Socks", "Set of 2 Bandanas".
const COUNTED = /\b((\d+|two|three|four|five|six)[- ]?(pack|pk)s?|(pack|set|box) of (\d+|two|three|four|five|six))\b/i;

// Clothing for pets is not clothing: "Pet T-Shirt", "Dog Bandana". Only a word right before the
// garment makes it a pet's; a dog or cat elsewhere is a print ("Keith Haring Dog T-shirt").
function forPets(before: string, noun: string): boolean {
	return /\bpet $/i.test(before) || (/\bdog $/i.test(before) && /^bandanas?$/i.test(noun));
}

// The noun that ends a product name says what it is: "Hat Pin" is a pin, "Pin Stripe Hat" a hat.
// Shops' names can hold doubled or non-breaking spaces; the patterns expect single spaces.
export function garmentOf(rawName: string): Garment | undefined {
	const name = rawName.replace(/\s+/g, ' ');
	if (COUNTED.test(name)) return undefined;
	let best: { kind: Garment | undefined; start: number; end: number; noun: string } | undefined;
	for (const [kind, pattern] of KINDS) {
		for (const match of name.matchAll(pattern)) {
			const end = match.index + match[0].length;
			if (!best || end > best.end) best = { kind, start: match.index, end, noun: match[0] };
		}
	}
	if (best && forPets(name.slice(0, best.start), best.noun)) return undefined;
	return best?.kind;
}
