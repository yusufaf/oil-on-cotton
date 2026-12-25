import { z } from 'astro/zod';

export const automation = z.enum(['auto', 'manual', 'pending', 'excluded']);

export const currencies = z.enum(['USD', 'GBP', 'EUR']);

export type Currency = z.infer<typeof currencies>;

export const termsVerdict = z.enum(['listed', 'listed-noncommercial', 'excluded', 'unread']);

export const museumSchema = z.object({
	id: z.string().regex(/^[a-z0-9-]+$/),
	shop: z.string(),
	museum: z.string(),
	storeUrl: z.url(),
	platform: z.enum(['shopify', 'magento', 'other']),
	// The currency its prices are listed in. The crawl stops at a page in any other.
	currency: currencies,
	// The shopper's country to read prices for (Shopify's country link parameter). A shop abroad can
	// answer a US visitor in its own currency with the tax taken off, so one is pinned:
	// normally its own, or another when only that one gets English names.
	country: z
		.string()
		.regex(/^[A-Z]{2}$/)
		.optional(),
	automation,
	affiliate: z.enum(['none', 'never']),
	apparelCollections: z.array(z.string()).default([]),
	terms: z.object({
		mainUrl: z.url().optional(),
		shopUrl: z.url().optional(),
		reviewedAt: z.iso.date(),
		verdict: termsVerdict,
		clause: z.string().optional(),
	}),
	wall: z.object({
		name: z.string(),
		hex: z.string().regex(/^#[0-9A-F]{6}$/),
		source: z.literal('munsell-hamly-1949'),
		munsell: z.string(),
		deltaE: z.number().nonnegative(),
		// Light text on the wall; red walls take the warm white (DESIGN.md, Colors).
		text: z.enum(['on-wall', 'on-wall-warm']).default('on-wall'),
	}),
});

export type Museum = z.infer<typeof museumSchema>;

// One entry per Ridgway name in data/ridgway.yaml: Hamly's notation and two plate scans.
export const ridgwaySchema = z.object({
	name: z.string(),
	munsell: z.string(),
	hamly: z.object({
		page: z.number().int().min(592).max(599),
		plate: z.string().regex(/^[IVXL]+$/),
	}),
	scans: z
		.array(
			z.object({
				at: z.enum(['shi', 'bhl']),
				image: z.url(),
				box: z.tuple([z.number().int(), z.number().int(), z.number().int().positive(), z.number().int().positive()]),
				hex: z.string().regex(/^#[0-9A-F]{6}$/),
				deltaE: z.number().nonnegative(),
			}),
		)
		.length(2),
});

export type RidgwayColour = z.infer<typeof ridgwaySchema>;

export function relativeLuminance(hex: string): number {
	const channel = (i: number) => {
		const c = parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function isOpen(m: Museum): boolean {
	return m.automation === 'auto' || m.automation === 'manual';
}

// A shop or museum name after "the" in running text, for names that already start with it (The Met Store).
export function theName(name: string): string {
	return /^the\s/i.test(name) ? name : `the ${name}`;
}
