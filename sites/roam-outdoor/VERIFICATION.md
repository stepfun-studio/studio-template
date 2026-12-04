# ROAM asset revision verification

> Latest revision: [palette review and verification](./verification/PALETTE_REVIEW.md).
> The records below describe the earlier pastel/debranding revision. Current
> runtime images, cover and video are the glacier/teal palette described in the
> linked report; the earlier media sizes and colour names are historical.

Date: 2026-11-17. Baseline: [PR #26](https://github.com/stepfun-studio/studio-template/pull/26), commit `c685cb97d72fb1c792e7933313a5afc4c4a8d408`. The PR was already merged when inspected. This report covers the local asset revision; it does not assert that the remote merged template has been updated.

## Merchandise audit and edits

- The original manifest explicitly identified Montane, Cotopaxi and Lems product photography without established commercial-use or open redistribution permission. Original chest/hat/backpack/footwear branding was visible.
- All **12 unique merchandise bitmaps** were recolored and their visible brand marks removed in the bitmap. This includes collar text, hat patches, backpack symbols/wordmarks/model lettering and shoe side/tongue marks. New colors are mint, lilac, peach, sage, olive, plum and moss.
- Reviewed original and revised full-resolution assets and the complete contact sheet. Material texture and transparency remain; connected neutral studio-background remnants were additionally cleaned from the puffer and boots.
- **28 product records / 12 unique image URLs / 36 copies** across `source/public/assets/`, `source/dist/assets/` and runtime `assets/` passed existence and SHA-256 agreement checks. All revised hashes differ from the baseline hashes; all 12 old branded filenames are absent from those directories.
- The 12 recipes and image/hash measurements are in `source/scripts/recolor-assets.py` and `assets/REVISION.json`. Source attribution and licensing limitations remain in `assets/SOURCES.md` and its source copy.
- This implements the requested **recolor-and-remove-marks** option. It does not establish ownership or a commercial/open license for the underlying photographs.

## Build and regression checks

- `source/`: `npm ci` passed; npm reported zero vulnerabilities.
- `npm test`: **6/6 passed**. Existing checkout validation/totals tests pass. Migration coverage verifies earlier color names, current colors, merged bag lines, retained quantities/sizes, and replacement of persisted old image URLs with current catalog images.
- `npm run build`: **passed**. Exported the current static entry, CSS, JavaScript, imagery and source notice; old runtime bundles/images were removed by the export script.
- Root catalog validation was not rerun for this local standalone folder: no catalog registration was changed, and the surrounding workspace is not the PR checkout. PR #26 contains the historical publishing checks.

## Browser checks

Tool: `agent-browser` attached to Chrome CDP. Target: `http://127.0.0.1:8462/`, title **ROAM 山行 — 去山里，找到自己。**

- Desktop **1280×900**: apparel, caps, backpacks and footwear render the revised assets. Inspected the complete merchandise displays and confirmed image decode success.
- Opened the signature shell; its initial selection is **雾紫**. Clicked **薄荷绿 → 杏砂 → 雾紫** and checked the image source, visible label and matching swatch colors. Selected M, added the item and opened the shopping bag. The bag shows the revised lilac thumbnail, correct color/size and ¥1,680 total. Removal returns the bag to its empty state.
- The recording also opens the blank demo checkout and shows the revised item in its order summary. No personal shipping details or real payment were entered.
- Mobile **390×844**: rack and product detail checked. Document width equals viewport width (**390px**), with decoded product imagery and the existing scrollable detail layout.
- The isolated revision browser session reports **zero page errors** and **zero external runtime resource requests**.
- This is Chrome viewport emulation, not a physical-device or cross-browser certification. Full historical payment/gesture/accessibility walkthroughs from PR #26 were not repeated for this image-only revision.

### Screenshot evidence

- [`preview/cover.png`](./preview/cover.png): revised apparel rack.
- [`verification/assets.png`](./verification/assets.png): all 12 revised bitmaps.
- [`verification/caps.png`](./verification/caps.png), [`packs.png`](./verification/packs.png), [`shoes.png`](./verification/shoes.png): category displays.
- [`verification/detail-lilac.png`](./verification/detail-lilac.png), [`bag.png`](./verification/bag.png), [`checkout.png`](./verification/checkout.png): detail and purchase-demo states.
- [`verification/mobile-rack.png`](./verification/mobile-rack.png), [`mobile-detail.png`](./verification/mobile-detail.png): phone viewport.

## Gallery media

| File | Verified properties |
| --- | --- |
| `preview/cover.png` | PNG, 1280×900, 550,633 bytes, independently decoded |
| `preview/video.mp4` | H.264 / yuv420p, 1280×900, 30fps, 20.10 seconds, 760,330 bytes, no audio, faststart |

The old branded gallery media has been replaced. The new recording shows the actual revised runtime: apparel → caps → packs → footwear → apparel → shell color/size selection → bag → blank checkout.

- `ffprobe` confirmed the properties above; `ffmpeg` decoded the video to [`verification/video-contact.png`](./verification/video-contact.png).
- Chrome decoded and played the final MP4, then paused at **15.0 seconds**, with no media error. The simple Python HTTP server does not advertise byte-range seeking, so seek verification used a fully fetched Blob containing the same **760,330-byte** file. Evidence: [`verification/video-playback.png`](./verification/video-playback.png).
- A real Studio gallery integration/rollout was not performed as part of this local asset revision.
