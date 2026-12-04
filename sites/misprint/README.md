# MISPRINT — An Interactive Risograph Studio

MISPRINT is a self-contained browser-based risograph playground. It turns an uploaded image into independent grayscale coverage masks, renders them as angled halftone screens, and lets the user move, rotate, replace, and print each ink plate by hand.

## Source Map

| File | Purpose |
| --- | --- |
| `index.html` | Static entry point and page copy. |
| `styles.css` | Layout, colors, typography, responsive rules, and visual theme. |
| `js/config.js` | Paper sizes, asset paths, ink palettes, plate defaults, and tonal settings. |
| `js/app.js` | Grayscale separation, halftone rendering, pointer controls, print records, orientation rotation, Undo/Reset, and PNG export. |
| `assets/sample.jpg` | Optimized embedded-at-runtime sample image. |
| `assets/paper.jpg` | Optimized paper texture. |
| `assets/fonts/poppins-*.woff2` | Local Poppins font files. |
| `assets/fonts/OFL.txt` | Poppins license. |
| `preview/cover.png` | Gallery cover only; not a runtime dependency. |
| `preview/video.mp4` | Gallery preview only; not a runtime dependency. |

## Run

No build step or package install is required. From the repository root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/sites/misprint/
```

You can also open `index.html` directly in a modern browser, but a static server is recommended so relative asset paths behave consistently.

## Customize

### Theme

- Edit CSS variables and component rules in `styles.css`.
- Edit palette values, plate names, densities, screen angles, and curves in `js/config.js`.

### Content

- Edit the visible title, introduction, labels, and helper copy in `index.html`.
- Edit template display names in `js/config.js`.

### Assets

- Replace `assets/sample.jpg` or `assets/paper.jpg` with a correctly sized optimized image.
- If the filename changes, update `assets.sample` or `assets.paper` in `js/config.js`.
- Replace Poppins WOFF2 files in `assets/fonts/` only if you also update the corresponding `@font-face` rules in `styles.css`.

### Interaction

- Plate behavior, pointer handling, printing, Undo/Reset, orientation changes, and export live in `js/app.js`.
- Paper dimensions and template definitions live in `js/config.js`.
- Keep the existing immutable print-record model when changing interaction logic.

## Dependencies

- Runtime: a modern browser with Canvas 2D and Pointer Events support.
- Local preview: Python 3 is optional and only used for the static server command above.
- No framework, package manager, backend, CDN, or online font is required.

## Demo Boundary

This is an interactive art tool and visual prototype. It does not simulate a physical printer, color-managed press output, or precise standard CMYK separation. The separation is an artistic grayscale-to-spot-color interpretation.

## Known Limitations

- Browser canvas rendering varies slightly between devices and export sizes.
- Very large user images may take longer to process on mobile.
- Gallery preview assets are not used by the runtime website.

## License And Attribution

- Poppins is distributed under the SIL Open Font License 1.1; see `assets/fonts/OFL.txt`.
- The sample image and paper texture were supplied with this project; no additional license claim is made here.
- User-uploaded images are processed locally in the browser and are never transmitted.
