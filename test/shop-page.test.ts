import { describe, expect, it } from 'vitest';
import { isShopPage } from '../scripts/shop-page';

const allowed = (path: string) => isShopPage(new URL(path, 'https://shop.example'));

describe('isShopPage', () => {
	it('allows storefront pages, robots.txt and the sitemap', () => {
		for (const path of [
			'/',
			'/robots.txt',
			'/sitemap.xml',
			'/products/met-logo-tee',
			'/collections/apparel?page=2',
			'/products/tee?country=GB',
			'/collections/search',
			'/clothing-accessories/all-clothing-accessories?p=4',
			'/met-logo-tee-metlogounisextee',
			'/about-us.html',
			'/About.HTML',
			'/met-tote-12.5-inch.html',
		]) {
			expect(allowed(path), path).toBe(true);
		}
	});

	it('refuses API and JSON endpoints, however they are spelled', () => {
		for (const path of [
			'/products.json',
			'/products.json/',
			'/products%2Ejson',
			'/products.json.html',
			'/products/tee.js',
			'/cart.js',
			'/cart/add.js',
			'/api/2024-01/graphql',
			'/api',
			'/apis/products',
			'/api-v2/products',
			'/api%2Fmcp',
			'/foo%2Fgraphql',
			'/graphql',
			'/graphql-proxy',
			'/rest/V1/store/storeViews',
			'/catalogsearch/result',
			'/ajax/cart',
			'/apps/proxy',
			'/.well-known/mcp',
			'/recommendations/products?product_id=1',
			'/search/suggest?q=tee',
			'/collections/all?view=json',
			'/products/tee?country=json',
			'/products/tee?sections=main',
			'/collections/apparel?p=2&product_list_order=price',
			'/collections/apparel?p=two',
			'/robots.txt?x=1',
			'/sitemap_products_1.xml',
			'/products/%E0%A4%A',
			'/en/api/mcp',
			'/default/rest/V1/store/storeViews',
			'/store/graphql',
			'/soap/default',
			'/products%252Ejson',
			'/data.json.html',
		]) {
			expect(allowed(path), path).toBe(false);
		}
	});
});
