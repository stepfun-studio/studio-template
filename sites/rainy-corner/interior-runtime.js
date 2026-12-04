import {T,texture} from './kit.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import packedModel from './assets/interiors/interiors.glb';
import layout from './blender/interior-layout.json';
import copy from './assets/interiors/copy.json';
import {EN,onLocaleChange} from './corner-i18n.js';

export async function loadInteriors(){
  const bytes=Uint8Array.from(atob(packedModel),c=>c.charCodeAt(0));
  const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const gltf=await new GLTFLoader().parseAsync(buffer,'');
  return gltf.scene;
}

function localizedPrint(id,material){
  const entry=copy[id];if(!entry)return;
  const W=1024,H=Math.round(W/entry.aspect);
  const draw=c=>{
    const lines=entry[EN?'en':'zh-CN'];
    c.fillStyle='#ded2b7';c.fillRect(0,0,W,H);
    // Deterministic aged-paper grain beneath live bilingual lettering.
    const grain=c.createRadialGradient(W*.36,H*.3,0,W*.5,H*.5,Math.max(W,H)*.8);grain.addColorStop(0,'#efe5cc');grain.addColorStop(1,'#c3b697');c.fillStyle=grain;c.fillRect(0,0,W,H);
    let seed=143;for(let i=0;i<8000;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed/4294967296*W;seed=(seed*1664525+1013904223)>>>0;const y=seed/4294967296*H;c.fillStyle=i%3?'#655b4010':'#fff4d820';c.fillRect(x,y,.7,1.1);}
    c.strokeStyle='#7d7c6580';c.lineWidth=2;c.strokeRect(W*.035,H*.035,W*.93,H*.93);
    c.fillStyle='#39453d';c.textAlign='center';c.textBaseline='middle';const step=H*.74/lines.length;
    lines.forEach((line,i)=>{let size=Math.min(step*.4,H*.33,i?75:105);const font='"PingFang SC","Microsoft YaHei",Arial,sans-serif';c.font=`${i?500:650} ${size}px ${font}`;size*=Math.min(1,W*.84/c.measureText(line).width);c.font=`${i?500:650} ${size}px ${font}`;c.fillText(line,W/2,H*.13+step*(i+.5));});
  };
  const map=texture(draw,W,H);
  map.flipY=false;map.name=`interior-print:${EN?'en':'zh-CN'}:${id}`;material.map=map;material.needsUpdate=true;
  onLocaleChange(()=>{draw(map.image.getContext('2d'));map.name=`interior-print:${EN?'en':'zh-CN'}:${id}`;map.needsUpdate=true;});
}

export function furnishInterior(shop,asset){
  const spec=layout.rooms.find(room=>room.id===shop.id),root=asset.getObjectByName('interior-'+shop.id);
  if(!spec||!root)throw new Error(`Missing interior: ${shop.id}`);
  root.position.set(0,0,0);shop.root.add(root);shop.interior=root;
  shop.spawn=[...spec.spawn];shop.look=[...spec.look];
  shop.colliders=spec.objects.map(o=>{
    const angle=o.rot||0,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    return {x:o.p[0],z:o.p[2],w:o.s[0]*c+o.s[2]*s,d:o.s[2]*c+o.s[0]*s};
  });
  root.traverse(o=>{
    if(!o.isMesh)return;o.castShadow=o.material.name!=='Interior / glass';o.receiveShadow=true;
    if(o.userData.copyId){o.material=o.material.clone();localizedPrint(o.userData.copyId,o.material);}
    o.material.envMapIntensity=.4;
  });
  // A large window source, aligned with each shop's fixed local facade.
  const studio=shop.id==='room',key=new T.SpotLight('#ffedcb',70,10,.77,.48,2);
  key.position.set(...(studio?[-3.35,3.25,1.55]:[-1.1,3.35,3.9]));
  key.target.position.set(...(studio?[-.55,.15,-.1]:[-.8,.1,-1.55]));
  key.shadow.mapSize.set(1024,1024);key.shadow.camera.near=.12;key.shadow.bias=-.00008;key.shadow.normalBias=.015;
  shop.root.add(key,key.target);shop.windowLight=key;
}
