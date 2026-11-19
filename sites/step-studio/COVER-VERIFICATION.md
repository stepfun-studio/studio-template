# Step Studio landscape cover — 2026-11-19

## Scope and direction

The user requested alignment with the other template covers, then explicitly
narrowed the task to **cover only**, with advance authorization to submit an MR.

The cover uses the existing paper/ink palette, sparse signal-blue accents,
dot-matrix renderer, studio mark and ascending-step geometry. It is a dedicated
editorial cover rather than a full-page website screenshot. The identity and
service title remain legible at gallery-thumbnail size.

Deliverables:
- `preview/cover.png` — published cover.
- `preview/cover.html` — fixed-ratio, uniformly scaled composition source.
- `preview/export-cover.py` — lossless RGB publication from a real browser capture.

## Verification

Chrome 158, through a dedicated `agent-browser` session:

| Check | Result |
| --- | --- |
| Full-size render | 1600×900, DPR 1; screenshot inspected |
| Thumbnail | 400×225, no horizontal overflow; name and Chinese title remain legible |
| Narrow viewport | 390×844; centered 390×219.375 canvas, exact 16:9, no stretching |
| Content/resources | 216 wordmark dots; existing SVG mark loads; zero external resource requests |
| Static presentation | Zero buttons, links or inputs styled as fake controls |
| PNG | Pillow full decode, browser `Image.decode()` and `createImageBitmap()` pass |
| Pixels | 1600×900 opaque image; browser-decoded RGB digest matches exporter digest |
| Source isolation | `git diff --quiet origin/main -- index.html assets preview/video.mp4` passes from the template directory; catalog unchanged |
| Existing video | H.264/yuv420p, 1280×646, 23.333 seconds, 5,077,198 bytes; fetched bytes decoded via Blob URL in the browser, seek to 5.000s and playback to 5.501s pass |
| Catalog | 6 scenes, 23 templates, **zero warnings** |

The original recording remains byte-identical under the user's cover-only scope.
Its original aspect ratio is retained; this request does not replace the recording
with a new cover-animation video. The local simple HTTP server does not provide a
reliable seeking path, so decoded-video seeking was verified from a fetched Blob.

## Published PNG

- Size: **1600×900**, RGB, **108,131 bytes** (about 106 KiB).
- Previous cover: 1,134,675 bytes; reduction: approximately **90.5%**.
- PNG SHA-256: `af77e14e63fca395ab1e60075895efa3a4c01be95988a88c4576cb1dddbaae0a`.
- RGB SHA-256: `fc55e859ecca823706f1bdc2e00bdedf7168a63ffc05751b2cb6083a3e329c2f`.
- Export strips inherited screenshot color-profile metadata so the published
  browser-decoded RGB values match the captured RGB values exactly.

Evidence: [cover](preview/cover.png) and
[400px thumbnail](../../design-kb/shipped/step-studio-cover/thumbnail.png).

## Delivery gate

| Static audit | Result |
| --- | --- |
| Scope | Pass: cover source, PNG, reproduction notes and delivery records only |
| Existing identity | Pass: token sheet, mark and dot renderer reused |
| Tokens | Pass: explicit cover component tokens derive colors from existing semantic tokens |
| Content | Pass: studio identity, services, location and dates already in the source |
| Presentation | Pass: intentionally static, without fake interaction |
| Sizing | Pass: 16:9 fits uniformly; safe margins retain the primary title |
| Fallback | Pass: readable STEP / STUDIO text remains in source before module enhancement |
| Publication | Pass: real RGB PNG, under 1 MiB, source/runtime boundaries verified |

Rendered review was performed by the agent. The user delegated final delivery
and MR submission: “做好以后可以直接提pr”, then “把封面优化就可以”.
Archive: `design-kb/shipped/step-studio-cover`; deliverables retain the paths above.

Reusable pattern: use a thumbnail-first identity composition while retaining the
template's own graphic language. Friction: screenshot profile metadata needed
normalization; the RGB hash check caught the discrepancy before publication.
