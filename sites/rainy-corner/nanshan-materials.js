import {T,mesh,texture} from './kit.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function seeded(seed=1337){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const cache=new Map();
export function finish(color,roughness=.68,metalness=0,glow=0){
  const key=[color,roughness,metalness,glow].join('|');if(!cache.has(key))cache.set(key,new T.MeshStandardMaterial({color,roughness,metalness,emissive:color,emissiveIntensity:glow}));return cache.get(key);
}
function noise(c,w,h,random,alpha=.06,count=23000){
  for(let i=0;i<count;i++){const v=random()>.5?255:0;c.fillStyle=`rgba(${v},${v},${v},${random()*alpha})`;const size=.35+random()*.9;c.fillRect(random()*w,random()*h,size,size);}
}
// Height records geometry, never the brightness of paint, mineral flecks or wood.
// Oak/walnut and gray/red masonry share their structural maps to bound GPU memory.
const heightCache=new Map();
function structuralHeight(kind){
  const type=kind==='terracotta'?'brick':kind;
  if(heightCache.has(type))return heightCache.get(type);
  const random=seeded(851),N=1024,map=texture(c=>{
    c.fillStyle='#929292';c.fillRect(0,0,N,N);
    if(type==='brick'||type==='slate'||type==='tile'){
      const cols=type==='tile'?12:type==='slate'?10:8,rows=type==='tile'?7:type==='slate'?14:24,bw=N/cols,bh=N/rows,stagger=type!=='tile';
      c.fillStyle='#5e5e5e';c.fillRect(0,0,N,N);
      for(let row=0;row<rows;row++)for(let col=-1;col<=cols;col++){
        const x=col*bw+(stagger?row%2*bw*.5:0),y=row*bh,gap=type==='tile'?1:2;
        c.fillStyle='#9a9a9a';c.fillRect(x+gap,y+gap,bw-gap*2,bh-gap*2);
        c.fillStyle='#c3c3c3';c.fillRect(x+gap+1,y+gap+1,bw-gap*2-2,bh-gap*2-2);
        if(type==='slate'){c.fillStyle='#d4d4d4';c.fillRect(x+gap+1,y+bh-5,bw-gap*2-2,2);}
      }
      if(type!=='tile')noise(c,N,N,random,.026,50000);
    }else if(type==='wood'){
      for(let i=0;i<750;i++){const x=random()*N,phase=random()*Math.PI*2,amplitude=.7+random()*2.2;c.strokeStyle=`rgba(54,54,54,${.015+random()*.05})`;c.lineWidth=.35+random()*.5;c.beginPath();for(let y=0;y<=N;y+=16){const xx=x+Math.sin(y/N*Math.PI*2+phase)*amplitude;y?c.lineTo(xx,y):c.moveTo(xx,y);}c.stroke();}
    }else noise(c,N,N,random,type==='asphalt'?.12:.045,95000);
  },N,N);
  map.name=`height:${type}`;map.colorSpace=T.NoColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;heightCache.set(type,map);return map;
}
function surface(kind,base,{bump=.013,roughness=.86,metalness=0,meters=2.4}={}){
  const random=seeded(149+kind.length*31),N=1024,W=['brick','terracotta','tile','wood','slate'].includes(kind)?2048:1024,H=kind==='wood'?1024:W;
  const map=texture(c=>{
    c.scale(W/N,H/N);
    c.fillStyle=base;c.fillRect(0,0,N,N);
    if(kind==='brick'||kind==='terracotta'){
      const rows=24,bw=N/8,bh=N/rows;c.fillStyle=kind==='brick'?'#9a9d8f':'#9d5b48';c.fillRect(0,0,N,N);
      for(let row=0;row<rows;row++)for(let col=-1;col<9;col++){
        const random=seeded(491+row*8191+((col+8)%8)*131);
        const x=col*bw+(row%2)*bw*.5,y=row*bh;
        const color=new T.Color(base).offsetHSL((random()-.5)*.024,(random()-.5)*.06,(random()-.5)*.11);c.fillStyle='#'+color.getHexString();c.fillRect(x+2,y+2,bw-4,bh-4);
        c.strokeStyle='rgba(255,255,230,.07)';c.lineWidth=.65;c.strokeRect(x+3,y+3,bw-6,bh-6);
        c.save();c.beginPath();c.rect(x+3,y+3,bw-6,bh-6);c.clip();
        for(let k=0;k<15;k++){c.fillStyle=`rgba(28,31,24,${random()*.07})`;c.fillRect(x+random()*bw,y+random()*bh,.4+random()*3,.35+random()*.8);}c.restore();
      }
    }else if(kind==='tile'){
      const cols=12,rows=7;for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        c.fillStyle='#'+new T.Color(base).offsetHSL((random()-.5)*.015,.01,(random()-.5)*.06).getHexString();c.fillRect(i*N/cols+1,j*N/rows+1,N/cols-2,N/rows-2);
        c.fillStyle='rgba(240,255,224,.06)';c.fillRect(i*N/cols+3,j*N/rows+2,N/cols-6,1);
      }
    }else if(kind==='wood'){
      for(let i=0;i<1450;i++){const x=random()*N,phase=random()*Math.PI*2,amplitude=.7+random()*3;c.strokeStyle=`rgba(${random()>.4?'39,22,9':'235,207,164'},${.012+random()*.04})`;c.lineWidth=.25+random()*.85;c.beginPath();for(let y=0;y<=N;y+=16){const xx=x+Math.sin(y/N*Math.PI*2+phase)*amplitude;y?c.lineTo(xx,y):c.moveTo(xx,y);}c.stroke();}
    }else if(kind==='slate'){
      for(let j=0;j<14;j++)for(let i=-1;i<11;i++){const random=seeded(827+j*8191+((i+10)%10)*131),x=i*N/10+(j%2)*N/20,y=j*N/14;c.fillStyle='#'+new T.Color(base).offsetHSL(0,0,(random()-.5)*.09).getHexString();c.fillRect(x+2,y+2,N/10-3,N/14-3);c.fillStyle='rgba(224,225,205,.2)';c.fillRect(x+3,y+N/14-4,N/10-4,2);}
    }else if(kind==='bark'){
      for(let i=0;i<180;i++){c.fillStyle=['#d3ccb2','#9a9b7e','#b5af8e','#777b63','#e1dac2'][i%5];c.beginPath();const x=random()*N,y=random()*N;for(let k=0;k<10;k++){const a=k*Math.PI/5,r=18+random()*55;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r*1.7);}c.fill();}
    }else if(kind==='asphalt'){
      for(let i=0;i<42000;i++){const a=random(),v=55+Math.floor(random()*65);c.fillStyle=`rgba(${v},${v},${v},${a*.65})`;c.fillRect(random()*N,random()*N,.6+random()*2.2,.6+random()*2.2);}
    }else{
      for(let i=0;i<75;i++){const x=random()*N,y=random()*N,r=15+random()*100;const gradient=c.createRadialGradient(x,y,0,x,y,r);gradient.addColorStop(0,`rgba(85,76,61,${random()*.06})`);gradient.addColorStop(1,'rgba(85,76,61,0)');c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2);}
    }
    noise(c,N,N,random,kind==='asphalt'?.13:.045,60000);
  },W,H);
  map.name=`albedo:${kind}:${base}`;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
  const bumpMap=structuralHeight(kind);
  const m=new T.MeshStandardMaterial({map,bumpMap,bumpScale:bump,roughness,metalness});m.userData.meters=meters;m.userData.wood=kind==='wood';
  if(kind==='tile'){
    const random=seeded(28),roughnessMap=texture(c=>{c.fillStyle='#ededed';c.fillRect(0,0,512,512);for(let y=0;y<7;y++)for(let x=0;x<12;x++){const v=90+Math.floor(random()*20);c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(x*512/12+.5,y*512/7+.5,512/12-1,512/7-1);}},512,512);roughnessMap.name='roughness:glazed-tile';roughnessMap.colorSpace=T.NoColorSpace;roughnessMap.wrapS=roughnessMap.wrapT=T.RepeatWrapping;m.roughnessMap=roughnessMap;m.roughness=.82;
  }
  return m;
}
export const M={
  plaster:surface('plaster','#e6dfce',{bump:.004}),
  blush:surface('blush','#dabdb1',{bump:.004}),
  brick:surface('brick','#858b7d',{bump:.018}),
  terra:surface('terracotta','#c17459',{bump:.018}),
  tile:surface('tile','#27483b',{roughness:.28,bump:.007,metalness:.12}),
  limestone:surface('stone','#bfbcae',{bump:.005}),
  pavement:surface('granite','#b9b5a6',{bump:.005,meters:1.8}),
  asphalt:surface('asphalt','#4a5051',{bump:.0015,roughness:.97,meters:3.2}),
  walnut:surface('wood','#996444',{bump:.002,roughness:.56,meters:1.4}),
  oak:surface('wood','#c09b6b',{bump:.002,roughness:.62,meters:1.4}),
  slate:surface('slate','#535b54',{bump:.016,meters:2.4}),
  bark:surface('bark','#bfb79c',{bump:.008,meters:1.3}),
  iron:finish('#263631',.42,.7),bronze:finish('#927348',.38,.62),steel:finish('#a6ada6',.3,.82),
  rubber:finish('#273031',.95),soil:finish('#514a35',1),cream:finish('#e7ddc7',.74),
  glass:new T.MeshPhysicalMaterial({color:'#afccc6',roughness:.08,metalness:.08,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide,clearcoat:1}),
  window:new T.MeshPhysicalMaterial({color:'#536e68',roughness:.18,metalness:.28,clearcoat:1}),
  lamp:new T.MeshStandardMaterial({color:'#fff1c8',emissive:'#ffcf83',emissiveIntensity:1.3,roughness:.45})
};
// Offset instanced paving UVs in world space instead of repeating one identical crop.
M.pavement.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
  #ifdef USE_INSTANCING
    vec2 stoneOffset=vec2(instanceMatrix[3].x,instanceMatrix[3].z)/1.8;
    vMapUv+=stoneOffset;
    vBumpMapUv+=stoneOffset;
  #endif`);};
