import * as THREE from './vendor/three.module.js';
import {Brush,Evaluator,SUBTRACTION} from './vendor/csg.js';
import {computeBoundsTree,acceleratedRaycast} from './vendor/bvh.js';
export const C={fog:0x797574,stone:0xded7cb,snow:0xfff4e6,trim:0xbcb3a7,roof:0xa49b93,red:0xb27660,gold:0xe5ad59,water:0xb3b5b4,road:0x888482};
const fogColor=new THREE.Color(C.fog), mats=new Map();
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export function material(color,extra={}){
 const key=color+JSON.stringify(extra);if(mats.has(key))return mats.get(key);
 const m=new THREE.MeshStandardMaterial({color,roughness:.88,metalness:0,...extra});
 m.onBeforeCompile=s=>{s.uniforms.heightFogColor={value:fogColor};s.vertexShader='varying float vWorldHeight;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWorldHeight=(modelMatrix*vec4(transformed,1.0)).y;');s.fragmentShader='varying float vWorldHeight;uniform vec3 heightFogColor;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\nfloat hf=1.0-smoothstep(-.2,2.7,vWorldHeight);gl_FragColor.rgb=mix(gl_FragColor.rgb,heightFogColor,hf);');};
 mats.set(key,m);return m;
}
export function mesh(g,geo,mat,x=0,y=0,z=0){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o}
export function box(g,w,h,d,x,y,z,mat=material(C.stone)){let geo;if(Math.min(w,h,d)>.16){const r=.012,s=new THREE.Shape();s.moveTo(-w/2+r,-h/2+r);s.lineTo(w/2-r,-h/2+r);s.lineTo(w/2-r,h/2-r);s.lineTo(-w/2+r,h/2-r);s.closePath();geo=new THREE.ExtrudeGeometry(s,{depth:d-r*2,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:1,steps:1});geo.translate(0,0,-d/2+r);}else geo=new THREE.BoxGeometry(w,h,d);return mesh(g,geo,mat,x,y,z)}
export function sphere(g,r,x,y,z,mat,ws=12,hs=8){return mesh(g,new THREE.SphereGeometry(r,ws,hs),mat,x,y,z)}
export function cylinder(g,r1,r2,h,x,y,z,mat,n=12){return mesh(g,new THREE.CylinderGeometry(r1,r2,h,n),mat,x,y,z)}
export function line(g,pts,color,r=.02){const curve=new THREE.CatmullRomCurve3(pts.map(p=>p.isVector3?p:V(...p)));return mesh(g,new THREE.TubeGeometry(curve,Math.max(6,pts.length*5),r,5,false),material(color));}
export function flatLine(g,pts,color,opacity=1){const m=new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity});const obj=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p=>p.isVector3?p:V(...p))),m);g.add(obj);return obj}
function archPath(x,bottom,w,h){const p=new THREE.Path();const r=w/2,y=bottom+h-r;p.moveTo(x-r,bottom);p.lineTo(x+r,bottom);p.lineTo(x+r,y);p.absarc(x,y,r,0,Math.PI,false);p.lineTo(x-r,bottom);return p}
export function archWall(g,w,h,d,x,y,z,holes=[],mat=material(C.stone)){
 const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h);s.lineTo(-w/2,h);s.closePath();
 for(const hole of holes)s.holes.push(archPath(hole[0],hole[1],hole[2],hole[3]));
 const geo=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.016,bevelThickness:.012,bevelSegments:1,curveSegments:28});geo.translate(0,0,-d/2);return mesh(g,geo,mat,x,y,z);
}
function pathGroup(g,a,b){const mid=V((a.x+b.x)/2,a.y,(a.z+b.z)/2);const gr=new THREE.Group();gr.position.copy(mid);gr.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);g.add(gr);return [gr,Math.hypot(b.x-a.x,b.z-a.z)]}
export function frieze(g,w,x,y,z,side=false){
 const gr=new THREE.Group();gr.position.set(x,y,z);if(side)gr.rotation.y=Math.PI/2;g.add(gr);
 box(gr,w,.05,.045,0,.18,0,material(C.trim));box(gr,w,.05,.045,0,-.18,0,material(C.trim));
 const count=Math.floor(w/.42),step=w/count;
 for(let i=0;i<count;i++){const xx=-w/2+(i+.5)*step;const p=[[xx-step*.43,.10,.025],[xx+step*.35,.10,.025],[xx+step*.35,-.10,.025],[xx-step*.20,-.10,.025],[xx-step*.20,.02,.025],[xx+step*.10,.02,.025]];for(let j=0;j<p.length-1;j++){const a=V(...p[j]),b=V(...p[j+1]),d=b.clone().sub(a),o=box(gr,d.length()+.025,.028,.025,(a.x+b.x)/2,(a.y+b.y)/2,.025,material(C.trim));o.rotation.z=Math.atan2(d.y,d.x);}}
}
export function arcade(g,a,b,width=1.05,bottom=-2.4,arches=6){
 const [gr,len]=pathGroup(g,a,b),h=a.y-bottom;
 const step=len/arches,holes=[];for(let i=0;i<arches;i++)holes.push([-len/2+step*(i+.5),.025,step*.80,h-.35]);
 archWall(gr,len,h,Math.min(width,.40),0,bottom-a.y,width*.26,holes);
 for(const [xx,bb,ww,hh] of holes){const rr=ww/2,yy=bottom-a.y+bb+hh-rr,zz=width*.26+.22;const points=[[xx-rr-.025,bottom-a.y+.1,zz],[xx-rr-.025,yy,zz]];for(let j=0;j<=20;j++){const angle=Math.PI-j/20*Math.PI;points.push([xx+Math.cos(angle)*(rr+.025),yy+Math.sin(angle)*(rr+.025),zz]);}points.push([xx+rr+.025,bottom-a.y+.1,zz]);line(gr,points,0xdacbad,.016);box(gr,.15,.23,.07,xx,yy+rr-.03,zz,material(C.snow));}
 box(gr,len+.07,.14,width+.14,0,0,0,material(C.snow));
 for(let i=0;i<Math.floor(len/.65);i++){const x=-len/2+(i+1)*.65;box(gr,.009,.012,width-.13,x,.077,0,material(0xd0bea0));}
 for(const zz of [-width/2,width/2])box(gr,len,.08,.075,0,.11,zz,material(C.snow));
 return gr;
}
export function stair(g,a,b,width=1,steps=12,base=-2.2){
 const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),gr=new THREE.Group();gr.position.copy(a);gr.rotation.y=-Math.atan2(dz,dx);g.add(gr);
 const dh=(b.y-a.y)/steps,dl=l/steps;gr.position.y+=.035;
 const shape=new THREE.Shape();shape.moveTo(-.02,-.38);shape.lineTo(l+.02,b.y-a.y-.38);shape.lineTo(l+.02,b.y-a.y);for(let i=steps-1;i>=0;i--){shape.lineTo(i*dl,(i+1)*dh);shape.lineTo(i*dl,i*dh);}shape.closePath();
 const geo=new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false});geo.translate(0,0,-width/2);mesh(gr,geo,material(C.stone));
 for(let i=0;i<steps;i++)box(gr,dl+.017,.035,width+.025,(i+.5)*dl,(i+1)*dh+.017,0,material(C.snow));
 for(const zz of [-width/2+.025,width/2-.025])line(gr,[[.015,.04,zz],[l-.015,b.y-a.y+.04,zz]],C.snow,.018);
 return gr;
}

