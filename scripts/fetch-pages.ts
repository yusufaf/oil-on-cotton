// Saves pages fetched through Crawler (signed, robots-checked, spaced), to build parser fixtures from.
// Saves whole pages (copy and image URLs included) outside the repo; trim them before anything goes
// into test/fixtures.
// Usage: node scripts/fetch-pages.ts --out <dir> <url>...
// Only fetches shops whose terms verdict in data/museums.yaml is listed or listed-noncommercial.
// Needs WEB_BOT_AUTH_KEY; BOT_SIGNATURE_AGENT overrides the key directory origin.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { signerFromJWK } from 'web-bot-auth/crypto';
import { parse } from 'yaml';
import { jwkFromSeed } from '../bot/key.ts';
import { Crawler, RobotsDisallowedError } from '../ingest/crawler.ts';
import { museumSchema } from '../src/lib/museums.ts';

const { values, positionals: urls } = parseArgs({ options: { out: { type: 'string' } }, allowPositionals: true });

function fail(message: string): never {
	console.error(message);
	process.exit(2);
}

const out = values.out;
if (!out) fail('--out <dir> is required');
if (urls.length === 0) fail('give at least one URL');
const seed = process.env.WEB_BOT_AUTH_KEY;
if (!seed) fail('WEB_BOT_AUTH_KEY is not set. The crawler never sends unsigned requests.');

const root = fileURLToPath(new URL('..', import.meta.url));
const rel = relative(root, resolve(out));
if (!(rel.startsWith('..') || isAbsolute(rel) || rel.split(sep)[0] === '.git')) {
	fail('--out must be outside the repo or under .git/: raw shop pages hold copy and images');
}

const listed = new Set(
	museumSchema
		.array()
		.parse(parse(readFileSync(join(root, 'data/museums.yaml'), 'utf8')))
		.filter((m) => m.terms.verdict === 'listed' || m.terms.verdict === 'listed-noncommercial')
		.map((m) => new URL(m.storeUrl).origin),
);
for (const url of urls) {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		fail(`${url}: not an absolute URL`);
	}
	if (!listed.has(parsed.origin)) fail(`${url}: not a shop with a listed terms verdict`);
	// Shop pages only: never a platform API or product JSON endpoint (AGENTS.md).
	if (/\.(json|js)$|\/api\/|graphql/i.test(parsed.pathname)) fail(`${url}: an API or JSON endpoint, not a page`);
}

mkdirSync(out, { recursive: true });
const crawler = new Crawler({
	signer: await signerFromJWK(jwkFromSeed(seed)),
	signatureAgent: process.env.BOT_SIGNATURE_AGENT || 'https://bot.oiloncotton.com',
});

// Crawler spaces requests within one process only, so keep back-to-back runs a second apart.
await new Promise((done) => setTimeout(done, 1000));

for (const [index, url] of urls.entries()) {
	try {
		const page = await crawler.get(url);
		const final = new URL(page.url);
		const slug = (final.pathname + final.search).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
		const ext = final.pathname.endsWith('.txt') ? 'txt' : final.pathname.endsWith('.xml') ? 'xml' : 'html';
		const file = join(out, `${String(index).padStart(2, '0')}-${page.status}-${slug || 'home'}.${ext}`);
		writeFileSync(file, page.body);
		console.log(`${page.status} ${page.url} -> ${file}`);
	} catch (error) {
		console.error(`${url}: ${error instanceof Error ? error.message : error}`);
		if (!(error instanceof RobotsDisallowedError)) process.exit(1);
	}
}
