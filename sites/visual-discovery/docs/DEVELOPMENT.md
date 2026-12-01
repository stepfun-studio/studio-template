# Wunderkammer · 3D Seek & Find

A playable Renaissance cabinet game built on the existing four scenes and eight riddle sets.

## Open

Open **`index.html`** directly in a modern WebGL-capable browser. The renderer bundle and
optimized exhibit textures are local; gameplay does not require a CDN or an API.
Keep the `assets/` and `tools/cut/` folders alongside the HTML.

For a local HTTP preview, run from this directory:

```sh
npm start
```

Then visit `http://127.0.0.1:8766/`. This command uses Python 3's static HTTP server.

The original flat game is available at **`classic.html`**.

## Play

- Choose a room in the left navigation.
- Read the poem and click the corresponding artifact in the exhibit.
- Drag the exhibit to adjust its viewing angle. A drag never counts as a guess.
- Use the mouse wheel or `+` / `−` buttons to zoom (78–170%).
- Use the frontal-view button for inspection, or reset the view with the circular arrow.
- Select a clue in the poem before using a hint to focus the hint on that clue.
- Each riddle has three hints. Found clues reopen their artifact information cards.
- The sound button toggles synthesized feedback.
- Completing a riddle opens the results; replay rotates to the other riddle in that room.
- Progress is stored in the browser. File URLs and HTTP origins can have separate saves.

Keyboard: `H` gives a hint, `M` toggles magnification, `Escape` closes the dialog or artifact
card. When the canvas is focused, arrow keys adjust the view and `0` resets it.

## Rendering approach

The cabinet, back, shelves, moldings and plinth are real solid Three.js geometry, with
lighting, shadows and a perspective camera. Museum photographs are independently placed,
alpha-tested layers inside the enclosure. These are **2.5D artifact displays, not complete
volumetric reconstructions of the museum objects**. The standard orbit is deliberately
limited to a readable frontal range (approximately ±26° horizontally).

The composition uses a 12 × 7.5 front plane matching the original 2400 × 1500 image ratio.
Scene scale and furniture dimensions are artistic assumptions rather than measured replicas.

## Source files

| File | Purpose |
| --- | --- |
| `index.html` | New 3D game interface |
| `assets/gallery.css` | Gallery palette, typography and responsive layout |
| `assets/gallery.js` | Riddles, local progress, hints, cards and completion |
| `assets/room3d.js` | Scene geometry, camera controls, alpha-aware raycasting |
| `assets/room3d.bundle.js` | Browser-ready renderer including Three.js |
| `assets/scene3d-data.js` | Embedded optimized backgrounds and artifact layers |
| `assets/riddles.js` | Existing four rooms and eight riddle sets |
| `assets/scenes.js` | Existing scene data and museum metadata |
| `tools/prepare_3d.py` | Derive layered textures from the original composition recipes |
| `classic.html` | Original flat game |
| `evidence/` | Browser screenshots and verification records |

## Rebuild

Install the locked dependencies with `npm ci`, then run `npm run build` after changing
`assets/room3d.js`. The prebuilt bundle is already included for normal play.

Regenerate photograph layers with `python3 tools/prepare_3d.py` after editing the original
scene recipes. This requires Pillow and NumPy and leaves the original scene outputs intact.

## Verification

- All 8 riddle sets and all 86 target tasks passed the browser regression: **302 assertions**.
- Pointer, drag, reload, timer, navigation and layout acceptance: **22 checks**.
- Browser checks covered direct file opening and local HTTP opening.
- Screenshot review covered all four rooms, front/left/right/back views, a close-up,
  1280 × 800 desktop layout and 390px mobile layout.
- No page errors were reported in the tested Chrome session.

See `evidence/QA.md` for test boundaries and `evidence/` for images.

## Credits

Museum imagery: The Cleveland Museum of Art, Open Access (CC0), with individual records
linked from the game. Three.js licensing is included in `THIRD_PARTY.md`.
