'use strict';
// Deterministic route/mechanism/clearance checks for the delivered goose app.
// This is not a substitute for the separate real-browser validation.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert'),path=require('node:path');
const THREE=require(path.join(__dirname,'../runtime/three.min.js'));
const appPath=path.join(__dirname,'app.js');
class Renderer{constructor(){this.domElement={addEventListener(){}};this.shadowMap={};this.info={render:{calls:1}};}setPixelRatio(){}setSize(){}render(){}}
const elements=new Map();
const el=id=>{if(!elements.has(id))elements.set(id,{id,style:{},dataset:{},hidden:true,textContent:'',value:'passage',classList:{add(){},remove(){},toggle(){}},children:Array.from({length:6},()=>({className:''})),appendChild(){},addEventListener(){},setAttribute(){},focus(){}});return elements.get(id);};
const canvas=()=>({width:128,height:128,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})});
const sandbox={THREE:{...THREE,WebGLRenderer:Renderer},document:{getElementById:el,createElement:t=>t==='canvas'?canvas():el('new'+Math.random()),hidden:false},window:{addEventListener(){}},innerWidth:1440,innerHeight:900,devicePixelRatio:1,matchMedia:()=>({matches:false}),requestAnimationFrame(){},performance,console};sandbox.globalThis=sandbox;
let source=fs.readFileSync(appPath,'utf8');
const tail='frame();\n})();';
assert(source.includes(tail),'expected animation entry point');
source=source.replace(tail,'globalThis.test={state,P,graph,pathTo,descriptions,scene,world,goose,crow,plane,lift,turning,upperBridge,mainWind,rotor:()=>rotorAngle,aligned,planePosition,updatePlane,updateMotion,updateMechanism,autoStep,restart,travel,dt(t){time+=t;updatePlane(t);updateMotion(t);updateMechanism(t);autoStep(t);turning.rotation.y=passageAngle;upperBridge.rotation.y=bridgeAngle;if(!state.locked&&mechanism?.type!=="lock"){brakeSlow=lerp(brakeSlow,state.disengaged?.28:1,1-Math.exp(-t*2));rotorAngle+=t*.65*brakeSlow;}mainWind.rotor.rotation.z=rotorAngle;updateQueuedActions();if(bellTime>=0){bellTime+=t;if(bellTime>=.9){state.finished=true;state.auto=false;}}world.updateMatrixWorld(true);},motion:()=>motion,mechanism:()=>mechanism,occluders};\n})();');
vm.createContext(sandbox);vm.runInContext(source,sandbox,{timeout:30000});const t=sandbox.test;
assert(t,'test hook');
assert.equal(t.pathTo('drive'),null,'closed passage blocks access');
assert.equal(t.pathTo('bell'),null,'bell cannot be reached early');
assert(t.pathTo('turn'),'starting control reachable');
t.state.auto=true;let steps=0;const seen=new Set();while(!t.state.finished&&steps<12000){t.dt(.04);seen.add(t.state.location);steps++;}
if(!t.state.finished)console.log('DEBUG_INCOMPLETE',JSON.stringify(t.state),'seen',JSON.stringify([...seen]));assert(t.state.finished,'complete route must reach bell');
for(const k of ['observe','lift','upper','wait','across','brake','bell'])assert(seen.has(k),'missing '+k);
const completedSeconds=+(steps*.04).toFixed(2);
t.restart();assert(!t.state.finished&&!t.state.passage&&!t.state.lifted&&!t.state.shortcut&&!stateSafe(t)&&!t.state.locked,'restart resets mechanisms');
function stateSafe(x){return x.state.finished;}
// Gate matrix: lift, bridge alignment, parked aircraft and remaining window.
t.restart();assert.equal(t.pathTo('across'),null);t.state.passage=true;assert(t.pathTo('lift'));assert.equal(t.pathTo('upper'),null,'lift cannot be skipped');t.state.location='upper';t.state.lifted=true;assert.equal(t.pathTo('wait'),null,'bridge must be aligned');t.state.bridge=1;assert(t.pathTo('wait'));t.state.location='wait';t.state.flight=20;assert.equal(t.pathTo('across'),null,'occupied runway closed');t.state.flight=34;assert(t.pathTo('across'));t.state.flight=53;assert.equal(t.pathTo('across'),null,'insufficient window blocks crossing');t.state.flight=58;assert.equal(t.pathTo('across'),null,'takeoff closes crossing');t.state.flight=106;t.dt(0);assert(t.pathTo('across'),'next cycle can be awaited');
// New clarity helpers: direct bridge alignment and queued crossing/lock.
t.restart();t.state.lifted=true;t.state.location='upper';t.descriptions.bridge.run();for(let i=0;i<80;i++)t.dt(.04);assert.equal(t.state.bridge,1,'bridge control aligns directly with Crossing');
t.restart();t.state.location='wait';t.state.flight=20;t.descriptions.crossing.run();assert(t.state.crossQueued&&t.state.moving===false,'unsafe crossing is queued, not started');t.state.flight=33.5;t.dt(1);assert(t.state.moving&&!t.state.crossQueued,'queued crossing starts in the next safe window');
t.restart();t.state.location='brake';t.state.disengaged=true;t.descriptions.brake.run();assert(t.state.lockQueued&&!t.state.locked,'unaligned rotor lock is queued');for(let i=0;i<400&&!t.state.locked;i++)t.dt(.04);assert(t.state.locked&&!t.state.lockQueued,'queued rotor lock engages at alignment');
// Clearance: use the goose body envelope (wings/feet included), excluding ground.
t.restart();t.state.passage=true;t.state.lifted=true;t.state.bridge=1;t.state.shortcut=true;t.state.locked=true;t.turning.rotation.y=0;t.upperBridge.rotation.y=0;t.lift.position.y=12;t.world.updateMatrixWorld(true);
const ray=new THREE.Raycaster(),collisions=[];const directions=[new THREE.Vector3(1,0,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1)];const pairs=new Set();
for(const [name,edges]of Object.entries(t.graph))for(const e of edges){const key=[name,e.to].sort().join('-');if(pairs.has(key))continue;pairs.add(key);const points=[t.P[name],...e.via,t.P[e.to]].map(p=>new THREE.Vector3(...p));for(let s=1;s<points.length;s++){const a=points[s-1],b=points[s],len=a.distanceTo(b);for(let f=.05;f<1;f+=.25/len){const p=a.clone().lerp(b,f).add(new THREE.Vector3(0,.55,0));for(const d of directions){ray.set(p,d);ray.far=.34;const hits=ray.intersectObjects(t.occluders,false);if(hits.length){collisions.push({edge:key,point:p.toArray().map(n=>+n.toFixed(2))});break;}}}}}
const planeHits=[];for(let sec=0;sec<72;sec+=.08){const p=t.planePosition(sec);for(const d of directions){ray.set(p,d);ray.far=Math.abs(d.z)>0?1.5:1.4;const hits=ray.intersectObjects(t.occluders,false);if(hits.length)planeHits.push({sec:+sec.toFixed(2)});}}
assert.equal(planeHits.length,0,'aircraft must clear architecture');
const result={routeSimulation:'passed',completedSeconds,visited:[...seen],gateMatrix:'passed',restart:'passed',gooseClearanceHits:collisions.length,clearanceSamples:collisions.slice(0,30),aircraftClearanceHits:planeHits.length,note:'Goose clearance is a sampled body envelope; real-browser visual inspection remains required.'};
fs.writeFileSync(path.join(__dirname,'../validation/simulation.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
