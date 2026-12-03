# Blender handoff

Tested with Blender 5.0.0. The supplied `BarHeadedGoose.glb` was imported directly; it was not rebuilt or redrawn. The original input file is unchanged.

## Outputs

- `ortho-side.png`, `ortho-front.png`, `ortho-rear.png` — orthographic character views.
- `action-idle.png`, `action-walk.png`, `action-bell.png` — representative imported animation frames.
- `bell-house-three-quarter.png` — derivative close-up using the supplied Level and Bell snapshots.
- `contact-sheet.png` — overview of the rendered views.
- `derivative.blend` — editable scene with imported hierarchy and actions.
- `BarHeadedGoose-derivative.glb` — new GLB export; original is not overwritten.
- `inspection.json` — object/action counts, origin measurement, axis check, and FPS disclaimer.
- `inspect_render_export.py` — executable workflow.

## Re-run

```sh
blender --background --factory-startup --python inspect_render_export.py -- \
  --input ../BarHeadedGoose.glb \
  --level /path/to/Level.glb \
  --bell /path/to/Bell.glb \
  --out .
```

Use `--skip-render` to inspect/save/export without rendering. The Level and Bell arguments are optional.

## Notes

- glTF Y-up becomes Blender Z-up. The bill points along +X. Route point `(16, 5, 7.2)` becomes `(16, -7.2, 5)` in Blender.
- `Bell.glb` is a local asset zeroed at its own origin; the derivative environment shot places it at the source scene coordinate `(16, -6.75, 7.3)`.
- The refined model contains 78 objects / 70 meshes. Foot geometry sits 0.00637 m above the origin because of web-foot bevel thickness.
- No FPS is asserted. The source GLB contains no verified FPS metadata.
- No concept image is used as a model texture and no image texture is baked.
