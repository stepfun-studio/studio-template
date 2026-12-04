# Immutable pre-palette material masters

These 12 images are the already-debranded, pastel-colour source assets from the
earlier 2026-11-17 revision. They are retained for reproducible colour processing
and rollback, not copied into the runtime by Vite. `REVISION.json` contains their
original hashes and mark-removal records.

From `source/`, run `python scripts/apply-palette.py` in an environment with
Pillow, numpy and OpenCV, then `npm test && npm run build`. The script verifies
master hashes and preserves each input's alpha exactly. Do not use generated
runtime images as the input to another recolour pass.

These remain modified third-party photographs. See `public/assets/SOURCES.md`
for source attribution and the existing usage limitations.
