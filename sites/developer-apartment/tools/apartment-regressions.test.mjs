import assert from 'node:assert/strict';
import * as T from 'three';
import { pickVisibleRoom } from '../src/room-picking.js';
import { planBuildingTour } from '../src/building-tour.js';
import { planTour } from '../src/capture-tour.js';
import { addArchedWindow, addRoundWindow } from '../src/window-detail.js';
import { clearEntryView } from '../src/entry-view.js';

assert.equal(clearEntryView('#room=8&s801=done&walk=1&yaw=2'),'','Returning from 801 must not retain its entry directives');
const retained=new URLSearchParams(clearEntryView('#room=8&tele=4&attic=desk@L1&pr=2&override=sketch').slice(1));
assert.equal(retained.get('attic'),'desk@L1','Navigation must preserve the furniture arrangement');
assert.equal(retained.get('pr'),'2');assert.equal(retained.get('override'),'sketch');
assert.equal(clearEntryView(''),'');assert.equal(clearEntryView('#attic=desk@L1'),'#attic=desk@L1');

const rooms=Array.from({length:8},()=>new T.Group());
const visible=new T.Mesh(new T.BoxGeometry(2,2,1),new T.MeshBasicMaterial());visible.position.set(-2,1,0);rooms[0].add(visible);
const cosmos=new T.Group();cosmos.visible=false;rooms[7].add(cosmos);
cosmos.add(new T.Mesh(new T.SphereGeometry(800),new T.MeshBasicMaterial({side:T.DoubleSide})));
const ray=new T.Raycaster(new T.Vector3(-2,1,20),new T.Vector3(0,0,-1));
assert.equal(pickVisibleRoom(ray,rooms),0,'Hidden 801 backdrops must not intercept a visible room');
ray.ray.origin.x=100;assert.equal(pickVisibleRoom(ray,rooms),-1,'Blank canvas must not select 801');
ray.ray.origin.x=-2;visible.material.visible=false;assert.equal(pickVisibleRoom(ray,rooms),-1);
visible.material.visible=true;rooms[0].visible=false;assert.equal(pickVisibleRoom(ray,rooms),-1);
rooms[0].visible=true;visible.userData.noPick=true;assert.equal(pickVisibleRoom(ray,rooms),-1);

const routes=Array.from({length:9},(_,i)=>planTour(i,[],{x:-2,z:2.5}));
const tour=planBuildingTour(routes);
assert.equal(tour.stops.length,9);assert.ok(tour.duration>60&&tour.duration<220);
const visited=new Set();
for(let t=0;t<=tour.duration;t+=.01){const s=tour.sample(t);assert.ok(s.fade>=0&&s.fade<=1);if(s.floor>=0){visited.add(s.floor);assert.ok(!routes[s.floor].blocked(s.eye.x,s.eye.z));}}
assert.deepEqual([...visited],[0,1,2,3,4,5,6,7,8]);
for(const c of tour.chapters){assert.equal(tour.sample(c.start).floor,c.index);assert.ok(tour.sample(c.start).fade>.99,'Room switches must be covered');}
assert.equal(tour.sample(tour.duration).progress,1);

const parent=new T.Group();
const round=addRoundWindow(parent,{y:2.35,z:-3.6,r:.85,depth:.16});
const arch=addArchedWindow(parent,{x:0,z:3.54,w:1.8,sill:.03,spring:2.55,depth:.16,facing:-1});
parent.updateMatrixWorld(true);
const rb=new T.Box3().setFromObject(round),ab=new T.Box3().setFromObject(arch);
assert.ok(rb.min.z<=-3.76&&rb.max.z>-3.6,'Oculus must span wall thickness and meet the interior wall');
assert.ok(ab.max.z>=3.70&&ab.min.z<3.54,'Front frame must bridge the wall, not float before it');
assert.equal(round.userData.dimensions.mullionWidth,.042);
assert.equal(arch.userData.dimensions.wallDepth,.16);
assert.ok(round.getObjectByName('oculus-glass'));assert.ok(arch.getObjectByName('recessed-glazing'));
console.log('Apartment regressions passed: visible-only picking, 9-floor tour/fades, recessed window assemblies and real-world joinery dimensions.');
