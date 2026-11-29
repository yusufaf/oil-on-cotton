// HTML helpers shared by the shop page readers.

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
		if (entity[0] === '#') {
			const code = entity[1] === 'x' || entity[1] === 'X' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
			return Number.isInteger(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match;
		}
		return ENTITIES[entity.toLowerCase()] ?? match;
	});
}

export function attribute(tag: string, name: string): string | undefined {
	const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
	return match ? decodeEntities(match[1] ?? match[2] ?? '') : undefined;
}

export function scripts(html: string, type: string): unknown[] {
	const found: unknown[] = [];
	for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
		if (attribute(`<script${attrs}>`, 'type')?.toLowerCase() !== type) continue;
		try {
			found.push(JSON.parse(body));
		} catch {
			// Themes sometimes ship broken JSON; skip it.
		}
	}
	return found;
}

// Pages can carry malformed links; one bad link should cost that link, not the crawl.
export function tryUrl(href: string, base: string): URL | undefined {
	try {
		return new URL(href, base);
	} catch {
		return undefined;
	}
}

export function tryDecode(component: string): string | undefined {
	try {
		return decodeURIComponent(component);
	} catch {
		return undefined;
	}
}
