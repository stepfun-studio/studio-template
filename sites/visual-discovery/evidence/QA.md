# 3D acceptance record

Date: 2026-11-21. Browser: Chrome 158 on macOS.
Status: user accepted the visual version and requested this source handoff. The 302-assertion
regression and 22 interaction checks were repeated from the delivery directory after rebuilding.

## Phase evidence

- Initial graybox was inspected before visual detailing (front, elevated, oblique).
- Final graybox reference captures: `gray-front.png`, `gray-oblique.png`, `gray-top.png`.
- Final room captures: `cabinet.png`, `jewels.png`, `armory.png`, `banquet.png`.
- Geometry sweep: `orbit-front.png`, `orbit-left.png`, `orbit-right.png`, `orbit-back.png`.
- Detail, discovery and completion: `detail.png`, `discovery.png`, `completion.png`.
- Responsive captures: `laptop.png` (1280 × 800), `mobile.png` (390px wide, full page).

All listed final screenshots were opened and visually reviewed. The physical cabinet has
an opaque solid back and sides. A low armory crossbar that obscured objects was corrected
before the final regression and screenshots. Photograph bounds are clipped to the enclosure;
solid furniture correctly blocks picking of artifacts behind it.

## Automated game regression

`regression.json`: **302 assertions passed**, including:

| Room | Set A | Set B |
| --- | ---: | ---: |
| Cabinet | 11 / 11 | 11 / 11 |
| Jewel box | 10 / 10 | 10 / 10 |
| Armoury | 11 / 11 | 11 / 11 |
| Banquet | 11 / 11 | 11 / 11 |

The regression finds visible opaque photo pixels, raycasts at their screen coordinates
through the production hit-testing path, checks progress/card content, completes each set,
and clicks the replay controls. It also checks both zoom clamps, clue selection, exhausted
hints, credits and sound-toggle state.

## Interaction checks

`interaction-results.json`: **22 checks passed** using the agent-browser CLI:

- Physical mouse click and physical drag; drag changes the view without changing score.
- Hint button click and reload restoring the found-object/hint state.
- Timer advancing in seconds and pausing behind a modal.
- Escape dismissal and the completion next-room button.
- File and HTTP loading; no external runtime resource requests.
- Four room rendering, four camera views and responsive overflow checks.
- No browser page errors.

Additional manual CLI checks passed for `H`, `M`, and the `npm start` HTTP endpoint.

### Test boundaries

- The attached CDP build acknowledged physical wheel commands without delivering a wheel
  event. The normal wheel event handler was verified with a dispatched WheelEvent; zoom
  buttons and their bounds were also tested. Hardware trackpad feel has not been assessed.
- Mobile verification covers rendered layout, not a physical touchscreen device.
- Sound-toggle behavior and the Web Audio execution path were exercised; speaker output
  was not subjectively listened to.
- The photographs are flat alpha-tested layers. No claim is made that they are complete
  3D scans or that their relative scales match the physical museum objects.
- Geometry scale is artistic: 12 × 7.5 front, 0.26 side posts, 0.17 shelves and 0.096-diameter
  decorative pins. Dimensions were checked for consistent furniture proportions, not
  against a supplied physical cabinet (none was supplied).

## Reproduction

Use `tools/verify-browser.js` with `agent-browser eval --stdin` on a page opened with a
unique `?qa=<id>` query. `tools/verify-interactions.py` drives the installed agent-browser
CLI; `--session` defaults to `wunder3d` and `--base-url` defaults to `http://127.0.0.1:8766`.
QA runs use separate save keys and do not overwrite player progress.