export function metricUV(geometry,meters=2.4,wood=false){
  const pos=geometry.attributes.position,norm=geometry.attributes.normal,uv=geometry.attributes.uv;
  const size=new T.Vector3();if(wood){geometry.computeBoundingBox();geometry.boundingBox.getSize(size);}
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);let u,v;if(Math.abs(norm.getY(i))>.7){[u,v]=wood&&size.x>size.z?[z,x]:[x,z];}else if(Math.abs(norm.getX(i))>.7){[u,v]=wood&&size.z>size.y?[y,z]:[z,y];}else{[u,v]=wood&&size.x>size.y?[y,x]:[x,y];}uv.setXY(i,u/meters,v/meters);}return geometry;
}
export function block(w,h,d,x,y,z,material,parent,round=0){
  const m=typeof material==='string'?finish(material):material;
  const geo=round?new RoundedBoxGeometry(w,h,d,2,Math.min(round,w/3,h/3,d/3)):new T.BoxGeometry(w,h,d);
  if(m.map)metricUV(geo,m.userData.meters||2.4,m.userData.wood);return mesh(geo,m,x,y,z,parent);
}
export function physicalize(root){
  root.traverse(o=>{
    if(!o.isMesh||!o.material?.isMeshToonMaterial)return;
    const old=o.material,color='#'+old.color.getHexString();let m;
    if(color==='#805333'||color==='#b99062')m=color==='#805333'?M.walnut:M.oak;
    else if(color==='#303e3c')m=M.iron;
    else m=finish(color,.68,0,old.emissiveIntensity);
    if(old.map){m=m.clone();m.map=old.map;}else if(m.map){o.geometry=o.geometry.clone();metricUV(o.geometry,m.userData.meters,m.userData.wood);}
    o.material=m;
  });
}
