import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Canonical 50 × 300 × 180 mm binding, normalized for dimension-scaled instancing.
 * aSurface: 0 = spine, 1 = leather cover, 2 = recessed paper block.
 * Closed solids, shared material, no draw-call-per-part multiplication.
 */
export function createBookGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const part = (size: [number, number, number], at: [number, number, number], surface: number, radius: number) => {
    const g = new RoundedBoxGeometry(...size, 2, radius);
    g.translate(...at);
    const pos = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      if (surface === 0) uv.setXY(i, pos.getX(i) / 0.05 + 0.5, pos.getY(i) / 0.3 + 0.5);
      if (surface === 1) uv.setXY(i, 0.5 - pos.getZ(i) / 0.18, pos.getY(i) / 0.3 + 0.5);
      if (surface === 2) uv.setXY(i, pos.getZ(i) / 0.18 + 0.5, pos.getX(i) / 0.044 + 0.5);
    }
    g.setAttribute('aSurface', new THREE.BufferAttribute(new Float32Array(pos.count).fill(surface), 1));
    parts.push(g);
  };
  part([0.044, 0.289, 0.164], [0, 0, -0.003], 2, 0.0007);
  part([0.003, 0.3, 0.178], [-0.0235, 0, -0.001], 1, 0.0006);
  part([0.003, 0.3, 0.178], [0.0235, 0, -0.001], 1, 0.0006);
  part([0.05, 0.3, 0.009], [0, 0, 0.0855], 0, 0.001);
  const geometry = mergeGeometries(parts, false)!;
  parts.forEach(g => g.dispose());
  geometry.scale(20, 1 / 0.3, 1 / 0.18);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
