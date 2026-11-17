# ROAM merchandise palette · 2026-11-17

## Brief and design decision

Unify the existing sky-blue showroom and its merchandise. The visual thesis is
“glacier light, deep water, mineral layers”: use a light/dark blue-green family
with neutral insulation pieces so the central shell reads as the hero.

### Evidence

- [WGSN / Coloro: Transformative Teal, Colour of the Year 2026](https://www.wgsn.com/en/blog/colour-year-2026-transformative-teal), published 2024-09-03, accessed 2026-11-17. A forecast for 2026, not a current sales ranking.
- [WGSN / Coloro: S/S 2026 key colours](https://www.wgsn.com/en/blog/coloro-x-wgsn-introduce-key-colours-s-s-26), published 2024-05-08, accessed 2026-11-17. Blue Aura supports a greyed, light-blue companion to teal.
- [Montane: Our Colour Story](https://montane.com/pages/colour-story), accessed 2026-11-17. Live product options include Frost Blue, Eclipse Blue, Midnight Grey and Oyster, alongside more saturated colours. This confirms outdoor-apparel usage, not colour-level sales popularity.

The following hex values are ROAM-specific screen colours, not official Coloro
or manufacturer colour specifications.

| Token | UI name | Hex | Role |
| --- | --- | --- | --- |
| glacier | 冰川蓝 | #a4c6d1 | Light shells, caps and packs; relates to the sky wall |
| teal | 深海蓝绿 | #326b70 | Hero shell and secondary equipment; darker than the wall |
| chalk | 云岩白 | #e4e8e4 | Windbreakers and caps; echoes white branding |
| limestone | 石灰米 | #c8c9bb | Fleece; quiet mineral warmth |
| ink | 深墨蓝 | #334751 | Down jacket and waterproof boots; anchors the display |
| slate | 岩雾灰 | #74838a | Neutral bags and footwear |

## Implementation spec

- Sections: existing apparel rack, cap/pack/shoe fixtures, overview, product detail, shopping bag.
- Components: retain `ProductImage`, `ClothingRack`, `ShelfDisplay`, `ProductDetail` and `Overlay`.
- Tokens: product palette JSON is the asset-processing source; corresponding semantic CSS swatches follow existing `tokens.css` conventions.
- Image processing: work from the already debranded images; archive those inputs under `source/material-masters/`. Preserve exact alpha, local fabric contrast, dark trim and neutral studio shadows. Generate each shell silhouette in all three colours.
- States/interactions: default selected colour matches the rack; switching colour retains the same silhouette; selected swatch has text and a check; size/quantity persist across colour changes; bag images and migrated colour names use current assets.
- In scope: merchandise images, colour labels, swatches, variant selection, old bag migration, provenance, static build and preview cover.
- Out of scope: new product categories, new shopping functions, page-layout redesign, brand identity changes, backend services.

## Acceptance

1. Every catalog and variant image resolves locally and matches its labelled colour.
2. Alpha is preserved exactly; no repeated recolouring on rebuild.
3. Three shell silhouettes remain stable across all colour options.
4. Legacy bags migrate without losing valid size/quantity or producing duplicate keys.
5. Existing tests and static build pass; desktop and narrow-screen rendering is checked in a real browser.
6. Capture overview, apparel, other categories, colour variants and bag evidence. User approved the visual result on 2026-11-17 and requested a publication PR.

## Reusable learning

A saturated showroom needs a restrained merchandise family with deliberate
lightness differences. Matching everything to the wall's exact blue hides the
product; introducing multiple unrelated pastels weakens the collection.
