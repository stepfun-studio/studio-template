// Numerical regressions for the actual dimension-scaled scene, without a WebGL mock.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const result = await build({
  stdin: { contents: `export * from './src/lib/layout'; export * from './src/lib/bookGeometry'; export * from './src/data/books'; export * as THREE from 'three';`, resolveDir: process.cwd() },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
});
const { computeShelfLayout, createBookGeometry, BOOKS, SECTIONS, BAY_WIDTH, BAY_DEPTH, SIDE_PANEL, BOARD_THICKNESS, shelfTopY, bayCenterX, THREE } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
const layout = computeShelfLayout(BOOKS);
assert.equal(layout.placements.length, 60);
assert.equal(new Set(layout.placements.map(p => p.book.id)).size, 60);
assert.deepEqual(layout, computeShelfLayout(BOOKS));
const geometry = createBookGeometry();
assert.deepEqual([...new Set(geometry.getAttribute('aSurface').array)], [2, 1, 0]);
assert.equal(geometry.groups.length, 0, 'One material draw per section');
const bounds = [];
for (const placement of layout.placements) {
  const { width, height, depth } = placement.book.dimensions;
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...placement.position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...placement.rotation)), new THREE.Vector3(width, height, depth));
  const box = geometry.boundingBox.clone().applyMatrix4(matrix);
  const shelf = [0, 1, 2].find(s => Math.abs(box.min.y - shelfTopY(s)) < 1e-6);
  assert.notEqual(shelf, undefined, `${placement.book.id} has shelf support`);
  const nextY = shelf === 2 ? 1.5 - 0.045 : shelfTopY(shelf + 1) - BOARD_THICKNESS;
  assert.ok(box.max.y < nextY, `${placement.book.id} clears next board`);
  const cx = bayCenterX(SECTIONS.findIndex(s => s.id === placement.section));
  assert.ok(box.min.x > cx - BAY_WIDTH / 2 + SIDE_PANEL);
  assert.ok(box.max.x < cx + BAY_WIDTH / 2 - SIDE_PANEL);
  assert.ok(box.min.z > -BAY_DEPTH / 2 + 0.012 && box.max.z < BAY_DEPTH / 2);
  for (const other of bounds) assert.ok(!box.intersectsBox(other), `${placement.book.id} intersects another book`);
  bounds.push(box);
}
for (const section of SECTIONS) {
  for (let shelf = 0; shelf < 3; shelf++) {
    assert.equal(layout.placements.filter(p => p.section === section.id && Math.abs(p.position[1] - p.book.dimensions.height / 2 - shelfTopY(shelf)) < 1e-6).length, 5);
  }
}
geometry.dispose();
console.log('PASS: 60 unique books; deterministic 4×3×5 layout; shelf support, clearance, no book intersections; 3 closed-book surfaces, one draw per section.');
