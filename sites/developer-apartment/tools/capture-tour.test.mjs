import assert from 'node:assert/strict';
import { planTour } from '../src/capture-tour.js';

// Thin obstacles and narrow detours must be safe at every point, not only at grid nodes.
for (const room of [0, 2, 6, 8]) {
  const obstacles = [[-3.3,-1.8,-3.25,1.2],[-1.6,-1.8,-.5,.7],[-5.6,-2.8,-4.6,-.4]];
  const route = planTour(room, obstacles, { x:-2, z:2.5 });
  assert.equal(route.stops.length, 4);
  assert.ok(route.duration > 12 && route.duration < 60);
  for (const leg of route.legs) for (let i=1;i<leg.points.length;i++) assert.ok(route.clear(leg.points[i-1],leg.points[i]));
  for (let t=0;t<=route.duration;t+=.005) {
    const p=route.sample(t);
    assert.ok(!route.blocked(p.eye.x,p.eye.z), `Room ${room}: collision at ${t}`);
    assert.ok(p.quaternion.toArray().every(Number.isFinite));
  }
  assert.equal(route.sample(route.duration).progress,1);
}
assert.throws(()=>planTour(0,[[-20,-20,20,20]],{x:-2,z:2}),/NO_ROUTE/);
console.log('Capture route checks passed: thin obstacles, bounds, continuity, finite poses and blocked-layout recovery.');
