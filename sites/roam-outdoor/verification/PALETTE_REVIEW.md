# ROAM palette review and verification

Date: 2026-11-17. Preview: http://127.0.0.1:8462/.
Title: ROAM 山行 — 去山里，找到自己。

## Scope and Coverage

Full-mode review within the merchandise browsing/configuration path: overview,
four categories, shell colour selection, bag and blank checkout summary. Stack:
React 19, Vite 6, plain CSS with three-tier tokens and native buttons/dialogs.
Payment submission, cross-browser testing and physical devices are outside this
review's coverage.

| Domain | Evidence inspected | Result |
| --- | --- | --- |
| Accessibility | Product buttons, labelled/pressed swatches, keyboard opening, Escape/focus restoration, reduced motion | Clear within the inspected interactions |
| Layout | Overview and categories at 1280×900; rack/detail/config at 390×844 | Clear; no horizontal document overflow |
| Writing | Product colour names, legends, bag and checkout summary | Clear after colour-label synchronization |
| Typography | Existing display/body/mono hierarchy; Chinese labels at both widths | Clear within inspected states |
| UI polish | Product imagery, colour relationships and swatch-to-image consistency | Two findings resolved below |

## Findings

Locations refer to the current corrected source; “Before” describes the inspected
pre-edit state, preserved in the before screenshots and material masters.

| # | Severity | Domain | Location | Before | After | Why |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | HIGH | UI polish | `source/src/data.js:39–43` | Every shell shared the same three images; a standing-collar windbreaker became a hooded jacket when changing colour | Variant URLs now use the product's silhouette family; all nine shell images verified | A colour choice must not misrepresent the purchased product |
| 2 | MEDIUM | UI polish | `source/src/data.js:14–32`, `source/src/tokens.css:21–26` | Mint, lilac, peach, sage, olive and plum competed against a saturated blue room | Glacier/teal/chalk collection, with limestone/ink/slate supporting pieces | A restricted hue family and lightness contrast create a coherent collection and a clearer hero |

Annotations and before/after comparison: [interface-review.html](../interface-review.html).

## Considered but Rejected

| Location | Candidate | Rejected because |
| --- | --- | --- |
| `source/src/tokens.css:7–9` | Replace sky blue and the pink action accent | The existing brand is distinctive; the requested inconsistency lives in merchandise |
| `source/src/components/Showroom.jsx:25–57` | Replace the rack with a conventional card grid | The physical display is the website's strongest visual identity |
| `source/src/components/ProductDetail.jsx:29–59` | Remove the mobile detail scroll | The existing scroll keeps image, specifications and controls readable; the purchase button remains reachable |

## Verification

### Passed

- User approved the visual result on 2026-11-17 and requested a publication PR.
- `npm test`: **7/7**, including old-to-current colour migration, merged keys,
  silhouette-correct bag images and normalization idempotence.
- `npm run build`: success; root `index.html` and `assets/` exported.
- Catalog audit: **28 products, 21 unique images**; all local assets exist,
  default selected variants match the rack, and every swatch matches `palette.json`.
- Image processing: exact alpha preservation asserted for all 21 outputs. All
  output SHA-256 hashes agree across `source/public/`, `source/dist/` and root runtime.
- Browser: all categories viewed; full 21-image contact sheet inspected.
- Three shell families × three colours clicked. Image dimensions remain
  642×860 (wind), 602×866 (alpine), 600×862 (ridge) across each family's colours.
- Selected M and quantity 2, switched colours, added the chalk signature shell,
  opened bag and reloaded. Bag retains M/2, matching chalk image and **¥3,360**.
- Blank checkout summary shows the same item and total. Removed the test item
  afterwards and verified the empty state.
- Keyboard opening, Escape closure and focus returning to `data-product="a04"` verified.
- 390×844: document width is **390px**, product images decoded, colour/size controls
  and purchase action reachable by scrolling. Screenshots include the scrolled controls.
- Reduced-motion preference: scene token becomes `0ms`; product navigation and
  images still work. Normal-motion preference restored after checking.
- Isolated `roam-palette` session: **zero page errors**, **zero external runtime resource requests**.
- Cover: PNG, 1280×900, 538,840 bytes. Video: H.264/yuv420p, 1280×900,
  30fps, 18.733333 seconds, 1,203,465 bytes, no audio, faststart.
- Final MP4 decoded with FFmpeg; frame contact sheet inspected. Chrome played it
  and sought to **10 seconds** from a Blob of the same final file; no media error.

### Screenshot evidence

- [Before](palette-before-desktop.png) / [After](../preview/cover.png)
- [All 21 assets](palette-contact.png)
- [Overview](palette-overview.png), [caps](palette-caps.png), [packs](palette-packs.png), [footwear](palette-shoes.png)
- [Teal](palette-detail-teal.png), [glacier](palette-detail-glacier.png), [chalk](palette-detail-chalk.png)
- [Bag](palette-bag.png), [checkout](palette-checkout.png), [empty bag](palette-empty-bag.png)
- [Mobile rack](palette-mobile-rack.png), [mobile detail](palette-mobile-detail.png), [mobile controls](palette-mobile-config.png)
- [Video frames](palette-video-contact.png), [video playback](palette-video-playback.png)

### Not verified

- Real-device rendering, other browser engines and payment submission were not repeated.

## Verdict

Approve
