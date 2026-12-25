import { describe, expect, it } from 'vitest';
import { garmentOf } from '../ingest/classify';
import { normalizeSize, sizesOf } from '../ingest/sizes';

describe('garmentOf', () => {
	it.each([
		['Whitney NY T-shirt', 'tee'],
		['Basquiat "New York/New Wave" Hoodie', 'hoodie'],
		['Hooded Sweatshirt', 'hoodie'],
		['Getty Crew Neck Sweatshirt', 'sweatshirt'],
		['Cathedral #2 Quarter-Zip Sherpa Pullover', 'sweatshirt'],
		['Laughing Cat Sweater', 'sweater'],
		['Chantilly Kakiemon Collection Scarf', 'scarf'],
		['Whitney Museum of American Art Hat', 'hat'],
		['Keith Haring Dog T-shirt', 'tee'],
		['Pin Stripe Hat', 'hat'],
		['Oxford Button-Down Shirt', 'shirt'],
		['Medieval Alphabet Tie', 'tie'],
		['Tie-Dye T-shirt', 'tee'],
		['Colorblock Knit Gloves', 'gloves'],
		['Keith Haring Radiant Baby Onesie', 'onesie'],
		['Getty Pride Tank top', 'top'],
		['Black Crop Top', 'top'],
		['Linen Tank Dress', 'dress'],
		['Knit Hoodie', 'hoodie'],
		['Fish Tank T-shirt', 'tee'],
		['Silk Camisole', 'top'],
		['Witte Marvelje Knitted Embroidery Crewneck - Cream', 'sweater'],
		['Merino Knit Pullover', 'sweater'],
		['Basquiat "Pez Dispenser" Crewneck', 'sweatshirt'],
		['Simple Rib Knit Beanie - Kelly/Stone Blue', 'hat'],
		['Van Gogh Irises Silk Neckerchief', 'scarf'],
		['Statue of Liberty Silk Neckerchiefs', 'scarf'],
		['Cotton Kerchief', 'scarf'],
		["William Morris Wild Tulip Women's Cotton Pajamas", 'sleepwear'],
		['Steinlen Cats PJs', 'sleepwear'],
		['Flannel Pyjamas', 'sleepwear'],
		['Striped Pajama Shirt', 'sleepwear'],
		['Kids Pajama Set', 'sleepwear'],
		['Gingham PJ Set', 'sleepwear'],
		['Cotton Pajama Shirt & Pants', 'sleepwear'],
		['Sunset Tee', 'tee'],
		['Set-in Sleeve Sweater', 'sweater'],
		['Jet Set Tee', 'tee'],
		['Upset Cat Hoodie', 'hoodie'],
		['Gift-Boxed Silk Scarf', 'scarf'],
		['Flannel Pajama Shorts Set', 'sleepwear'],
		['Pajama Top & Pants Set', 'sleepwear'],
		['Pajama Bottoms Set', 'sleepwear'],
		['PJs and T-shirt Set', 'sleepwear'],
		['Packable Rain Jacket', 'jacket'],
		['Rat Pack Tee', 'tee'],
		['Egyptian Cat Oversize Unisex Tee', 'tee'],
		['Purrquoise Cat Silk Scarf', 'scarf'],
		['Pet Sounds Tee', 'tee'],
		['Pajama  Set', 'sleepwear'],
		['Wide Leg Linen Trousers', 'trousers'],
		['Water Lilies Leggings', 'trousers'],
		['Fleece Joggers', 'trousers'],
		['Pajama Pants', 'sleepwear'],
		['Kids Pyjama Trousers', 'sleepwear'],
		['Cotton Pyjama Shirt and Trousers', 'sleepwear'],
		['Pyjama Shirt & Trousers Set', 'sleepwear'],
		['Logo Sweatpants', 'trousers'],
		['Jogging Bottoms', 'trousers'],
		['Two-tone beret', 'hat'],
		['Anorak Day RE-No Rain', 'jacket'],
		['Louisiana stockings – the four seasons', 'socks'],
		['Needlepoint Christmas Stockings', undefined],
		['Christmas Stocking', undefined],
		['Christmas Tree Stockings', undefined],
		['Velvet Stockings for Christmas', undefined],
		['Socks - Smarty Pants', 'socks'],
		['Quilted Gilet', 'jacket'],
		['Silk Waistcoat', 'jacket'],
		['Morris Dressing Gown', 'jacket'],
	])('%s is a %s', (name, garment) => {
		expect(garmentOf(name)).toBe(garment);
	});

	it.each([
		'Navy Miffy Keychain',
		'King Arthur Crown with Hood',
		'T-shirt Tote Bag',
		'Hat Pin',
		'Shark Tank Sticker Sheet',
		'Calder Chess Set',
		'Mug',
		'Van Gogh Irises Linen Apron',
		'Tie Clip',
		'Silk Tie Bar',
		'Hair Ties',
		'Tie-Dye Kit',
		'Rainbow Tie Dye',
		'Oven Glove',
		'Gardening Gloves',
		'Bodysuit',
		'Klee May Picture Silk Pocket Square',
		'Pocket Square Pin',
		'Linen Handkerchief',
		'Pajamas Tote Bag',
		'William Morris Marigold Motifs Printed Silk Necktie and Pocket Square Gift Set',
		"Museum Favorites Men's Gift-Boxed Sock Set",
		'Hat and Scarf Set',
		'Pajama Print Silk Necktie and Pocket Square Gift Set',
		'Pajamas Mug Set',
		'Socks 3-Pack',
		'Crew Sock 3 Pack',
		'3-Pack Crew Socks',
		'Pack of 3 Socks',
		'Set of 2 Bandanas',
		'Two-Pack Tees',
		'GRRRRRRRRRRR!! Pet T-Shirt',
		'Pet T-Shirt',
		'Pet Hooded Sweatshirt',
		'Pet Scarves',
		'Pet Pajama Set',
		'Dog Bandana',
		'Pet Tee',
		'Dog  Bandana',
		'Blue Jeans Candle',
	])(
		'%s is not clothing',
		(name) => {
			expect(garmentOf(name)).toBeUndefined();
		},
	);
});

