# Changelog

## [1.0.0](https://github.com/yusufaf/oil-on-cotton/compare/oil-on-cotton-v0.0.1...oil-on-cotton-v1.0.0) (2026-12-26)


### ⚠ BREAKING CHANGES

* **site:** the site is served from oiloncotton.com at the root; yusufaf.dev/oil-on-cotton/ redirects there once the Pages custom domain is set.

### Features

* **artists:** match catalog pieces to artists from a sourced artists.yaml ([#9](https://github.com/yusufaf/oil-on-cotton/issues/9)) ([d647c00](https://github.com/yusufaf/oil-on-cotton/commit/d647c00eb1a0120ac7347fba240ec1dd7581ebad))
* **bot:** point the user agent at bot.oiloncotton.com and list a contact email ([#8](https://github.com/yusufaf/oil-on-cotton/issues/8)) ([a1d7188](https://github.com/yusufaf/oil-on-cotton/commit/a1d7188fec1af3fe8450c05c8f234fd07d3c9a46))
* **home:** draw the floor plan with a phone enfilade at /floor-plan/ ([#25](https://github.com/yusufaf/oil-on-cotton/issues/25)) ([c1fef7e](https://github.com/yusufaf/oil-on-cotton/commit/c1fef7e2a7bb3faf6295d95d792b72ccee43ab76))
* **home:** make the floor plan the home page ([#28](https://github.com/yusufaf/oil-on-cotton/issues/28)) ([7898293](https://github.com/yusufaf/oil-on-cotton/commit/7898293ed36013e5ddbdad4a00114df724bd8bed))
* **ingest:** add signed crawler and key directory ([#2](https://github.com/yusufaf/oil-on-cotton/issues/2)) ([aa752a0](https://github.com/yusufaf/oil-on-cotton/commit/aa752a05d4dbc152712aa092e9a249d4822f8640))
* **ingest:** classify neckerchiefs as scarves and pajamas as sleepwear ([#93](https://github.com/yusufaf/oil-on-cotton/issues/93)) ([b5bf1b2](https://github.com/yusufaf/oil-on-cotton/commit/b5bf1b2a9c42f2a99b03a4ac7567445d9c016ead))
* **ingest:** crawl the Guggenheim Store ([#96](https://github.com/yusufaf/oil-on-cotton/issues/96)) ([1eec674](https://github.com/yusufaf/oil-on-cotton/commit/1eec674d49c7024678ea3a90a80c345e8250c7b3)), closes [#92](https://github.com/yusufaf/oil-on-cotton/issues/92)
* **ingest:** crawl The Met Store ([#84](https://github.com/yusufaf/oil-on-cotton/issues/84)) ([14bda8c](https://github.com/yusufaf/oil-on-cotton/commit/14bda8cbd275d31b3055801c802e109fc4c98b66)), closes [#81](https://github.com/yusufaf/oil-on-cotton/issues/81)
* **ingest:** read each shop's prices for its own country and currency ([#109](https://github.com/yusufaf/oil-on-cotton/issues/109)) ([10930b4](https://github.com/yusufaf/oil-on-cotton/commit/10930b4b64620ee94538a29076a69ae01c09c40c))
* **ingest:** read trousers, UK garment words and numbered sizes ([#110](https://github.com/yusufaf/oil-on-cotton/issues/110)) ([f3f3b2a](https://github.com/yusufaf/oil-on-cotton/commit/f3f3b2a40b52224e588aca1cb0cc12e0008e501c))
* **ingest:** skip gift sets and multi-packs as not clothing ([#95](https://github.com/yusufaf/oil-on-cotton/issues/95)) ([af6377a](https://github.com/yusufaf/oil-on-cotton/commit/af6377a9502845c6379778d979d91256cc915b70))
* **ingest:** skip pet apparel as not clothing ([#99](https://github.com/yusufaf/oil-on-cotton/issues/99)) ([b07fa77](https://github.com/yusufaf/oil-on-cotton/commit/b07fa7722983ad61f47976756966c8a842beb3e7))
* **ingest:** weekly crawl that rereads pieces and rechecks skips monthly ([#6](https://github.com/yusufaf/oil-on-cotton/issues/6)) ([1ac7acb](https://github.com/yusufaf/oil-on-cotton/commit/1ac7acba04dce18b9c341d4494b803f2a00245ad))
* **rooms:** hang Bosschaert's Flower Still Life in the Getty room ([#57](https://github.com/yusufaf/oil-on-cotton/issues/57)) ([92e6b57](https://github.com/yusufaf/oil-on-cotton/commit/92e6b573c121eaaa87a1773841094937cd9527f3)), closes [#56](https://github.com/yusufaf/oil-on-cotton/issues/56)
* **rooms:** hang Caillebotte's Young Man at His Window in the Getty room ([#31](https://github.com/yusufaf/oil-on-cotton/issues/31)) ([ca0da40](https://github.com/yusufaf/oil-on-cotton/commit/ca0da40f86938bb8ec36fa89c011c8b85bdb659d)), closes [#30](https://github.com/yusufaf/oil-on-cotton/issues/30)
* **rooms:** hang Cézanne's Still Life with Apples in the Getty room ([#42](https://github.com/yusufaf/oil-on-cotton/issues/42)) ([c5bdc04](https://github.com/yusufaf/oil-on-cotton/commit/c5bdc04f69520e29765989796f40582f4f9e73f9)), closes [#41](https://github.com/yusufaf/oil-on-cotton/issues/41)
* **rooms:** hang curated public-domain works with museum labels ([#19](https://github.com/yusufaf/oil-on-cotton/issues/19)) ([bfbdc0f](https://github.com/yusufaf/oil-on-cotton/commit/bfbdc0f9939f8b37d11ced5148509c47b53ee721))
* **rooms:** hang Durandelle's photograph Plafond: Le Zodiaque in the Getty room ([#72](https://github.com/yusufaf/oil-on-cotton/issues/72)) ([892c8e0](https://github.com/yusufaf/oil-on-cotton/commit/892c8e089902193631df9d1aa386e2aeae06ce17)), closes [#71](https://github.com/yusufaf/oil-on-cotton/issues/71)
* **rooms:** hang Dürer's Stag Beetle in the Getty room ([#61](https://github.com/yusufaf/oil-on-cotton/issues/61)) ([091b84c](https://github.com/yusufaf/oil-on-cotton/commit/091b84c297bfc48e442904144f996b206569bd55)), closes [#60](https://github.com/yusufaf/oil-on-cotton/issues/60)
* **rooms:** hang Manet's Jeanne (Spring) in the Getty room ([#35](https://github.com/yusufaf/oil-on-cotton/issues/35)) ([f84a787](https://github.com/yusufaf/oil-on-cotton/commit/f84a78778873c457ed23c4d804a94eccf866d466)), closes [#32](https://github.com/yusufaf/oil-on-cotton/issues/32)
* **rooms:** hang Redon's Baronne de Domecy in the Getty room ([#39](https://github.com/yusufaf/oil-on-cotton/issues/39)) ([280c5f8](https://github.com/yusufaf/oil-on-cotton/commit/280c5f8683ebd3bc0106f031bef65741535ae65e)), closes [#38](https://github.com/yusufaf/oil-on-cotton/issues/38)
* **rooms:** hang Redon's Head within an Aureole in the Getty room ([#63](https://github.com/yusufaf/oil-on-cotton/issues/63)) ([3cef9bd](https://github.com/yusufaf/oil-on-cotton/commit/3cef9bd6fa3d0bcebe5e89d88f2b5aa36d3d7c78)), closes [#62](https://github.com/yusufaf/oil-on-cotton/issues/62)
* **rooms:** hang Redon's The Battle of the Bones in the Getty room ([#65](https://github.com/yusufaf/oil-on-cotton/issues/65)) ([935cef5](https://github.com/yusufaf/oil-on-cotton/commit/935cef5c482ebacfa84a0f3caf6b054c1a1069d7)), closes [#64](https://github.com/yusufaf/oil-on-cotton/issues/64)
* **rooms:** hang Solimena's Venus at the Forge of Vulcan in the Getty room ([#68](https://github.com/yusufaf/oil-on-cotton/issues/68)) ([7d72f8d](https://github.com/yusufaf/oil-on-cotton/commit/7d72f8ddbfe2ed044faba4aa82891e7f60ec3c45)), closes [#67](https://github.com/yusufaf/oil-on-cotton/issues/67)
* **rooms:** hang the Boucher tapestry Psyche at the Basketmakers in the Getty room ([#70](https://github.com/yusufaf/oil-on-cotton/issues/70)) ([8db6e5e](https://github.com/yusufaf/oil-on-cotton/commit/8db6e5e798f31d7786f7acf290e5d06656ad84d0)), closes [#69](https://github.com/yusufaf/oil-on-cotton/issues/69)
* **rooms:** hang the Cycladic Male Harp Player in the Getty room ([#79](https://github.com/yusufaf/oil-on-cotton/issues/79)) ([66f7409](https://github.com/yusufaf/oil-on-cotton/commit/66f74093510cb5dded3f8f97cdd43ddb5e169244)), closes [#77](https://github.com/yusufaf/oil-on-cotton/issues/77)
* **rooms:** hang Van Huysum's Vase of Flowers in the Getty room ([#59](https://github.com/yusufaf/oil-on-cotton/issues/59)) ([2075c24](https://github.com/yusufaf/oil-on-cotton/commit/2075c2429a9f67e8e4025f27fcc95e7cfc62e379)), closes [#58](https://github.com/yusufaf/oil-on-cotton/issues/58)
* **rooms:** let a hung work name an unknown maker, and hang the Witte Marvelje tulip sheet ([#74](https://github.com/yusufaf/oil-on-cotton/issues/74)) ([e6e4d54](https://github.com/yusufaf/oil-on-cotton/commit/e6e4d544cc7808e6b5cad986ed01e3e3767afea4)), closes [#73](https://github.com/yusufaf/oil-on-cotton/issues/73)
* **rooms:** open an upstairs for shops abroad, with the Louisiana ([#113](https://github.com/yusufaf/oil-on-cotton/issues/113)) ([f05af59](https://github.com/yusufaf/oil-on-cotton/commit/f05af590103338ef4d183074115b7e45e2573292))
* **rooms:** room pages with the checklist, built from the catalog ([#10](https://github.com/yusufaf/oil-on-cotton/issues/10)) ([f23aca1](https://github.com/yusufaf/oil-on-cotton/commit/f23aca119b4e1ec69a82ae2aac359dd5c2b8ed43))
* **site:** about, privacy and takedown pages, removals and visit counting ([#13](https://github.com/yusufaf/oil-on-cotton/issues/13)) ([30a85e8](https://github.com/yusufaf/oil-on-cotton/commit/30a85e85ede98ba4cd352cfd9fe569f9a10de901))
* **site:** move the site to oiloncotton.com ([#14](https://github.com/yusufaf/oil-on-cotton/issues/14)) ([4739c26](https://github.com/yusufaf/oil-on-cotton/commit/4739c26f855813628e410287199f92f24eae1d79))
* **site:** submit changed pages to IndexNow on deploy ([#47](https://github.com/yusufaf/oil-on-cotton/issues/47)) ([3a3182d](https://github.com/yusufaf/oil-on-cotton/commit/3a3182dee24975996d2df9369927c45f9244fd71))
* **walls:** paint each wall from Hamly's 1949 Munsell key ([#29](https://github.com/yusufaf/oil-on-cotton/issues/29)) ([a3020db](https://github.com/yusufaf/oil-on-cotton/commit/a3020dbb3d14835b908d403a4c27b7436503a3e2))


### Bug Fixes

* **data:** match curated Getty pieces by title, not shop tag ([#115](https://github.com/yusufaf/oil-on-cotton/issues/115)) ([95aa4ee](https://github.com/yusufaf/oil-on-cotton/commit/95aa4ee5901acb780c5f4fd044257b31440f5e54))
* **deps:** update astro to 7.4.7 and @astrojs/astro2tsx to 0.1.4 ([#50](https://github.com/yusufaf/oil-on-cotton/issues/50)) ([93d5d9d](https://github.com/yusufaf/oil-on-cotton/commit/93d5d9d2fcd2a4cb8778c342c0b7559a95892987)), closes [#49](https://github.com/yusufaf/oil-on-cotton/issues/49)
* **ingest:** classify tank tops as tops and knitted crewnecks as sweaters ([#12](https://github.com/yusufaf/oil-on-cotton/issues/12)) ([f26faf2](https://github.com/yusufaf/oil-on-cotton/commit/f26faf292e2c0411c83aefccc168f7e6f5a0fbec))
* **ingest:** drop pieces whose page fails on two crawls in a row ([#53](https://github.com/yusufaf/oil-on-cotton/issues/53)) ([615c3c5](https://github.com/yusufaf/oil-on-cotton/commit/615c3c52036dc8789cab1aad34064fe9f9f4da56)), closes [#51](https://github.com/yusufaf/oil-on-cotton/issues/51)
* **ingest:** read Getty stock from the size menu ([#117](https://github.com/yusufaf/oil-on-cotton/issues/117)) ([7fca9b8](https://github.com/yusufaf/oil-on-cotton/commit/7fca9b8d684610865573a7d2dde3677171e9ede7))
* **ingest:** read kids and combined sizes, add ties, gloves and onesies ([#5](https://github.com/yusufaf/oil-on-cotton/issues/5)) ([a64a878](https://github.com/yusufaf/oil-on-cotton/commit/a64a878e49163d9c1e6af51c6cf03606b83e193e))
* **ingest:** sort each shop's skipped map when writing hosts.json ([#54](https://github.com/yusufaf/oil-on-cotton/issues/54)) ([01a95f8](https://github.com/yusufaf/oil-on-cotton/commit/01a95f8ad7702d5c3540825a4e6208f26d5da830)), closes [#52](https://github.com/yusufaf/oil-on-cotton/issues/52)
* **rooms:** label kids pieces for every garment noun ([#102](https://github.com/yusufaf/oil-on-cotton/issues/102)) ([0f97f58](https://github.com/yusufaf/oil-on-cotton/commit/0f97f589cfa77add7390e3233a61b2dd69f943c5))
* **rooms:** let a shop takedown keep its room's lede ([#21](https://github.com/yusufaf/oil-on-cotton/issues/21)) ([205fe7b](https://github.com/yusufaf/oil-on-cotton/commit/205fe7b156962786040166d50eada90ca4b2aa9e))
* **rooms:** load the visit counter async so a stall can't hide the filters ([#44](https://github.com/yusufaf/oil-on-cotton/issues/44)) ([2202738](https://github.com/yusufaf/oil-on-cotton/commit/22027382c1a16309d6f24f97ecdf2599258667bd))
* **rooms:** set a price's full stop at its own width, not a digit's ([#78](https://github.com/yusufaf/oil-on-cotton/issues/78)) ([36d363c](https://github.com/yusufaf/oil-on-cotton/commit/36d363c344961712c6d5e2b60a3ca27e9f3c6771))
* **site:** redirect the old /floor-plan/ URL to the home page ([#48](https://github.com/yusufaf/oil-on-cotton/issues/48)) ([83ac4e8](https://github.com/yusufaf/oil-on-cotton/commit/83ac4e8d54b6d32b363734628e7ee2b15611d1c6))


### Performance Improvements

* **rooms:** load later hung works after the page has loaded ([#37](https://github.com/yusufaf/oil-on-cotton/issues/37)) ([7364777](https://github.com/yusufaf/oil-on-cotton/commit/7364777a355d7dc59af3d251a2cde72b70780636))
