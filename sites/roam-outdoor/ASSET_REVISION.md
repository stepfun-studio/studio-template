# Merchandise image revision

This document records the earlier debranding/pastel revision. The subsequent
colour direction and current acceptance criteria are in [COLOR_DIRECTION.md](./COLOR_DIRECTION.md).

## Scope

- Baseline: PR #26, commit `c685cb97d72fb1c792e7933313a5afc4c4a8d408`.
- Apply the requested recolor-and-remove-marks option to all 12 merchandise images, including apparel, headwear, backpacks and footwear.
- Remove visible wordmarks, symbols, sewn brand labels and backpack model lettering in the bitmap itself. Preserve fabric texture, garment seams and transparent silhouettes.
- Use new mint, lilac, peach, sage, olive, plum and moss product colors. Product swatches are separate semantic tokens from the existing room/brand colors.
- Update filenames, catalog color labels, variant selectors, cart migration, exported runtime assets and gallery cover/video.
- Keep source provenance explicit: these remain derivatives of third-party photography. This revision does not confer commercial or open redistribution rights.

## Verification plan

- Review each full-resolution image and a 12-image contact sheet, with enlarged inspection of former mark locations.
- Check every catalog and variant image exists, has transparency, and differs from its baseline. Ensure old branded filenames are absent from public/runtime output.
- Run the existing checkout tests, extend the migration regression for previously stored color names/images, and build the static template.
- Inspect the four merchandise categories, all three shell colors and bag thumbnails in a real browser; check desktop/mobile rendering and browser errors.
- Replace the gallery cover and video with captures of the revised runtime.
