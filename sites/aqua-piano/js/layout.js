import * as THREE from 'three';

export function computeCameraLayout({ portrait, compactLandscape, activeOctave, whiteXByMidi, KEYBOARD_WIDTH, KEY_W, camera, ZONE_BASES }) {
  let centerX = 0;
  let viewWidth = KEYBOARD_WIDTH;
  let minDistance = 15;
  let rangeStart = 48;
  let rangeEnd = 96;

  if (portrait) {
    centerX = 0;
    viewWidth = KEYBOARD_WIDTH;
    minDistance = 20;
  } else if (compactLandscape) {
    rangeStart = ZONE_BASES[activeOctave];
    rangeEnd = activeOctave === 3 ? 96 : rangeStart + 12;
    const xa = whiteXByMidi.get(rangeStart);
    const xb = whiteXByMidi.get(rangeEnd);
    centerX = (xa + xb) / 2;
    viewWidth = xb - xa + KEY_W;
    minDistance = 10;
  }

  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const fitWidth = viewWidth / (2 * Math.tan(vfov / 2) * camera.aspect);
  const distance = Math.max(minDistance, fitWidth * (portrait ? 1.02 : compactLandscape ? 1.04 : 1.10));
  return { centerX, viewWidth, distance, rangeStart, rangeEnd };
}