// Each flight ends at the edge of a shared landing; no solid slab covers the steps.
function pathJoinery(world){
 const nodes=new Map(),profiles=[];const key=p=>p.toArray().map(n=>n.toFixed(3)).join(',');
 function port(p,distance,direction,width){const k=key(p);if(!nodes.has(k))nodes.set(k,{p:p.clone(),points:[]});const n=nodes.get(k),side=V(-direction.z,0,direction.x);for(const sign of [-1,1])n.points.push([direction.x*distance+side.x*width*.5*sign,direction.z*distance+side.z*width*.5*sign]);for(const dx of [-.15,.15])for(const dz of [-.15,.15])n.points.push([dx,dz]);}
 function ends(a,b,width,startCut,maxCut=.57){const d=b.clone().sub(a);d.y=0;const length=d.length(),cut=Math.min(maxCut,length*.29);d.normalize();const first=startCut??cut;port(a,first,d,width);port(b,cut,d.clone().negate(),width);return{a:a.clone().addScaledVector(d,first),b:b.clone().addScaledVector(d,-cut),cut,length};}
 function flight(a,b,width,steps){const e=ends(a,b,width,undefined,.34);stair(world,e.a,e.b,width,steps);profiles.push({a:a.clone(),b:b.clone(),cut:e.cut,length:e.length,steps});}
 function deck(a,b,width,bottom,arches){const e=ends(a,b,width);arcade(world,e.a,e.b,width,bottom,Math.max(1,Math.min(arches,Math.floor((e.length-2*e.cut)/.65))))}
 function dock(a,b,width){return ends(a,b,width,.95)}
 function finish(){for(const n of nodes.values()){
  const points=n.points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const lo=[],hi=[];for(const p of points){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p)}for(const p of [...points].reverse()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p)}const hull=[...lo.slice(0,-1),...hi.slice(0,-1)],shape=new THREE.Shape();hull.forEach((p,i)=>i?shape.lineTo(p[0],-p[1]):shape.moveTo(p[0],-p[1]));shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.30,bevelEnabled:false});geo.rotateX(-Math.PI/2);mesh(world,geo,material(C.stone),n.p.x,n.p.y-.24,n.p.z);
  const cap=new THREE.ShapeGeometry(shape);cap.rotateX(-Math.PI/2);mesh(world,cap,material(C.snow),n.p.x,n.p.y+.071,n.p.z);
 }}
 function height(a,b,t){const p=profiles.find(p=>(p.a.distanceToSquared(a)<1e-6&&p.b.distanceToSquared(b)<1e-6)||(p.a.distanceToSquared(b)<1e-6&&p.b.distanceToSquared(a)<1e-6));if(!p)return a.y+(b.y-a.y)*t;const r=p.cut/p.length,u=THREE.MathUtils.clamp((t-r)/(1-2*r),0,1);return a.y+(b.y-a.y)*u;}
 return{flight,deck,dock,finish,height,nodes,profiles};
}

