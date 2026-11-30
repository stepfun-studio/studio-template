import * as THREE from '../vendor/three.module.js';
const C={trim:0xcbb899,gold:0xe8b56b,red:0xc37d61};const V=(x,y,z)=>new THREE.Vector3(x,y,z),cache=new Map();
function material(color,extra={}){const key=color+JSON.stringify(extra);if(!cache.has(key))cache.set(key,new THREE.MeshStandardMaterial({color,roughness:.94,...extra}));return cache.get(key)}
function mesh(g,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m}
function sphere(g,r,x,y,z,mat,ws=12,hs=8){return mesh(g,new THREE.SphereGeometry(r,ws,hs),mat,x,y,z)}
function cylinder(g,a,b,h,x,y,z,mat,n=12){return mesh(g,new THREE.CylinderGeometry(a,b,h,n),mat,x,y,z)}
function box(g,w,h,d,x,y,z,mat){return mesh(g,new THREE.BoxGeometry(w,h,d),mat,x,y,z)}
function glow(){return null}
function ellipsoid(g,x,y,z,rx,ry,rz,mat){const m=sphere(g,1,x,y,z,mat,12,8);m.scale.set(rx,ry,rz);return m}
function loft(g,rings,mat){const pos=[],ids=[],cols=[],n=24;for(let i=0;i<rings.length;i++){const [x,y,ry,rz]=rings[i];for(let j=0;j<=n;j++){const a=j/n*Math.PI*2;pos.push(x,y+Math.cos(a)*ry,Math.sin(a)*rz);const k=(Math.cos(a)+1)/2,c=new THREE.Color().lerpColors(new THREE.Color(0xffefde),new THREE.Color(0xdfb89f),Math.pow(k,2));if(x<-.27)c.lerp(new THREE.Color(0xffeddb),Math.min(.7,(-x-.27)*5));cols.push(c.r,c.g,c.b);}}for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const p=i*(n+1)+j;ids.push(p,p+1,p+n+1,p+1,p+n+2,p+n+1)}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.setIndex(ids);geo.computeVertexNormals();return mesh(g,geo,mat);}
function antelope(){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const fur=material(0xe5c2a7),cream=material(0xffedda),dark=material(0x85756d),hoof=material(0x635c57),skin=material(0xffffff,{vertexColors:true,roughness:.94});
 loft(body,[[-.42,.58,.018,.017],[-.35,.59,.12,.105],[-.24,.59,.16,.145],[-.08,.57,.145,.135],[.1,.58,.14,.124],[.25,.61,.17,.127],[.34,.64,.11,.09],[.38,.66,.035,.04]],skin);
 const neck=new THREE.Group();neck.position.set(.25,.64,0);neck.rotation.z=-.60;body.add(neck);
 const neckMesh=cylinder(neck,.05,.095,.29,0,.12,0,fur,16);ellipsoid(neck,-.015,.03,0,.082,.12,.095,fur);ellipsoid(neck,.037,.11,0,.030,.14,.052,cream);
 const head=new THREE.Group();head.position.set(.425,.865,0);head.scale.setScalar(.9);body.add(head);
 loft(head,[[-.07,.035,.025,.029],[-.035,.035,.067,.064],[.055,.018,.065,.063],[.135,-.020,.041,.045],[.195,-.043,.027,.032],[.21,-.044,.006,.016]],skin);
 const jaw=ellipsoid(head,.107,-.040,0,.098,.022,.043,cream);jaw.rotation.z=-.18;
 const ears=[];
 for(const side of [-1,1]){
  const ear=new THREE.Group();ear.position.set(-.035,.075,side*.035);ear.rotation.x=side*.65;ear.rotation.z=.24;ear.scale.setScalar(.78);head.add(ear);
  const shape=new THREE.Shape();shape.moveTo(-.016,0);shape.bezierCurveTo(-.055,.07,-.04,.15,0,.18);shape.bezierCurveTo(.04,.15,.05,.05,.016,0);shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth:.012,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:12});mesh(ear,geo,fur);const inner=mesh(ear,new THREE.ShapeGeometry(shape),material(0xb89973,{side:THREE.DoubleSide}),0,.017,.018);inner.scale.set(.55,.74,1);ears.push(ear);
  ellipsoid(head,.068,.026,side*.056,.020,.014,.009,cream);ellipsoid(head,.074,.031,side*.064,.009,.009,.006,material(0x25251e,{roughness:.19}));ellipsoid(head,.077,.035,side*.070,.0027,.0027,.002,material(0xfff3d8));
  const streak=ellipsoid(head,.113,.003,side*.051,.043,.007,.006,dark);streak.rotation.z=-.35;
  ellipsoid(head,.186,-.028,side*.030,.010,.005,.003,dark);
 }
 const legs=[];
 for(let i=0;i<4;i++){const front=i<2,side=i%2?1:-1;const hip=new THREE.Group();hip.position.set(front?.255:-.265,.52,side*.084);body.add(hip);ellipsoid(hip,front?0:-.02,-.045,0,front?.035:.052,.11,.039,fur);cylinder(hip,.028,.020,.25,0,-.125,0,fur,12);const knee=new THREE.Group();knee.position.y=-.25;hip.add(knee);sphere(knee,.024,0,0,0,fur,12,8);cylinder(knee,.016,.010,.245,0,-.1225,0,dark,12);sphere(knee,.015,0,-.23,0,dark,10,8);for(const zz of [-.009,.009]){const foot=ellipsoid(knee,.013,-.253,zz,.027,.020,.010,hoof);foot.rotation.z=.12;}legs.push({hip,knee,phase:[0,Math.PI,Math.PI+.25,.25][i]});}
 const tail=ellipsoid(body,-.425,.56,0,.055,.025,.026,cream);tail.rotation.z=.3;
 return{root,body,head,legs,pose(t,walk,distance=0,slope=0){const gait=distance*Math.PI*2/.56;body.position.y=walk?Math.sin(gait*2)*.006:Math.sin(t*1.4)*.002;head.rotation.z=walk?Math.sin(gait*.5)*.018:Math.sin(t*.45)*.03;ears.forEach((e,i)=>e.rotation.z=.24+Math.sin(t*.8+i*2)*.045);legs.forEach((leg,i)=>{const phase=gait+leg.phase,s=Math.sin(phase),dx=walk?s*.14:0,dy=-.49+(walk?Math.max(0,Math.cos(phase))*.065:0)+slope*leg.hip.position.x;const r=Math.min(.499,Math.hypot(dx,dy)),k=Math.acos(THREE.MathUtils.clamp((r*r-.25*.25-.25*.25)/(.125),-1,1));leg.hip.rotation.z=Math.atan2(dx,-dy)-Math.atan2(.25*Math.sin(k),.25+.25*Math.cos(k));leg.knee.rotation.z=k;});tail.rotation.y=Math.sin(t*1.3)*.2;}};
}

