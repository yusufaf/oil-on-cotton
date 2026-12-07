import type { garments } from '../src/lib/catalog.ts';

export type Garment = (typeof garments)[number];

// Earlier entries win when two patterns end at the same place: "hooded sweatshirt" is a hoodie,
// "t-shirt" is a tee, not a shirt, and a knitted crewneck is a sweater, not a sweatshirt.
// `undefined` marks things that are not clothing. A set or pack that ends a name is a bundle
// ("Necktie and Pocket Square Gift Set"), not one garment, except a pajama set.
const KINDS: [Garment | undefined, RegExp][] = [
	['hoodie', /\b(hoodie|hoody|hooded (sweatshirt|pullover))\b/gi],
	// A pajama set is one garment, however it is spelt out: "Flannel Pajama Shorts Set".
	['sleepwear', /\b(pajamas?|pyjamas?|pjs?)( ((shirt|top|tee|t-shirt|pant|short|bottom)s?|&|and))* sets?\b/gi],
	['sleepwear', /\b((pajamas?|pyjamas?|pjs)( (set|shirt|top|tee|t-shirt|pants|shorts))?|pj (set|shirt|top|tee|t-shirt|pants|shorts))s?\b/gi],
	['top', /\b(tank top|camisole|crop top)s?\b/gi],
	['tee', /\b(t-?shirt|tee|long ?sleeve)s?\b/gi],
	['sweater', /\b(sweater|cardigan|jumper|knit(ted)?\b[\w ]*?\b(crewneck|crew neck|pullover))s?\b/gi],
	['sweatshirt', /\b(sweatshirt|crewneck|crew neck|quarter-zip|pullover)s?\b/gi],
	['jacket', /\b(jacket|coat|vest|kimono|robe)s?\b/gi],
	['dress', /\b(dress|dresses|skirt)s?\b/gi],
	['shirt', /\b(shirt|button-?down|blouse|polo)s?\b/gi],
	['hat', /\b(hat|cap|beanie|visor)s?\b/gi],
	['scarf', /\b(scarf|scarves|bandana|shawl|neckerchief|kerchief)s?\b/gi],
	['socks', /\b(sock|socks)\b/gi],
	// Not hair ties, and not tie-dye.
	['tie', /(?<!hair )\b(tie|necktie|bow tie)s?\b(?![- ]?dye)/gi],
	['gloves', /(?<!(oven|garden|gardening) )\b(gloves?|mittens?)\b/gi],
	['onesie', /\b(onesies?)\b/gi],
	[
		undefined,
		/\b(key ?chain|keyring|pin|patch|magnet|ornament|tote|bag|pouch|backpack|mug|book|card|puzzle|toy|plush|crown|umbrella|wallet|earring|necklace|bracelet|brooch|sunglasses|set|pack|clip|bar|kit)(e?s)?\b/gi,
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
