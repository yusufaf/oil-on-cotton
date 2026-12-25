import type { Variant } from './reader.ts';

const ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', 'One size'];

const ALIASES: Record<string, string> = {
	xxs: 'XXS',
	'xx-small': 'XXS',
	xs: 'XS',
	'x-small': 'XS',
	'extra small': 'XS',
	s: 'S',
	sm: 'S',
	small: 'S',
	m: 'M',
	md: 'M',
	med: 'M',
	medium: 'M',
	l: 'L',
	lg: 'L',
	large: 'L',
	xl: 'XL',
	'x-large': 'XL',
	'extra large': 'XL',
	xxl: '2XL',
	'2xl': '2XL',
	'xx-large': '2XL',
	'2x': '2XL',
	xxxl: '3XL',
	'3xl': '3XL',
	'xxx-large': '3XL',
	'3x': '3XL',
	'4xl': '4XL',
	'5xl': '5XL',
	os: 'One size',
	'o/s': 'One size',
	'one size': 'One size',
	'one size fits all': 'One size',
	'one size fits most': 'One size',
};

const PREFIX = /^(men'?s|women'?s|ladies'?|youth|kids?|toddler)\s+(.+)$/i;
const CHILD = /^(\d{1,2}T|\d{1,2}\s*-\s*\d{1,2}\s*(?:m|mo|months|y|yrs|years)|\d{1,2}\s*(?:m|mo|months|y|yrs|years))$/i;
// A dress or shoe size, or a span of them, that says whose numbering it uses: "UK 10", "EU 36-40".
const REGIONAL = /^(UK|EU|US)\s*(\d{1,2}(?:\.5)?)(?:\s*-\s*(\d{1,2}(?:\.5)?))?$/i;
// Socks are sold by a span of shoe sizes, often with no numbering named: "3.5-6.5".
const SHOE_SPAN = /^(\d{1,2}(?:\.5)?)\s*-\s*(\d{1,2}(?:\.5)?)$/;

// Bare numbers ("2", "10") are children's sizes only on children's clothing; elsewhere they
// could be sock or shoe sizes, so callers say which. A bare span is read only on socks.
export function normalizeSize(value: string, kids = false, socks = false): string | undefined {
	const cleaned = value
		.trim()
		.replace(/\s*[-–—]\s*(?=\d)/g, '-')
		.replace(/^size\s+/i, '')
		.replace(/^(adult|unisex)\s+/i, '');
	const key = cleaned.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
	if (ALIASES[key]) return ALIASES[key];
	const combined = key.match(/^([^/]+?)\s*\/\s*([^/]+)$/);
	if (combined && ALIASES[combined[1]] && ALIASES[combined[2]]) return `${ALIASES[combined[1]]}/${ALIASES[combined[2]]}`;
	if (kids && /^\d{1,2}$/.test(key)) return `Kids ${Number(key)}`;
	const prefixed = cleaned.match(PREFIX);
	if (prefixed) {
		const rest = prefixed[2].toLowerCase().replace(/\./g, '');
		if (/^(youth|kids?|toddler)$/i.test(prefixed[1]) && /^\d{1,2}$/.test(rest)) return `Kids ${Number(rest)}`;
		const inner = ALIASES[rest];
		if (inner) return `${prefixed[1][0].toUpperCase()}${prefixed[1].slice(1).toLowerCase()} ${inner}`;
	}
	if (CHILD.test(cleaned)) {
		return cleaned.replace(/\s+/g, ' ').toUpperCase().replace(/(MONTHS|YEARS|YRS)$/, (unit) => (unit === 'YRS' ? 'years' : unit.toLowerCase()));
	}
	const regional = cleaned.match(REGIONAL);
	if (regional) return `${regional[1].toUpperCase()} ${regional[2]}${regional[3] ? `-${regional[3]}` : ''}`;
	const span = socks ? cleaned.match(SHOE_SPAN) : null;
	if (span) return `${span[1]}-${span[2]}`;
	// Some shops write the colour and the size as one option: "Dark Olive / S", "FALL 42-45".
	// With a size on both sides of the slash there is no telling which is meant: "Women's S / Men's M".
	const pair = cleaned.match(/^(.+)\/\s+(.+)$/);
	if (pair) return normalizeSize(pair[1], kids, socks) ? undefined : normalizeSize(pair[2], kids, socks);
	return socks ? cleaned.match(/^\D+\s([34]\d-[34]\d)$/)?.[1] : undefined;
}

// Children's sizes, by age in years: 6-12 months, then 2T, then Kids 2, and so on.
function childAge(label: string): number | undefined {
	const months = label.match(/(\d+)\s*(M|MO|months)$/i);
	if (months) return Number(months[1]) / 12;
	const years = label.match(/^(\d+)(?:\s*-\s*\d+)?\s*(T|Y|YRS|YEARS)$/i);
	if (years) return Number(years[1]);
	const kids = label.match(/^Kids (\d+)$/);
	return kids ? Number(kids[1]) + 0.5 : undefined;
}

function rank(label: string): number {
	const age = childAge(label);
	if (age !== undefined) return ORDER.length * 2 + age;
	const numbered = label.match(/^(?:(?:UK|EU|US) )?(\d+(?:\.5)?)(?:-|$)/);
	if (numbered) return ORDER.length * 5 + Number(numbered[1]);
	const plain = ORDER.indexOf(label.split('/')[0]);
	// A combined size sits just after its first part: S, S/M, M.
	if (plain !== -1) return plain + (label.includes('/') ? 0.5 : 0);
	const prefixed = ORDER.indexOf(label.slice(label.indexOf(' ') + 1));
	return prefixed === -1 ? ORDER.length * 3 + 100 : ORDER.length + prefixed;
}

// One entry per size, available when any variant in that size is. Variants that differ only
// by colour or style collapse into "One size".
export function sizesOf(variants: Variant[], kids = false, socks = false): { label: string; available: boolean }[] {
	const sizes = new Map<string, boolean>();
	for (const variant of variants) {
		const label = variant.options.map((o) => normalizeSize(o, kids, socks)).find((s) => s !== undefined);
		if (label) sizes.set(label, (sizes.get(label) ?? false) || variant.available === true);
	}
	if (sizes.size === 0) return [{ label: 'One size', available: variants.some((v) => v.available === true) }];
	return [...sizes]
		.map(([label, available]) => ({ label, available }))
		.sort((a, b) => rank(a.label) - rank(b.label));
}