function car(color,truck=false){
 const gr=new THREE.Group(),paint=material(color),tire=material(0x4b4942),glass=material(0x777e74);
 box(gr,truck?1.55:1.1,.24,.51,0,.22,0,paint);
 if(truck){box(gr,1.05,.73,.60,-.22,.65,0,material(0xe9e1c9));box(gr,.4,.4,.51,.55,.41,0,material(0xc6c5b4));box(gr,.025,.22,.42,.76,.50,0,glass);}
 else{const cab=box(gr,.62,.26,.45,-.05,.45,0,paint);for(const zz of [-.23,.23]){box(gr,.25,.18,.018,-.20,.47,zz,glass);box(gr,.24,.18,.018,.10,.47,zz,glass)}box(gr,.02,.17,.39,.27,.47,0,glass);}
 const axles=truck?[-.53,.52]:[-.34,.34],wheels=[];
 for(const xx of axles)for(const zz of [-.27,.27]){const o=cylinder(gr,.12,.12,.065,xx,.12,zz,tire,12);o.rotation.x=Math.PI/2;wheels.push(o);const hub=cylinder(gr,.06,.06,.071,xx,.12,zz,material(C.trim),12);hub.rotation.x=Math.PI/2;}
 for(const zz of [-.17,.17]){const x=truck?.81:.56;box(gr,.02,.065,.075,x,.25,zz,material(0xffc545,{emissive:0xffa526,emissiveIntensity:1.1}));glow(gr,x+.04,.25,zz,.35);box(gr,.02,.055,.08,truck?-.79:-.56,.25,zz,material(C.red,{emissive:0xd04e2a,emissiveIntensity:.3}));}
 gr.traverse(o=>{if(o.isMesh||o.isSprite){o.material=o.material.clone();o.material.transparent=true;o.userData.baseOpacity=o.material.opacity;}});return{root:gr,wheels};
}

export {antelope,car};
