import type { garments } from './catalog.ts';

export type Garment = (typeof garments)[number];

// The garment nouns in product names, read by both the classifier (ingest/classify.ts) and the
// "(kids)" label (kids.ts). Earlier entries win when two patterns end at the same place: "hooded
// sweatshirt" is a hoodie, "t-shirt" is a tee, not a shirt, and a knitted crewneck is a sweater,
// not a sweatshirt.
export const GARMENT_NOUNS: [Garment, RegExp][] = [
	['hoodie', /\b(hoodie|hoody|hooded (sweatshirt|pullover))\b/gi],
	// A pajama set is one garment, however it is spelt out: "Flannel Pajama Shorts Set".
	['sleepwear', /\b(pajamas?|pyjamas?|pjs?)( ((shirt|top|tee|t-shirt|pant|trouser|short|bottom)s?|&|and))* sets?\b/gi],
	// Its parts can follow without a "set": "Pajama Shirt & Pants" is not trousers.
	['sleepwear', /\b(pajamas?|pyjamas?|pjs?)( ((shirt|top|tee|t-shirt|pant|trouser|short|bottom)s?|&|and))* (pant|trouser|bottom)s?\b/gi],
	['sleepwear', /\b((pajamas?|pyjamas?|pjs)( (set|shirt|top|tee|t-shirt|pants|shorts))?|pj (set|shirt|top|tee|t-shirt|pants|shorts))s?\b/gi],
	['top', /\b(tank top|camisole|crop top)s?\b/gi],
	['tee', /\b(t-?shirt|tee|long ?sleeve)s?\b/gi],
	['sweater', /\b(sweater|cardigan|jumper|knit(ted)?\b[\w ]*?\b(crewneck|crew neck|pullover))s?\b/gi],
	['sweatshirt', /\b(sweatshirt|crewneck|crew neck|quarter-zip|pullover)s?\b/gi],
	['jacket', /\b(jacket|coat|vest|waistcoat|gilet|anorak|kimono|robe|dressing gown)s?\b/gi],
	['dress', /\b(dress|dresses|skirt)s?\b/gi],
	['trousers', /\b(trousers|(?<!smarty )(sweat)?pants|leggings|joggers|jeans|(jogging|tracksuit) bottoms)\b/gi],
	['shirt', /\b(shirt|button-?down|blouse|polo)s?\b/gi],
	['hat', /\b(hat|cap|beanie|beret|visor)s?\b/gi],
	['scarf', /\b(scarf|scarves|bandana|shawl|neckerchief|kerchief)s?\b/gi],
	// Not the ones hung up at Christmas.
	['socks', /\b(socks?|(?<!\b(christmas|xmas|holiday)\b.*)stockings(?!.*\b(christmas|xmas|holiday)\b))\b/gi],
	// Not hair ties, and not tie-dye.
	['tie', /(?<!hair )\b(tie|necktie|bow tie)s?\b(?![- ]?dye)/gi],
	['gloves', /(?<!(oven|garden|gardening) )\b(gloves?|mittens?)\b/gi],
	['onesie', /\b(onesies?)\b/gi],
];
