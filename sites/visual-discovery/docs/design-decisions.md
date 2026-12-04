# Implementation notes

- Reused the original Chinese Songti / Latin Baskerville pairing, parchment, walnut,
  antique brass and oxblood accents. Added an olive-black gallery surface to separate
  the exhibit from the paper journal.
- Kept scene generation separate from gameplay. Original photographed artifacts retain
  their transformed silhouettes; layers embed optimized WebP data for file-URL support.
- Furniture uses solid rounded geometry. Alpha-aware raycasting skips transparent sprite
  pixels but stops at solid furniture, making visual occlusion and click behavior agree.
- The notebook pins progress and hints, allowing only the poem to scroll on short screens.
- A generation token protects asynchronous room switches; completion is frozen and its
  deferred dialog is cancelled on room changes.
- Built and verified at the browser level. User explicitly accepted and requested this source handoff on 2026-11-21.
- A clean dependency install, renderer build, both asset-generation scripts, and browser regression were executed from this delivery directory.
