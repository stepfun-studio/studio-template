# 007 · 栖光 · Dwelling in Light

A self-contained interactive Three.js scene about sunlight moving through a warm, wood-toned room across the four seasons, with customizable and movable furniture.

## Run

Open `index.html` or `007.html` directly in a modern browser. All JavaScript, CSS, Three.js, and procedural textures are inlined; no server or network connection is required.

On load, the room fades in gently and a roughly 5-second preview moves from dawn through noon, dusk, and night before returning to the default autumn afternoon. Use **跳过** to enter immediately.

## Editable Source

The complete Vite + Three.js source project is included in `source/`:

```bash
cd sites/007/source
npm install
npm run dev
```

Use `npm run build` for a normal Vite build, or `npm run build:standalone` to regenerate a self-contained HTML file. See `source/README.md` for the source structure and main editing points.

## Controls

- Drag the timeline to move through 00:00–24:00.
- Play or pause the automatic day cycle.
- Switch between spring, summer, autumn, and winter.
- Drag or use one finger to orbit; scroll or pinch to zoom.
- Reset the camera, toggle fullscreen, or expand the daylight details.
- Toggle the ceiling in the details panel to inspect the room in cutaway view.

## Furniture Decoration

Open the clearly labeled **布置房间** button in the top-right corner:

- **配色**: change the bench fabric, pillow A, pillow B, and rug colors; use random, reset, or seasonal palettes.
- **家具**: select the bench, tea table, basket, cabinet, or lantern table.
- Enable **移动** and drag the selected furniture directly on the floor; movement automatically avoids other furniture, curtains, the window sill, and the floating shelf.
- **收纳 / 放回** hides or restores furniture while preserving its last position.
- **旋转** turns the selected furniture by 45 degrees.
- **复位** restores its original grounded transform.
- **随机摆放** gives the furniture a fresh arrangement.
- **全部收纳 / 全部放回** hides or restores every furniture item at once.

Contact shadows follow movable furniture and hide with stored items.

## Delivery Files

```text
007.html                  Self-contained demo
007.md                    Final prompt
thumbs/007.jpg             Card thumbnail
preview.mp4                Interaction preview
prompt-meta.json           Model and reproduction metadata
manifest.json              Work metadata
README.md                  Run and interaction guide
source/                    Editable Vite + Three.js project
skills/img2threejs/        External Skill used during production
assets/references/         User-provided reference images
index.html                 Gallery entry point
preview/cover.png          Gallery cover
preview/video.mp4          Gallery preview video
```

## Assets and Licensing

- The room, furniture, tea set, trees, flowers, snow, textures, and lighting are generated procedurally.
- Three.js is inlined in the HTML and follows its corresponding open-source license.
- The four images in `assets/references/` were provided by the user for layout, material, and seasonal atmosphere reference only. They are not embedded in the final HTML.
- The production used the WorkBuddy external Skill `img2threejs`; its file and source are included under `skills/img2threejs/`.
- No online fonts, external image links, audio, backend services, or user data collection are used.

## Verification

- Desktop and mobile portrait layouts checked.
- Timeline, seasons, ceiling toggle, furniture colors, furniture dragging, storage, placement, rotation, reset, random layout, and all-store/all-place checked.
- Cabinet shelves, window-sill pots, and bench pillows were checked in close-up; clipping and the unexplained seat board were removed.
- Floor-standing furniture is aligned to `Y=0` using world-space bounding boxes; low-angle and side-view checks confirm no floating.
- Preview video is silent H.264, 1280×720, 25 fps, 14.8 seconds, with faststart.
