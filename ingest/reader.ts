// What every shop's page reader gives the crawl: a listing's product handles, and one product's facts.

export class ParseError extends Error {}
// The shop is showing another market's prices: every page would be wrong, so the shop's crawl stops.
export class MarketError extends Error {}

export interface Variant {
	id: number;
	options: string[];
	price: number;
	compareAt?: number;
	// Undefined when the page doesn't say.
	available?: boolean;
}

export interface ProductPage {
	id: number;
	name: string;
	productType?: string;
	tags?: string[];
	variants: Variant[];
	// The market the page's prices are for, as the page states it.
	currency?: string;
	country?: string;
}

export interface Listing {
	handles: string[];
	next?: string;
}

export interface Reader {
	// The first page of a listing named in museums.yaml apparelCollections.
	listingUrl(origin: string, collection: string): string;
	parseListing(html: string, pageUrl: string): Listing;
	productUrl(origin: string, handle: string): string;
	// The handle a product page's final URL names, after redirects.
	handleOf(url: URL): string;
	parseProduct(html: string, handle: string): ProductPage;
}