describe('normalizeSize', () => {
	it.each([
		['SMALL', 'S'],
		['x-large', 'XL'],
		['XXL', '2XL'],
		['Adult M', 'M'],
		['Size L', 'L'],
		["Women's S", "Women's S"],
		['youth l', 'Youth L'],
		['One Size', 'One size'],
		['2T', '2T'],
		['6-12 Months', '6-12 months'],
		['3-4 Years', '3-4 years'],
		['3 – 4 yrs', '3-4 years'],
		['UK 4–7', 'UK 4-7'],
		['UK 10', 'UK 10'],
		['eu38', 'EU 38'],
		['UK 4 - 7.5', 'UK 4-7.5'],
	])('%s -> %s', (value, label) => {
		expect(normalizeSize(value)).toBe(label);
	});

	it.each(['BLACK', 'Default Title', 'Blue/White', '10', '3.5-6.5'])('%s is not a size', (value) => {
		expect(normalizeSize(value)).toBeUndefined();
	});

	it('reads combined sizes, and bare numbers only on children’s clothing', () => {
		expect(normalizeSize('S/M')).toBe('S/M');
		expect(normalizeSize('l/xl')).toBe('L/XL');
		expect(normalizeSize('S / M')).toBe('S/M');
		expect(normalizeSize('10', true)).toBe('Kids 10');
		expect(normalizeSize('Youth 10')).toBe('Kids 10');
		expect(normalizeSize('Kids 8')).toBe('Kids 8');
	});
});

it('reads a size written after a colour in the same option', () => {
	expect(normalizeSize('Dark Olive / S')).toBe('S');
	expect(normalizeSize('Blue w/pink print / XL')).toBe('XL');
	expect(normalizeSize('Off White C018/ XXL')).toBe('2XL');
	expect(normalizeSize('Navy Dot / Size 1 / S/M')).toBe('S/M');
	expect(normalizeSize('FALL 42-45', false, true)).toBe('42-45');
	expect(normalizeSize('FALL 42-45')).toBeUndefined();
	expect(normalizeSize('BLACK/ECRU')).toBeUndefined();
	expect(normalizeSize('Royal Blue / Red')).toBeUndefined();
	expect(normalizeSize("Women's S / Men's M")).toBeUndefined();
	expect(normalizeSize('S / M / L')).toBeUndefined();
	expect(normalizeSize('5 / 6', true)).toBeUndefined();
});

it('reads a bare span of shoe sizes only on socks', () => {
	expect(normalizeSize('3.5-6.5', false, true)).toBe('3.5-6.5');
	expect(normalizeSize('6.5 - 11', false, true)).toBe('6.5-11');
	expect(normalizeSize('Burgundy & Pink', false, true)).toBeUndefined();
});

describe('sizesOf', () => {
	const v = (options: string[], available?: boolean) => ({ id: 1, options, price: 100, available });

	it('merges colours into one size, available if any colour is, in size order', () => {
		expect(sizesOf([v(['XXL', 'Black'], true), v(['SMALL', 'Black'], false), v(['SMALL', 'White'], true), v(['M', 'Black'], false)])).toEqual([
			{ label: 'S', available: true },
			{ label: 'M', available: false },
			{ label: '2XL', available: true },
		]);
	});

	it('orders kids sizes numerically', () => {
		expect(sizesOf([v(['10', 'CAT'], true), v(['2', 'CAT'], false), v(['4', 'ZEBRA'], true)], true).map((s) => s.label)).toEqual([
			'Kids 2',
			'Kids 4',
			'Kids 10',
		]);
	});

	it('puts baby and toddler sizes before kids sizes, and combined sizes after their first part', () => {
		expect(sizesOf([v(['10'], true), v(['2T'], true), v(['6-12 Months'], true)], true).map((s) => s.label)).toEqual([
			'6-12 months',
			'2T',
			'Kids 10',
		]);
		expect(sizesOf([v(['M/L']), v(['M']), v(['S/M']), v(['S'])]).map((s) => s.label)).toEqual(['S', 'S/M', 'M', 'M/L']);
	});

	it('orders numbered sizes and year ranges by number', () => {
		expect(sizesOf([v(['UK 12']), v(['UK 8']), v(['UK 10'])]).map((s) => s.label)).toEqual(['UK 8', 'UK 10', 'UK 12']);
		expect(sizesOf([v(['6.5-11']), v(['3.5-6.5'])], false, true).map((s) => s.label)).toEqual(['3.5-6.5', '6.5-11']);
		expect(sizesOf([v(['9-10 years']), v(['3-4 years']), v(['6-12 months'])], true).map((s) => s.label)).toEqual([
			'6-12 months',
			'3-4 years',
			'9-10 years',
		]);
	});

	it('reports a single unsized variant as one size', () => {
		expect(sizesOf([v(['Default Title'], true)])).toEqual([{ label: 'One size', available: true }]);
		expect(sizesOf([v(['Red'], false), v(['Blue'], true)])).toEqual([{ label: 'One size', available: true }]);
	});

	it('treats unknown availability as not in stock', () => {
		expect(sizesOf([v(['M'])])).toEqual([{ label: 'M', available: false }]);
	});
});