let glowTex;
function glowTexture(){if(glowTex)return glowTex;const c=document.createElement('canvas');c.width=c.height=128;const cx=c.getContext('2d'),gr=cx.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,239,169,.8)');gr.addColorStop(.16,'rgba(255,213,112,.26)');gr.addColorStop(.42,'rgba(255,193,75,.07)');gr.addColorStop(1,'rgba(255,180,55,0)');cx.fillStyle=gr;cx.fillRect(0,0,128,128);return glowTex=new THREE.CanvasTexture(c)}
export function glow(g,x,y,z,size=1.3,strength=.65){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color:new THREE.Color(2.7,1.25,.24),opacity:strength,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.position.set(x,y,z);s.scale.set(size,size,1);g.add(s);return s}
const warmLampMaterial=new THREE.MeshBasicMaterial({color:new THREE.Color(4.8,2.5,.55),toneMapped:false});
export function lamp(g,x,y,z,scale=1){const gr=new THREE.Group();gr.position.set(x,y,z);gr.scale.setScalar(scale);g.add(gr);box(gr,.34,.15,.34,0,.075,0,material(C.snow));cylinder(gr,.065,.075,.55,0,.42,0,material(C.gold));sphere(gr,.15,0,.77,0,warmLampMaterial,20,12);cylinder(gr,.085,.10,.065,0,.625,0,material(C.gold));glow(gr,0,.77,0,2.4,.85);const light=new THREE.PointLight(0xffb639,2.9,2.8,2);light.position.set(0,.71,0);gr.add(light);return gr}
let latticeTex;
function lattice(){if(latticeTex)return latticeTex;const c=document.createElement('canvas');c.width=256;c.height=384;const x=c.getContext('2d'),fill=x.createRadialGradient(128,210,15,128,192,245);fill.addColorStop(0,'#ffcf69');fill.addColorStop(.45,'#ffc456');fill.addColorStop(1,'#e7932d');x.fillStyle=fill;x.fillRect(0,0,256,384);x.strokeStyle='#bc722c';x.lineWidth=7;x.strokeRect(10,10,236,364);x.lineWidth=4;for(let i=-3;i<6;i++){x.beginPath();x.moveTo(i*88,0);x.lineTo(i*88+256,384);x.stroke();x.beginPath();x.moveTo(i*88,0);x.lineTo(i*88-256,384);x.stroke()}x.lineWidth=6;x.strokeRect(51,80,154,224);x.strokeStyle='#ffe8a2';x.lineWidth=2;x.strokeRect(22,22,212,340);latticeTex=new THREE.CanvasTexture(c);latticeTex.colorSpace=THREE.SRGBColorSpace;return latticeTex}
export function windowLight(g,x,y,z,w=.42,h=.65,side=false){const gr=new THREE.Group();gr.position.set(x,y,z);if(side)gr.rotation.y=Math.PI/2;g.add(gr);box(gr,w+.20,h+.20,.12,0,0,-.05,material(C.snow));box(gr,w+.105,h+.105,.10,0,0,.005,material(0xad6841));const tex=lattice(),mat=new THREE.MeshBasicMaterial({map:tex,color:new THREE.Color(1.75,1.55,1.12),toneMapped:false});mesh(gr,new THREE.PlaneGeometry(w,h),mat,0,0,.061);for(const xx of [-w/2,w/2])box(gr,.025,h+.025,.08,xx,0,.075,material(C.gold));for(const yy of [-h/2,h/2])box(gr,w+.04,.025,.08,0,yy,.075,material(C.gold));box(gr,w+.25,.06,.22,0,-h/2-.085,.035,material(C.snow));box(gr,w+.21,.045,.15,0,h/2+.09,.015,material(C.snow));glow(gr,0,0,.115,w*4.6,.5);return gr}
let interiorTex;
function interiorLight(g,x,y,z,w,h){if(!interiorTex){const c=document.createElement('canvas');c.width=64;c.height=256;const ctx=c.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,256);gradient.addColorStop(0,'#a86b2c');gradient.addColorStop(.35,'#f6a72c');gradient.addColorStop(.72,'#ffc754');gradient.addColorStop(1,'#ffdc7c');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,256);interiorTex=new THREE.CanvasTexture(c);interiorTex.colorSpace=THREE.SRGBColorSpace;}const p=mesh(g,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:interiorTex,color:new THREE.Color(2.0,1.6,1.1),toneMapped:false}),x,y,z);p.castShadow=false;return p}
export function doorway(g,x,y,z,w,h){const gr=new THREE.Group();gr.position.set(x,y,z);g.add(gr);archWall(gr,w+.45,h+.28,.42,0,0,0,[[0,.02,w,h]],material(C.snow));const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-w/2);s.absarc(0,h-w/2,w/2,0,Math.PI,false);s.closePath();mesh(gr,new THREE.ShapeGeometry(s),new THREE.MeshBasicMaterial({color:0xffb52e}),0,0,-.23);glow(gr,0,h*.4,.08,2.1);return gr}
function roof(g,cx,cy,cz,size,depth,rise,pointed=false){
 const gr=new THREE.Group();gr.position.set(cx,cy,cz);g.add(gr);
 const corners=[[-size/2,-depth/2],[size/2,-depth/2],[size/2,depth/2],[-size/2,depth/2]];
 const snowMat=material(0xf0e9d7,{roughness:1,side:THREE.DoubleSide});
 const seed=cy*.73+size*1.27;
 for(let side=0;side<4;side++){
  const p=corners[side],q=corners[(side+1)%4],phase=seed+side*2.31;
  const surface=(u,v,offset=0)=>{const vv=Math.min(1,v),sc=pointed?Math.max(.001,v):.18+.82*v;return V((p[0]+(q[0]-p[0])*u)*sc,rise*Math.pow(1-vv,1.3)+.20*Math.pow(Math.abs(u-.5)*2,5)*vv*vv+.05*Math.pow(vv,7)+offset,(p[1]+(q[1]-p[1])*u)*sc);};
  const pos=[],uv=[],idx=[],nu=24,nv=14;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;pos.push(...surface(u,v).toArray());uv.push(u,v);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const k=j*(nu+1)+i;idx.push(k,k+nu+1,k+1,k+1,k+nu+1,k+nu+2);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();mesh(gr,geo,material(C.roof,{side:THREE.DoubleSide}));
  const edge=[];for(let i=0;i<=24;i++)edge.push(surface(i/24,1).toArray());
  line(gr,edge.map(v=>[v[0]*.985,v[1]-.12,v[2]*.985]),0x984b31,.055);line(gr,edge,C.red,.085);
  const tiles=Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.19);
  for(let i=0;i<tiles;i++){const v=surface((i+.5)/tiles,1);const end=sphere(gr,.035,v.x*.992,v.y-.055,v.z*.992,material(0xd79562),8,6);end.scale.y=.65;}
  for(let i=1;i<11;i++){const pts=[];for(let j=0;j<=12;j++)pts.push(surface(i/11,j/12,.012));line(gr,pts,0x968a76,.014);}
  const hip=[];for(let j=0;j<=18;j++)hip.push(surface(0,j/18,.020));line(gr,hip,0xb0a18b,.025);

  // Wind-sculpted banks follow the roof surface, with tapered margins and varying thickness.
  function bank(from,to,reach,thickness,offset){
   const vertices=[],indices=[],nx=40,ny=10,underside=[];
   for(let i=0;i<=nx;i++){const t=i/nx,u=from+(to-from)*t,envelope=Math.pow(Math.sin(t*Math.PI),.55),variation=1+.16*Math.sin(u*13+phase+offset)+.07*Math.sin(u*37+offset);
    const outer=1.031+.006*Math.sin(u*19+phase),tongue=.10*Math.exp(-Math.pow((u-(.32+.12*Math.sin(phase)))/.17,2)),inner=outer-(reach+tongue)*envelope*variation;
    for(let j=0;j<=ny;j++){const cross=j/ny,v=inner+(outer-inner)*cross;
     const pillow=Math.pow(Math.sin(cross*Math.PI),.74),height=.022+envelope*(.016+thickness*pillow*(.85+.15*Math.sin(u*17+phase))+.075*Math.pow(cross,2));
     vertices.push(...surface(u,v,height).toArray());underside.push(surface(u,v,.012));
    }
   }
   for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const k=i*(ny+1)+j;indices.push(k,k+1,k+ny+1,k+1,k+ny+2,k+ny+1);}
   // A shallow rim closes the exposed snow lip instead of a uniform white tube.
   for(let i=0;i<nx;i++){const a=i*(ny+1)+ny,b=(i+1)*(ny+1)+ny,k=vertices.length/3;vertices.push(...underside[a].toArray(),...underside[b].toArray());indices.push(a,k,b,b,k,k+1);}
   const bankGeo=new THREE.BufferGeometry();bankGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));bankGeo.setIndex(indices);bankGeo.computeVertexNormals();mesh(gr,bankGeo,snowMat);
  }
  const leeward=side===1||side===2;
  if(leeward){const split=.60+.09*Math.sin(phase);bank(.01,split,.24,.078,0);bank(split+.045,.995,.19,.065,2.1);}
  else{bank(.03,.43,.14,.060,1.4);bank(.48,.98,.19,.065,.8);}


 }
 return gr;
}
function eaveBrackets(g,x,y,z,w,d){
 const gr=new THREE.Group();gr.position.set(x,y,z);g.add(gr);
 for(let side=0;side<4;side++){const face=new THREE.Group();face.rotation.y=side*Math.PI/2;gr.add(face);const span=side%2?d:w,dep=side%2?w:d;box(face,span,.12,.14,0,-.21,dep/2-.015,material(0x9f563b));box(face,span+.08,.055,.19,0,-.12,dep/2+.035,material(C.red));const n=Math.floor(span/.34);for(let i=0;i<=n;i++){const xx=-span/2+.12+i*(span-.24)/n;box(face,.085,.23,.22,xx,-.22,dep/2+.075,material(C.red));box(face,.18,.07,.28,xx,-.10,dep/2+.105,material(0xd08a5c));box(face,.25,.055,.36,xx,-.035,dep/2+.14,material(C.red));box(face,.13,.065,.14,xx,-.32,dep/2+.045,material(0xc59163));}}
}
function pagoda(g,x,y,z,w=2.8,d=2.3,pointed=false){
 roof(g,x,y,z,w+1.1,d+1,.65);box(g,w*.74,.79,d*.72,x,y+.88,z,material(0xa85c40));
 // Luminous clerestory is tall enough to be visible between both roof layers.
 for(let side=0;side<4;side++){const face=new THREE.Group();face.position.set(x,y+.94,z);face.rotation.y=side*Math.PI/2;g.add(face);const span=(side%2?d:w)*.74,dep=(side%2?w:d)*.36;
  for(let i=-1;i<=1;i++){const xx=i*span*.30;interiorLight(face,xx,0,dep+.016,span*.21,.38);for(const dx of [-span*.115,span*.115])box(face,.032,.46,.065,xx+dx,0,dep+.035,material(C.gold));box(face,span*.245,.035,.07,xx,-.205,dep+.035,material(C.gold));}box(face,span+.06,.065,.09,0,.255,dep+.025,material(C.red));box(face,span+.09,.065,.12,0,-.255,dep+.025,material(C.red));glow(face,0,0,dep+.10,span*1.4);
 }
 roof(g,x,y+1.30,z,w+.42,d+.36,pointed?.97:.52,pointed);
 const finY=y+(pointed?2.29:1.84);box(g,.34,.09,.34,x,finY,z,material(C.snow));cylinder(g,.10,.17,.20,x,finY+.145,z,material(C.gold),4);box(g,.25,.065,.25,x,finY+.28,z,material(C.gold));cylinder(g,0,.115,pointed?.46:.22,x,finY+(pointed?.53:.42),z,material(C.gold),4);
 eaveBrackets(g,x,y,z,w,d);
 // Carved corner shoes sit below the hip ridges, without competing with the silhouette.
 for(const xx of [-1,1])for(const zz of [-1,1]){box(g,.18,.14,.18,x+xx*(w/2+.12),y-.045,z+zz*(d/2+.10),material(C.red));sphere(g,.045,x+xx*(w/2+.12),y-.08,z+zz*(d/2+.20),material(C.gold),8,6);}
}
function waterwheel(g,x,y,z){const gr=new THREE.Group();gr.position.set(x,y,z);g.add(gr);const rim=mesh(gr,new THREE.TorusGeometry(.79,.085,8,48),material(C.red));mesh(gr,new THREE.TorusGeometry(.65,.035,6,40),material(C.gold),0,0,.06);for(let i=0;i<12;i++){const spoke=box(gr,.09,1.50,.11,0,0,0,material(C.red));spoke.rotation.z=i*Math.PI/6;}const hub=cylinder(gr,.16,.16,.28,0,0,.08,material(C.gold));hub.rotation.x=Math.PI/2;sphere(gr,.11,0,0,.25,warmLampMaterial);box(g,.14,2.25,.12,x-1.02,y-.08,z-.05,material(C.red));for(const yy of [y-.65,y+.65])box(g,1.03,.12,.16,x-.54,yy,z+.12,material(C.gold));return gr}
export function rock(g,x,y,z,w,h,d,seed=3){
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const points=[];const n=7;
 for(let j=0;j<4;j++)for(let i=0;i<n;i++){const a=i/n*Math.PI*2,sc=[1,.92,.65,.21][j];points.push(V(x+Math.cos(a)*w*sc*(.8+rand()*.3)+(j===3?.35:0),y+h*[0,.38,.72,1][j]+(j>0?rand()*h*.045:0),z+Math.sin(a)*d*sc*(.8+rand()*.3)));}
 const pos=[],cols=[];const colors=[0xbfb6a0,0xd1c6b0,0xdfd2b9,0xf0e2c8,0xb4ad98].map(c=>new THREE.Color(c));
 for(let j=0;j<3;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=(j+1)*n+i,dd=(j+1)*n+(i+1)%n;for(const tri of [[a,c,b],[b,c,dd]]){const color=j===2&&rand()>.20?new THREE.Color(C.snow):colors[Math.floor(rand()*colors.length)];for(const k of tri){pos.push(...points[k].toArray());cols.push(color.r,color.g,color.b);}}}
 const cap=new THREE.Color(C.snow);for(let i=1;i<n-1;i++)for(const k of [3*n,3*n+i+1,3*n+i]){pos.push(...points[k].toArray());cols.push(cap.r,cap.g,cap.b)}
 for(let i=1;i<n-1;i++)for(const k of [0,i,i+1]){pos.push(...points[k].toArray());cols.push(colors[0].r,colors[0].g,colors[0].b)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.computeVertexNormals();const result=mesh(g,geo,material(0xffffff,{vertexColors:true,flatShading:true,side:THREE.DoubleSide}));result.userData.cliff=h>4;return result;
}
function clearCliffPath(world,route){const evaluator=new Evaluator();evaluator.attributes=['position','normal','color'];evaluator.useGroups=false;const cutters=[];for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],delta=b.clone().sub(a),horizontal=Math.hypot(delta.x,delta.z);const geo=new THREE.BoxGeometry(delta.length()+.35,2.15,1.5);const cols=new Float32Array(geo.attributes.position.count*3),color=new THREE.Color(0xc5baa3);for(let j=0;j<cols.length;j+=3){cols[j]=color.r;cols[j+1]=color.g;cols[j+2]=color.b}geo.setAttribute('color',new THREE.BufferAttribute(cols,3));const cutter=new Brush(geo);cutter.position.copy(a).lerp(b,.5).add(V(0,.85,0));cutter.quaternion.setFromAxisAngle(V(0,1,0),-Math.atan2(delta.z,delta.x));cutter.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),Math.atan2(delta.y,horizontal)));cutter.updateMatrixWorld(true);cutters.push(cutter)}for(const cliff of world.children.filter(o=>o.userData.cliff)){let brush=new Brush(cliff.geometry);brush.updateMatrixWorld(true);for(const cutter of cutters){const bounds=new THREE.Box3().setFromObject(brush),cutBounds=new THREE.Box3().setFromObject(cutter);if(bounds.intersectsBox(cutBounds)){brush=evaluator.evaluate(brush,cutter,SUBTRACTION);brush.updateMatrixWorld(true)}}cliff.geometry=brush.geometry;}}
export function grass(g,x,y,z,scale=1,seed=32){
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const pos=[],colors=[],indices=[];const shades=[0xa8aa79,0xc0ae78,0x8d9670,0xc5b58b].map(c=>new THREE.Color(c));
 for(let i=0;i<24;i++){const angle=random()*Math.PI*2,h=(.23+random()*.50)*scale,bend=(.11+random()*.36)*scale,width=(.016+random()*.022)*scale,px=x+(random()-.5)*.30*scale,pz=z+(random()-.5)*.30*scale,shade=shades[i%4];const base=pos.length/3;
  for(let j=0;j<=8;j++){const t=j/8,w=width*Math.pow(1-t,.7),cx=px+Math.cos(angle)*bend*t*t,cz=pz+Math.sin(angle)*bend*t*t,cy=y+h*(t-.16*t*t*t);for(const side of [-1,0,1]){pos.push(cx+Math.sin(angle)*w*side,cy+(side===0?.009*scale:0),cz-Math.cos(angle)*w*side);const c=shade.clone().lerp(new THREE.Color(0xdfc797),t*.27);colors.push(c.r,c.g,c.b);}}
  for(let j=0;j<8;j++)for(let k=0;k<2;k++){const n=base+j*3+k;indices.push(n,n+3,n+1,n+1,n+3,n+4);}
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();return mesh(g,geo,material(0xffffff,{vertexColors:true,side:THREE.DoubleSide}));
}
export function mergeStatic(root,exclude){root.updateMatrixWorld(true);const groups=new Map();root.traverse(o=>{if(!o.isMesh||!o.visible||o.material.isShaderMaterial||Array.isArray(o.material))return;let p=o;while(p){if(!p.visible||exclude.has(p))return;p=p.parent}const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geo.applyMatrix4(o.matrixWorld);const names=Object.keys(geo.attributes).sort(),key=o.material.uuid+names.join(',');if(!groups.has(key))groups.set(key,{material:o.material,names,items:[],objects:[]});const g=groups.get(key);g.items.push(geo);g.objects.push(o);});for(const g of groups.values()){if(g.items.length<2){g.items.forEach(x=>x.dispose());continue}const geo=new THREE.BufferGeometry();for(const name of g.names){const size=g.items.reduce((s,x)=>s+x.attributes[name].array.length,0),values=new Float32Array(size);let offset=0;for(const item of g.items){values.set(item.attributes[name].array,offset);offset+=item.attributes[name].array.length}geo.setAttribute(name,new THREE.BufferAttribute(values,g.items[0].attributes[name].itemSize))}const m=new THREE.Mesh(geo,g.material);m.castShadow=true;m.receiveShadow=true;root.add(m);g.objects.forEach(o=>o.removeFromParent());g.items.forEach(x=>x.dispose())}}
export function buildArchitecture(scene){
 const world=new THREE.Group();scene.add(world);const interactions=[];const paths=pathJoinery(world);
 // Two-tier tower at the head of the aqueduct.
 const tx=-7.1,tz=0;
 archWall(world,2.4,12.25,.34,tx,-2.1,tz+.82,[[0,.05,1.33,4.2],[0,6.9,1.28,3.65]]);
 const side=new THREE.Group();side.position.set(tx+1.16,0,tz);side.rotation.y=Math.PI/2;world.add(side);archWall(side,1.98,11.8,.14,0,-2.1,0,[[0,8.02,1.42,2.75]]);
 box(world,2.55,.20,2.18,tx,8.73,tz,material(C.snow));frieze(world,2.30,tx,8.46,tz+1.02);
 box(world,2.45,1.32,2.03,tx,9.55,tz);windowLight(world,tx-.50,9.48,1.025,.39,.62);windowLight(world,tx+.28,9.48,1.025,.39,.62);
 pagoda(world,tx,10.28,tz,2.65,2.25,true);
 box(world,.16,4.9,.13,tx+1.23,4.72,1.07,material(C.red));box(world,.28,.12,.22,tx+1.23,7.18,1.1,material(C.gold));
 // A recessed spring outlet feeds a flume inside the front arch, clear of the road behind it.
 box(world,1.09,.14,.97,tx,6.65,1.12,material(C.stone));
 archWall(world,1.08,.61,.12,tx,6.59,.63,[[0,.13,.78,.40]],material(C.stone));
 for(const xx of [tx-.51,tx+.51])box(world,.09,.19,1.30,xx,6.81,1.27,material(C.snow));
 const reservoir=mesh(world,new THREE.PlaneGeometry(.89,.92),new THREE.MeshBasicMaterial({color:0xa8b2b7,transparent:true,opacity:.85}),tx,6.735,1.12);reservoir.rotation.x=-Math.PI/2;reservoir.castShadow=false;
 const litArch=doorway(world,tx,5.3,-.88,.94,3.0);litArch.children[0].visible=false;
 const light=new THREE.PointLight(0xffb632,12,5,1.5);light.position.set(tx+.1,7.4,.05);world.add(light);
 interiorLight(world,tx,7.3,-.80,1.22,2.7);glow(world,tx,7.10,.70,2.1);
 const leftWindowWash=new THREE.PointLight(0xffb632,.8,2.5,2);leftWindowWash.position.set(tx-.1,9.47,1.23);world.add(leftWindowWash);
 for(const xx of [tx-1.07,tx+1.07]){box(world,.12,.12,.25,xx,8.85,1.02,material(C.trim));box(world,.07,.45,.08,xx,9.12,1.07,material(C.red));}
 // Raised vehicle road, with true open arch geometry.
 const roadY=5.8;arcade(world,V(-6.9,roadY,0),V(7.35,roadY,0),1.9,-2.6,6);
 box(world,1.65,.18,1.7,-7.65,roadY,0,material(C.road));
 box(world,14.35,.05,1.7,.2,roadY+.10,0,material(C.road));
 for(let x=-6.4;x<7.3;x+=.92)box(world,.44,.012,.035,x,roadY+.135,0,material(C.snow));
 for(const zz of [-.88,.88])box(world,14.4,.10,.085,.2,roadY+.17,zz,material(C.snow));
 for(const x of [-6.6,-3.5,2.8,6.1])lamp(world,x,roadY+.15,.97,.86);
 // Right gate-house, repeated eaves and warm lattice windows.
 const rx=9.35,rz=-.12;archWall(world,3.1,8.5,.34,rx,-2.4,rz+1.12,[[0,.05,1.95,6.1]]);
 arcade(world,V(7.35,roadY,0),V(9.35,roadY,0),1.9,-2.6,1);box(world,2.05,.05,1.7,8.35,roadY+.1,0,material(C.road));
 box(world,1.28,.16,1.65,9.75,roadY,0,material(C.road));
 archWall(world,3.12,2.62,.34,rx,roadY+.2,rz+1.12,[[0,.025,1.16,2.25]]);
 // Rear columns and beams complete the gate-house around the drive-through lane.
 for(const xx of [rx-1.32,rx+1.32]){box(world,.27,2.48,.29,xx,7.22,rz-1.03);box(world,.40,.12,.42,xx,6.04,rz-1.03,material(C.snow));box(world,.40,.14,.42,xx,8.36,rz-1.03,material(C.snow));}
 box(world,2.9,.22,.28,rx,8.35,rz-1.03,material(C.stone));
 for(const xx of [rx-1.42,rx+1.42]){const sideGate=new THREE.Group();sideGate.position.set(xx,0,rz);sideGate.rotation.y=Math.PI/2;world.add(sideGate);archWall(sideGate,2.35,2.62,.20,0,5.98,0,[[0,.025,1.40,2.12]]);box(world,.25,2.48,2.35,xx,7.22,rz,material(C.stone)).visible=false;}
 windowLight(world,rx-.98,7.10,rz+1.32,.43,.6);windowLight(world,rx+.99,7.10,rz+1.32,.43,.6);windowLight(world,rx+1.57,7.10,rz+.55,.46,.7,true);
 box(world,2.25,1.12,1.88,rx,8.95,rz);windowLight(world,rx-.46,8.95,rz+.96,.43,.58);windowLight(world,rx+.13,8.95,rz+.96,.43,.58);windowLight(world,rx+1.15,8.95,rz,.42,.6,true);
 roof(world,rx,8.37,rz,3.8,3.25,.67);eaveBrackets(world,rx,8.37,rz,3.05,2.58);pagoda(world,rx,9.52,rz,2.35,1.9);
 for(const xx of [rx-.75,rx+.75]){box(world,.075,1.6,.08,xx,7.45,rz+1.39,material(C.red));cylinder(world,.07,.07,.28,xx,8.2,rz+1.4,material(C.gold),8);}
 // Recessed amber transom and red jambs match the gate-house's layered entrance.
 for(const xx of [rx-.60,rx+.60]){box(world,.085,1.93,.12,xx,6.99,rz+1.34,material(C.red));box(world,.028,1.9,.035,xx+.044,6.99,rz+1.42,material(C.gold));box(world,.14,.08,.16,xx,6.055,rz+1.35,material(C.gold));}
 box(world,1.51,.12,.26,rx,8.16,rz+1.36,material(C.red));box(world,1.65,.065,.32,rx,8.25,rz+1.36,material(C.snow));
 box(world,1.18,.30,.13,rx,7.99,rz+1.27,material(C.red));
 for(let i=-2;i<=2;i++){interiorLight(world,rx+i*.22,7.99,rz+1.345,.16,.19);box(world,.025,.24,.07,rx+i*.22-.09,7.99,rz+1.38,material(C.gold));}
 for(const xx of [rx-.72,rx+.72]){box(world,.13,.15,.17,xx,8.04,rz+1.35,material(C.gold));box(world,.07,.15,.08,xx,7.89,rz+1.37,material(C.gold));}
 box(world,3.25,.18,2.76,rx,5.8,rz,material(C.snow));frieze(world,3.1,rx,5.52,rz+1.43);frieze(world,2.6,rx+1.64,5.52,rz,true);
 const glowGate=new THREE.PointLight(0xffb22e,14,4.5,1.5);glowGate.position.set(rx,7.12,rz+.3);world.add(glowGate);glow(world,rx,6.9,rz+1.16,2.7);
 interiorLight(world,rx,7.05,rz-1.14,1.10,2.12);box(world,1.12,.035,1.85,rx,5.94,rz,material(0xe7bd69,{emissive:0xffb62b,emissiveIntensity:.45}));
 for(const xx of [rx-.55,rx+.55])box(world,.045,1.66,.25,xx,6.83,rz+.91,material(0xe1b259,{emissive:0xffac28,emissiveIntensity:.2}));
 const doorArch=[];for(let i=0;i<=24;i++){const a=Math.PI-i/24*Math.PI;doorArch.push([rx+Math.cos(a)*.575,7.695+Math.sin(a)*.575,rz+1.30]);}line(world,doorArch,0xdbb66b,.028);
 for(const [xx,yy,zz]of [[rx,8.95,rz+1.18],[rx+1.73,7.16,rz+.5]]){const wash=new THREE.PointLight(0xffba3b,.8,2.4,2);wash.position.set(xx,yy,zz);world.add(wash);}
 // Foreground animal promenade: a deliberately frontal diagonal in plan.
 const frontOffset=V(2.05,1.89,3.0);
 const frontA=V(-1.0,1.15,4.65).add(frontOffset),frontB=V(5.8,1.15,0).add(frontOffset);
 paths.deck(frontA,frontB,1.05,-2.5,7);
 const tilePos=frontB.clone();
 const tile=new THREE.Group();tile.position.copy(tilePos).add(V(0,.15,0));tile.rotation.y=-Math.atan2(frontB.z-frontA.z,frontB.x-frontA.x);world.add(tile);
 box(tile,1.28,.07,1.12,0,0,0,material(C.snow));box(tile,1.1,.06,.95,0,.055,0,material(C.red));const disc=cylinder(tile,.20,.23,.07,0,.13,0,material(C.gold),32);cylinder(tile,.085,.085,.025,0,.18,0,material(C.snow),24);
 interactions.push({object:tile,type:'bridge'});
 const leftLand=V(-3.0,2.7,4.65).add(frontOffset),leftTurn=V(-3.2,2.7,3.55).add(frontOffset),leftUpper=V(-4.8,4.2,1.5).add(frontOffset);paths.flight(frontA,leftLand,1.05,12);paths.deck(leftLand,leftTurn,1.15,-2,1);paths.flight(leftTurn,leftUpper,1.05,12);paths.flight(V(-5.9,4.2,2.95),leftUpper,1.05,12);
 archWall(world,2.4,6.5,.3,-7.1,-2.2,1.8,[[0,.05,1.45,5.1]]);frieze(world,2.35,-7.1,4.08,2.0);
 // Waterwheel, with space below the upper road.
 box(world,2.15,1.9,.42,-5.67,4.7,1.10);const wheel=waterwheel(world,-5.67,4.76,1.43);
 interactions.push({object:wheel,type:'water'});
 // The migration begins beside the cascade and crosses its spillway before the stairs.
 const waterStart=V(-9.4,4.2,2.24),waterWait=V(-7.9,4.2,2.24),waterExit=V(-6.4,4.2,2.24);
 arcade(world,V(-13.2,4.2,2.24),V(-8.05,4.2,2.24),1.06,-1.6,3);
 arcade(world,V(-8.05,4.2,2.24),waterExit,.98,-1.6,2);
 paths.deck(waterExit,V(-5.9,4.2,2.95),1.00,-1.6,1);
 lamp(world,-12.2,4.34,2.82,.78);grass(world,-12.54,4.31,1.90,.62,92);
 // A long pivoting span leaves a readable opening before docking with the stairs.
 const stairsBase=V(7.85,frontB.y,7.2),stairsMid=V(10.75,4.44,7.2),nearMid=V(12.0,4.44,5.4),nearTop=V(9.35,5.98,1.72);
 const docks=paths.dock(frontB,stairsBase,1.10),bridgeLength=docks.a.distanceTo(docks.b),bridgeHeading=-Math.atan2(docks.b.z-docks.a.z,docks.b.x-docks.a.x),bridge=new THREE.Group();bridge.position.copy(docks.a).add(V(0,.07,0));world.add(bridge);
 const bridgeDeck=new THREE.Group();bridge.add(bridgeDeck);
 box(bridgeDeck,bridgeLength-.035,.165,1.06,bridgeLength*.5,-.1375,0,material(C.red));box(bridgeDeck,bridgeLength-.035,.055,1.08,bridgeLength*.5,-.0275,0,material(C.snow));
 for(const zz of [-.48,.48]){box(bridgeDeck,bridgeLength-.10,.035,.045,bridgeLength*.5,.018,zz,material(C.gold));box(bridgeDeck,bridgeLength-.08,.09,.055,bridgeLength*.5,-.15,zz,material(0x9e593d));}
 for(let i=1;i<5;i++)box(bridgeDeck,.015,.006,.91,bridgeLength*i/5,.004,0,material(C.trim));
 cylinder(world,.24,.24,.16,docks.a.x,frontB.y-.14,docks.a.z,material(C.gold),24);
 for(const p of [docks.a,docks.b])box(world,.065,.12,1.20,p.x,frontB.y-.015,p.z,material(C.trim)).rotation.y=bridgeHeading;
 const dockGlowMaterial=new THREE.MeshBasicMaterial({color:0xffc766,transparent:true,opacity:0,depthWrite:false});
 const dockLights=[docks.a,docks.b].map(p=>{const o=box(world,.035,.012,1.06,p.x,frontB.y+.085,p.z,dockGlowMaterial);o.rotation.y=bridgeHeading;return o;});
 let bridgeProgress=0;bridge.rotation.y=bridgeHeading+Math.PI/2;
 function setBridgeProgress(value){bridgeProgress=THREE.MathUtils.clamp(value,0,1);const turn=THREE.MathUtils.smoothstep(bridgeProgress,0,.82),settle=THREE.MathUtils.smoothstep(bridgeProgress,.82,1);bridge.rotation.y=bridgeHeading+(1-turn)*Math.PI/2;bridgeDeck.position.y=Math.sin(Math.PI*turn)*.14+(1-settle)*.035*turn;dockGlowMaterial.opacity=bridgeProgress>=1?.8:bridgeProgress>.8?.28:0;}
 paths.flight(stairsBase,stairsMid,1.15,12);paths.deck(stairsMid,nearMid,1.2,-2,1);paths.flight(nearMid,nearTop,1.15,18);paths.deck(nearTop,V(9.35,5.98,.95),1.18,-2.5,1);
 lamp(world,frontA.x-.35,frontA.y+.15,frontA.z+.3,.9);lamp(world,leftLand.x-.45,leftLand.y+.10,leftLand.z,.85);lamp(world,frontB.x+.48,frontB.y+.15,frontB.z+.85,.9);lamp(world,nearMid.x+.45,nearMid.y+.13,nearMid.z,.85);
 // Backdrop mountain, cut into large matte planes, with stair landings attached.
 rock(world,-.2,-2.3,-5.75,3.0,14.6,2.1,11);rock(world,2.0,-2.4,-6.2,2.6,10.5,1.7,41);rock(world,-2.7,-2.2,-4.9,1.65,11.0,1.25,4);rock(world,-3.65,-2.2,-3.5,1.35,9.2,1.0,24);rock(world,-1.25,6.7,-5.8,1.15,4.9,1,31);rock(world,-4.75,-2.2,-3.45,1.05,8.25,.7,65);
 const backStart=V(-4.8,5.98,-1.6),back1=V(-4.4,7.45,-3.1),back2=V(-1.9,7.45,-3.1),back3=V(-1.9,8.95,-4.95),back4=V(.35,10.65,-4.15);
 paths.deck(V(-5.1,5.98,-.2),backStart,1.05,-1,1);paths.flight(backStart,back1,1.02,12);paths.deck(back1,back2,1.02,-1.5,2);paths.flight(back2,back3,1.02,12);paths.flight(back3,back4,1.02,13);
 const terraceWall=new THREE.Shape();terraceWall.moveTo(-1.3,0);terraceWall.lineTo(1.3,0);terraceWall.lineTo(1.3,1.65);terraceWall.lineTo(-1.3,1.65);terraceWall.closePath();for(let i=0;i<6;i++){const hole=new THREE.Path();hole.absarc(-1.02+i*.408,1.13,.075,0,Math.PI*2,true);terraceWall.holes.push(hole)}mesh(world,new THREE.ExtrudeGeometry(terraceWall,{depth:.15,bevelEnabled:false,curveSegments:16}),material(C.stone),-3.15,5.68,-2.72);frieze(world,2.45,-3.15,7.13,-2.55);
 const gateDirection=back4.clone().sub(back3).setY(0).normalize(),gateLanding=back4.clone().addScaledVector(gateDirection,.82);paths.deck(back4,gateLanding,1.10,8.7,1);const gate=doorway(world,gateLanding.x,gateLanding.y,gateLanding.z,.85,1.4);gate.rotation.y=Math.atan2(-gateDirection.x,-gateDirection.z);interactions.push({object:gate,type:'gate'});box(world,.65,.14,.64,-5.02,7.45,-3.32,material(C.snow));lamp(world,-5.02,7.55,-3.32,.85);
 // Landing slabs share the same boundaries as flights and remain below the treads.
 paths.finish();
 // Signal is one of the existing architectural lamps, not a UI overlay.
 const signal=lamp(world,6.65,5.98,-1.14,1.05);interactions.push({object:signal,type:'signal'});
 // Low rocks and sparse stylized reeds blend into fog.
 rock(world,-8.6,-1.4,3.45,.7,2.4,.55,7);grass(world,-8.6,.95,3.45);rock(world,9.7,-1.6,.75,.65,2.4,.5,19);grass(world,9.7,.75,.75);
 // Water, a small flowing ribbon rather than a large ground plane.
 let waterReduced=false;const flow={value:1};
 const fallMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:{value:0},flow},vertexShader:'uniform float time;uniform float flow;varying vec2 vUv;varying float vY;void main(){vUv=uv;vec3 p=position;p.x=(p.x+7.06)*(.12+.88*flow)-7.06;p.x+=sin(uv.y*19.-time*4.+uv.x*6.)*.003*uv.y;vec4 w=modelMatrix*vec4(p,1.0);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'uniform float time;uniform float flow;varying vec2 vUv;varying float vY;void main(){float column=floor(vUv.x*7.);float lane=fract(vUv.x*7.);float strand=1.-smoothstep(.025,.070,abs(lane-.5));float phase=fract(vUv.y*4.5-time*1.05+column*.137);float longDash=smoothstep(.015,.04,phase)*(1.-smoothstep(.405,.43,phase));float shortDash=smoothstep(.615,.64,phase)*(1.-smoothstep(.76,.785,phase));float streak=max(longDash,shortDash)*strand;float shade=sin(vUv.x*21.)*.007;vec3 color=mix(vec3(.18,.20,.22)+shade,vec3(.75,.77,.78),streak*.72);float edge=smoothstep(0.,.035,vUv.x)*(1.-smoothstep(.965,1.,vUv.x));float foot=1.-smoothstep(.95,1.,vUv.y)*.25;float deck=smoothstep(.03,.14,abs(vY-4.24));gl_FragColor=vec4(color,edge*.91*foot*(.20+.80*flow)*deck);}' });
 const fallGeo=new THREE.PlaneGeometry(.83,1,12,60),fp=fallGeo.attributes.position;for(let i=0;i<fp.count;i++){const uv=fallGeo.attributes.uv,v=1-uv.getY(i);let yy,zz;if(v<.10){yy=6.735;zz=.74+v*10*1.25}else if(v<.18){const a=(v-.10)/.08*Math.PI/2;yy=6.735-.25*(1-Math.cos(a));zz=1.99+.25*Math.sin(a)}else{yy=6.485-(v-.18)/.82*6.785;zz=2.24}fp.setXYZ(i,fp.getX(i)-7.06,yy,zz);uv.setY(i,v)}fallGeo.computeVertexNormals();
 const fall=mesh(world,fallGeo,fallMat);fall.castShadow=false;fall.receiveShadow=false;
 for(const xx of [-7.53,-6.59])line(world,[[xx,6.80,.75],[xx,6.80,1.98],[xx,6.62,2.24]],C.snow,.027);
 const poolMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float time;varying vec2 vUv;void main(){vec2 p=(vUv-.5)*2.;float d=length(p*vec2(.92,1.12));float mask=pow(1.-smoothstep(.10,.96,d),1.7);float wave=pow(.5+.5*sin(p.y*48.+p.x*5.-time*.7),40.)*.022;vec3 c=mix(vec3(.29,.29,.30),vec3(.37,.36,.36),vUv.y)+wave;gl_FragColor=vec4(c,mask*.55);}' });
 const stream=mesh(world,new THREE.PlaneGeometry(8.5,5.8),poolMat,-5.5,-.32,3.3);stream.rotation.x=-Math.PI/2;stream.castShadow=false;
 // Water continues below the arcade and emerges through its open bays, then fades into the mist.
 const outletPath=new THREE.CatmullRomCurve3([V(-6.9,-.31,2.4),V(-4.6,-.31,3.0),V(.4,-.31,3.4),V(4.4,-.31,3.4),V(7.5,-.31,3.9),V(9.5,-.31,5.1),V(12,-.31,5.8)],false,'centripetal');
 const outletGeo=new THREE.PlaneGeometry(1,1,100,8),op=outletGeo.attributes.position,ou=outletGeo.attributes.uv;
 for(let i=0;i<op.count;i++){const t=ou.getX(i),across=ou.getY(i),p=outletPath.getPoint(t),tangent=outletPath.getTangent(t),normal=V(-tangent.z,0,tangent.x);p.addScaledVector(normal,(across-.5)*1.85);op.setXYZ(i,p.x,p.y,p.z);}outletGeo.computeVertexNormals();
 const outletMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:fallMat.uniforms.time},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float time;varying vec2 vUv;void main(){float side=abs(vUv.y-.5)*2.;float fade=smoothstep(0.,.12,vUv.x)*(1.-smoothstep(.73,1.,vUv.x));float edge=1.-smoothstep(.65,1.,side);float lane=pow(.5+.5*cos(vUv.y*30.+sin(vUv.x*16.)*.18),80.);float dash=smoothstep(.25,.38,sin(vUv.x*65.-time*1.5+vUv.y*9.));float stripe=lane*dash;vec3 col=mix(vec3(.32,.32,.33),vec3(.74,.74,.72),stripe*.65);gl_FragColor=vec4(col,fade*edge*(.22+stripe*.30));}'});
 const outlet=mesh(world,outletGeo,outletMat);outlet.castShadow=false;
 const foam=[],ripples=[];for(let i=0;i<26;i++){const x=-7.06+Math.sin(i*5.2)*.48,z=2.28+Math.cos(i*2.7)*.26;const o=mesh(world,new THREE.CircleGeometry(.025+(i%4)*.012,9),new THREE.MeshBasicMaterial({color:0xf3efd9,transparent:true,opacity:.55,depthWrite:false}),x,-.29,z);o.rotation.x=-Math.PI/2;foam.push(o)}
 for(let i=0;i<3;i++){const r=mesh(world,new THREE.RingGeometry(.42,.432,64),new THREE.MeshBasicMaterial({color:0xe6e8cb,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}),-7.06,-.28,2.27);r.rotation.x=-Math.PI/2;world.add(r);ripples.push(r)}
 const splashPositions=new Float32Array(30*3);const splashGeo=new THREE.BufferGeometry();splashGeo.setAttribute('position',new THREE.BufferAttribute(splashPositions,3));const splash=new THREE.Points(splashGeo,new THREE.PointsMaterial({color:0xf3f2dc,size:.025,transparent:true,opacity:.6,depthWrite:false}));world.add(splash);
 const route=[waterStart,waterWait,waterExit,V(-5.9,4.2,2.95),leftUpper,leftTurn,leftLand,frontA,frontB,stairsBase,stairsMid,nearMid,nearTop,V(9.35,5.98,-.05),V(6.25,5.98,.60),V(-5.1,5.98,.60),backStart,back1,back2,back3,back4];
 const checkpoints={waterWait:1,waterExit:2,bridge:8,road:14,roadExit:16,gate:20};
 const beacons=[];for(const [index,type]of [[2,'walk'],[8,'walk'],[14,'walk'],[16,'walk'],[20,'walk']]){const p=route[index],gr=new THREE.Group();gr.position.copy(p).add(V(0,.13,0));world.add(gr);const ring=mesh(gr,new THREE.RingGeometry(.14,.18,32),new THREE.MeshBasicMaterial({color:0xffd46c,transparent:true,opacity:.84,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;gr.visible=false;beacons.push({object:gr,index});interactions.push({object:gr,type,index});}
 clearCliffPath(world,[backStart,back1,back2,back3,back4,gateLanding]);
 const gatePanel=gate.children.find(o=>o.isMesh&&o.geometry.type==='ShapeGeometry'),gateBloom=gate.children.find(o=>o.isSprite),gateLight=new THREE.PointLight(0xffb936,0,4.2,2);
 gateLight.position.set(0,.55,.28);gate.add(gateLight);
 // Both sides remain warm when the viewer orbits around the mountain gate.
 gatePanel.material.side=THREE.DoubleSide;gatePanel.material.toneMapped=false;
 gateBloom.position.set(0,.63,.29);gateBloom.scale.set(2.65,2.8,1);
 const gateBackBloom=glow(gate,0,.63,-.30,2.65,.65);
 const gateWash=mesh(gate,new THREE.PlaneGeometry(1.04,1.5),new THREE.MeshBasicMaterial({map:glowTexture(),color:0xffbd55,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}),0,.085,.62);gateWash.rotation.x=-Math.PI/2;gateWash.castShadow=false;gateWash.receiveShadow=false;
 let gateLevel=0,gateTarget=0;const gateDark=new THREE.Color(0xffc561),gateWarm=new THREE.Color(1.6,.93,.24);
 mergeStatic(world,new Set([wheel,bridge,...dockLights,fall,stream,...foam,...ripples,...interactions.map(i=>i.object)]));
 // Raycast the actual tread/landing geometry, accelerated once at construction.
 const colliders=[];world.updateMatrixWorld(true);world.traverse(o=>{if(!o.isMesh||!o.visible||o.material?.transparent||o.material?.isShaderMaterial)return;let p=o;while(p){if(!p.visible)return;p=p.parent}if(!o.geometry.boundsTree)computeBoundsTree.call(o.geometry);o.raycast=acceleratedRaycast;colliders.push(o)});
 const groundRay=new THREE.Raycaster(),down=V(0,-1,0),normal=V(0,1,0);groundRay.far=1.15;
 function surfaceAt(x,z,hint){groundRay.set(V(x,hint+.48,z),down);const hits=groundRay.intersectObjects(colliders,false);for(const h of hits){if(!h.face)continue;normal.copy(h.face.normal).transformDirection(h.object.matrixWorld);if(normal.y>.55)return h.point.y}return hint;}
 const rhythmMaterials=new Map(),rhythmLights=[],rhythmGlows=[];world.traverse(o=>{if(o.isPointLight)rhythmLights.push([o,o.intensity]);if(o.isSprite)rhythmGlows.push([o,o.material.opacity]);if(o.material?.emissiveIntensity>0&&!rhythmMaterials.has(o.material))rhythmMaterials.set(o.material,o.material.emissiveIntensity)});
 const rhythmUniform={value:0};for(const m of [fallMat,poolMat,outletMat]){m.uniforms.rhythm=rhythmUniform;m.fragmentShader='uniform float rhythm;'+m.fragmentShader.replace(/gl_FragColor=vec4\((color|c|col),/,'gl_FragColor=vec4($1*(1.+rhythm*.16),');}
 function setRhythm(pulse,energy){const amount=.13*pulse+.045*energy;for(const [l,base]of rhythmLights)l.intensity=base*(1+amount);for(const [m,base]of rhythmMaterials)m.emissiveIntensity=base*(1+amount);for(const [g,base]of rhythmGlows)g.material.opacity=base*(1+amount*.7);const warmth=.48+.52*gateLevel;gateBloom.material.opacity*=warmth;gateBackBloom.material.opacity*=warmth;gateLight.intensity=(2.5+4*gateLevel)*(1+amount);gateWash.material.opacity=(.20+.24*gateLevel)*(1+amount*.4);gatePanel.material.color.copy(gateDark).lerp(gateWarm,gateLevel);rhythmUniform.value=pulse;}
 const support={surfaceAt,colliders,setRhythm,setGateLit(value){gateTarget=value?1:0;},get gateIllumination(){return gateLevel;}};
 return {...support,get gateIllumination(){return gateLevel;},world,roadY,wheel,bridge,setBridgeProgress,get bridgeProgress(){return bridgeProgress;},get bridgeReady(){return bridgeProgress>=1;},pathHeight:paths.height,pathProfiles:paths.profiles,landings:[...paths.nodes.values()].map(n=>n.p.toArray()),fallMat,foam,route,checkpoints,interactions,beacons,signal,gate,setWaterSafe(safe){waterReduced=safe;},get waterFlow(){return flow.value;},update(t,dt){gateLevel=THREE.MathUtils.damp(gateLevel,gateTarget,3,dt||.016);flow.value=THREE.MathUtils.damp(flow.value,waterReduced?.12:1,2.8,dt||.016);wheel.rotation.z-=dt*(waterReduced?.13:.42);fallMat.uniforms.time.value=t;poolMat.uniforms.time.value=t;foam.forEach((o,i)=>{o.scale.setScalar(.7+Math.sin(t*2.5+i)*.3);o.material.opacity=.28+Math.sin(t*3+i)*.17;});ripples.forEach((r,i)=>{const phase=(t*.45+i/3)%1;r.scale.set(1+phase*1.8,.65+phase*1.2,1);r.material.opacity=(1-phase)*.26});for(let i=0;i<30;i++){const p=(t*.9+i*.173)%1;splashPositions[i*3]=-7.06+Math.sin(i*4.8)*p*.55;splashPositions[i*3+1]=-.28+Math.sin(p*Math.PI)*.38;splashPositions[i*3+2]=2.24+Math.cos(i*3.2)*p*.32}splashGeo.attributes.position.needsUpdate=true;}};
}
