import {T,scene,mesh,texture} from './kit.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {SHOPS} from './corner-data.js';
import {loadInteriors,furnishInterior} from './interior-runtime.js';
import {buildNanshanShop} from './nanshan-architecture.js';
import {createNanshanStreet} from './nanshan-street.js';
import {physicalize,M,block,finish} from './nanshan-materials.js';

function interiorFinishes(shop){
  const g=shop.root;
  if(shop.id==='coffee'){
    block(5.57,3.33,.006,0,1.8,-2.81,M.brick,g);
    for(const x of [-1.8,-.6,.6,1.8]){block(.013,.82,.018,x,.62,-1.149,M.walnut,g);block(.16,.022,.04,x+.3,.9,-1.12,M.bronze,g,.009);}
    block(.91,.20,.022,-.95,1.42,-1.345,M.steel,g,.008);
    for(const x of [-1.21,-.70]){const dial=mesh(new T.CircleGeometry(.033,24),M.cream,x,1.49,-1.324,g);block(.003,.039,.004,x,1.49,-1.32,M.iron,g);}
    for(let i=0;i<5;i++){const pastry=mesh(new T.SphereGeometry(.095,20,12),finish('#b47940',.82),1.05+i*.2,1.28,-1.45,g);pastry.scale.set(1,.65,.9);}
  }
  if(shop.id==='diner'){
    block(5.57,1.3,.006,0,1.72,-2.81,M.tile,g);
    for(const x of [-1.8,-1.25,-.7]){block(.16,.008,.25,x,1.034,-2.26,M.steel,g);}
  }
  if(shop.id==='bar'){
    for(const y of [.25,1.12])block(5.1,.034,.025,0,y,-2.796,M.walnut,g);
    block(.028,.045,4.9,-2.77,2.28,0,M.bronze,g);
  }
  for(const x of [-2.78,2.78])block(.03,.11,5.48,x,.17,0,M.walnut,g);
}
function batchRoot(root){
  root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),buckets=new Map();
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.material.transparent)return;
    let p=o;while(p&&p!==root){if(p.userData.dynamic)return;p=p.parent;}
    const key=[o.material.uuid,!!o.geometry.index,Object.keys(o.geometry.attributes).sort().join(','),o.castShadow,o.receiveShadow].join('|');
    if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);
  });
  for(const items of buckets.values()){
    if(items.length<2)continue;
    const geometries=items.map(o=>o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld))),merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());if(!merged)continue;
    const mesh=new T.Mesh(merged,items[0].material);mesh.castShadow=items[0].castShadow;mesh.receiveShadow=items[0].receiveShadow;items.forEach(o=>o.removeFromParent());root.add(mesh);
  }
}
export async function createNeighborhood(){
  const interiors=await loadInteriors();
  const shops=SHOPS.map(s=>({...s}));
  for(const shop of shops){
    buildNanshanShop(shop);furnishInterior(shop,interiors);physicalize(shop.root);batchRoot(shop.root);
    const light=new T.PointLight('#fff0d0',16,7.8,2);light.position.set(0,2.48,-.35);light.shadow.mapSize.set(512,512);light.shadow.camera.near=.1;light.shadow.camera.far=8;light.shadow.bias=-.0004;shop.root.add(light);shop.light=light;
  }
  const street=createNanshanStreet();physicalize(street);batchRoot(street);
  const shadow=texture((c,w,h)=>{const grad=c.createRadialGradient(w/2,h/2,24,w/2,h/2,w*.49);grad.addColorStop(0,'rgba(40,54,45,.28)');grad.addColorStop(1,'rgba(40,54,45,0)');c.fillStyle=grad;c.fillRect(0,0,w,h);},256,256);
  const ground=mesh(new T.PlaneGeometry(42,42),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}),3,-.323,3);ground.rotation.x=-Math.PI/2;ground.castShadow=false;
  return {shops,street,update(dt,active){let changed=false;for(const s of shops){const previous=s.doorOpen;s.doorOpen=T.MathUtils.damp(s.doorOpen,active===s.id?1:0,8,dt);s.door.position.x=-s.doorWidth*.91*s.doorOpen;changed ||= Math.abs(s.doorOpen-previous)>.0001;if(s.windowLight.castShadow!==(active===s.id)){s.windowLight.castShadow=active===s.id;changed=true;}}return changed;}};
}
