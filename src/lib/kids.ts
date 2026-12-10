import { GARMENT_NOUNS } from './garment-nouns.ts';

// Any mention of children in a name. Ingest uses it to read bare numbers as kids' sizes.
// "Baby Blue" is a colour, not an age.
export const CHILDRENS =
	/\b(kids?|kid['’]s|youth|baby(?! (blue|pink|yellow|green))|babies|toddlers?|infants?|child|children(['’]?s)?)\b/i;

// Stricter: the name says the piece itself is for children, because the children's word opens
// the name or sits right before the garment ("Kids Socks", "Youth T-Shirt"). "Socks That Support
// Youth Sports" and "Sweet Dreams, Baby! Baseball Hat" are adult pieces.
const CHILDREN_WORD = String.raw`(kids?|kid['’]s|youth|baby(?! (blue|pink|yellow|green))|toddlers?|infants?|children['’]?s?)`;
// Every noun the classifier knows, and a bare "top", which it does not: "Kids Top Hat".
const GARMENT_WORD = String.raw`(${GARMENT_NOUNS.map(([, pattern]) => pattern.source).join('|')}|tops?\b)`;
const FOR_CHILDREN = new RegExp(String.raw`^${CHILDREN_WORD}\b|\b${CHILDREN_WORD}\s+${GARMENT_WORD}`, 'i');

// Size labels as ingest/sizes.ts writes them: "Kids 8", "Youth S", "Toddler M", "2T", "6M",
// "6-12 months", "4Y".
const CHILD_SIZE = /^((kids|youth|toddler) .+|\d{1,2}(\s*-\s*\d{1,2})?\s*(t|m|mo|months|y|yrs|years))$/i;

export function isChildSize(label: string): boolean {
	return CHILD_SIZE.test(label.trim());
}

export function isForChildren(name: string, sizes: { label: string }[]): boolean {
	const sized = sizes.filter((s) => s.label !== 'One size');
	// Shops' names can hold doubled or non-breaking spaces; the patterns expect single spaces.
	return FOR_CHILDREN.test(name.replace(/\s+/g, ' ')) || (sized.length > 0 && sized.every((s) => isChildSize(s.label)));
}
