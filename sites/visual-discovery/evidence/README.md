# Browser acceptance evidence

Screenshots and machine-readable checks for the 3D cabinet revision are saved here.
The test runner uses an isolated `?qa=<id>` save namespace, preserving real player progress.

`tools/verify-browser.js` checks all four rooms and both riddle sets through the renderer's
alpha-aware raycasting and normal game callbacks. Physical pointer/drag, reload persistence,
responsive layouts and four-sided geometry inspection are additionally checked in the browser.
