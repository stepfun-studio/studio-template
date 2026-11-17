# ROAM asset sources

ROAM is a fictional concept brand. The merchandise photographs below are third-party reference assets, not ROAM-owned photography or evidence of an association with the pictured brands. The public source URLs do not establish an open redistribution license. No commercial-use or unrestricted-reuse permission is asserted for these images; replace them with owned or appropriately licensed merchandise photography for a commercial storefront.

The 12 source cutouts were debranded on 2026-11-17. A subsequent palette revision produces 21 runtime images in glacier blue, deep teal, chalk, limestone, ink and slate. The three shell silhouettes each have their own three colour images; neutral accessories also have actual bitmaps. Material shading and exact transparency are preserved. Previously removed chest wordmarks, collar branding, hat patches, backpack text and footwear labels remain removed.

These edits do not make the underlying photographs original, CC0, open-source or commercially licensed. Original source attribution is intentionally retained below. The baseline is PR #26 commit `c685cb97d72fb1c792e7933313a5afc4c4a8d408`. `REVISION.json` records current hashes and alpha preservation with the previous mark-removal record nested per image. `source/scripts/apply-palette.py` rebuilds from immutable, already-debranded inputs in `source/material-masters/`; `recolor-assets.py` documents the earlier mark-removal process. The following table records those archived inputs and their original photographic sources.

| Runtime family | Archived input | Palette |
| --- | --- | --- |
| `shell-alpine-*` | `shell-mint.webp` | glacier, teal, chalk |
| `shell-ridge-*` | `shell-lilac.webp` | glacier, teal, chalk |
| `shell-wind-*` | `shell-peach.webp` | glacier, teal, chalk |
| `fleece-limestone` | `fleece-sage.webp` | limestone |
| `puffer-ink` | `puffer-olive.webp` | ink |
| `cap-*` | `cap-mint/lilac/peach.webp` | glacier, teal, chalk respectively |
| `pack-glacier`, `pack-slate` | `pack-mint.webp` | glacier, slate |
| `pack-teal` | `pack-lilac.webp` | teal |
| `boot-trail-*` | `boot-plum.webp` | slate, chalk |
| `boot-ridge-*` | `boot-moss.webp` | ink, slate |

| Archived input | Source brand | Original image | Previous changes |
| --- | --- | --- | --- |
| `shell-mint.webp` | Montane | [Shopify CDN](https://cdn.shopify.com/s/files/1/0519/3501/9198/files/MPLJA_NEP_P_1_000_square_4f1364a6-6820-4656-86b7-e6c48e8f54fe.jpg?v=1755790304) | Mint recolor; chest mark removed |
| `shell-lilac.webp` | Montane | [Shopify CDN](https://cdn.shopify.com/s/files/1/0519/3501/9198/files/MVORJ_AMB_P_1_square_7fa7e66b-881f-491e-86ce-c68c6d10fe32.jpg?v=1769788496) | Lilac recolor; chest mark removed |
| `shell-peach.webp` | Montane | [Shopify CDN](https://cdn.shopify.com/s/files/1/0519/3501/9198/files/MFLNJ_PLA_P_1_square_c9dda7bc-785d-45d5-8938-2663047a6a7f.jpg?v=1772638890) | Peach recolor; chest mark removed |
| `puffer-olive.webp` | Montane | [Shopify CDN](https://cdn.shopify.com/s/files/1/0519/3501/9198/files/MAFZH_ECL_P_1.jpg?v=1785839685) | Olive recolor; chest mark removed |
| `fleece-sage.webp` | Montane | [Shopify CDN](https://cdn.shopify.com/s/files/1/0519/3501/9198/files/MXCTJ_OYS_P_1.jpg?v=1788962459) | Sage recolor; pocket and collar marks removed |
| `cap-mint.webp`, `cap-lilac.webp` | Cotopaxi | [Shopify CDN](https://cdn.shopify.com/s/files/1/0281/7544/files/1200x1200png-S26UCadaDia5-PanelHatAzure_F.png?v=1769608890) | Mint/lilac recolors; entire brand patches removed |
| `cap-peach.webp` | Cotopaxi | [Shopify CDN](https://cdn.shopify.com/s/files/1/0281/7544/files/1200x1200png-S26UCadaDia5-PanelHatHusk_F.png?v=1769608890) | Peach recolor; entire brand patch removed |
| `pack-mint.webp` | Cotopaxi | [Shopify CDN](https://cdn.shopify.com/s/files/1/0281/7544/files/1200x1200png-S25Allpa28LTravelPackBlueSmoke_F.png?v=1753825037) | Mint recolor; symbol, wordmark and model lettering removed |
| `pack-lilac.webp` | Cotopaxi | [Shopify CDN](https://cdn.shopify.com/s/files/1/0281/7544/files/1200x1200png-F25UAllpa28LTravelPackBronze_F.png?v=1753825037) | Lilac recolor; symbol, wordmark and model lettering removed |
| `boot-plum.webp` | Lems | [Shopify CDN](https://cdn.shopify.com/s/files/1/0076/8812/6522/files/navystout-rightoutside.jpg?v=1773206471) | Plum recolor; sewn side label removed |
| `boot-moss.webp` | Lems | [Shopify CDN](https://cdn.shopify.com/s/files/1/0076/8812/6522/files/WPBBGrip_Dakota_3QtrPair.jpg?v=1695917372) | Moss recolor; side labels and tongue embossing removed |

## Fonts

Fonts are locally hosted, unmodified font programs; filenames are deployment aliases. Full SIL OFL 1.1 notices are in the template's `licenses/` directory.

- `fonts/brand.woff2`: [Barlow Condensed, Latin 800 italic](https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2).
- `fonts/sans.woff2`: [Manrope variable, Latin](https://cdn.jsdelivr.net/npm/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2).
- `fonts/mono.woff2`: [PT Mono, Latin 400 normal](https://cdn.jsdelivr.net/npm/@fontsource/pt-mono/files/pt-mono-latin-400-normal.woff2).

React / React DOM / Scheduler are MIT; Lucide is ISC with Feather-derived MIT content. Full runtime-dependency notices accompany the template. The complete application has no separately assigned open-source license; dependency licenses do not license the merchandise photographs or the whole template.
