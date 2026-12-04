import * as THREE from './vendor/three.module.js';
import {C,V,material,mesh,box,sphere,cylinder,glow} from './architecture.js';

function ellipsoid(g,x,y,z,rx,ry,rz,mat){const m=sphere(g,1,x,y,z,mat,12,8);m.scale.set(rx,ry,rz);return m}
function loft(g,rings,mat){const pos=[],ids=[],cols=[],n=24;for(let i=0;i<rings.length;i++){const [x,y,ry,rz]=rings[i];for(let j=0;j<=n;j++){const a=j/n*Math.PI*2;pos.push(x,y+Math.cos(a)*ry,Math.sin(a)*rz);const k=(Math.cos(a)+1)/2,c=new THREE.Color().lerpColors(new THREE.Color(0xf2e1b8),new THREE.Color(0xc4aa75),Math.pow(k,2));if(x<-.27)c.lerp(new THREE.Color(0xf0e3bd),Math.min(.7,(-x-.27)*5));cols.push(c.r,c.g,c.b);}}for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const p=i*(n+1)+j;ids.push(p,p+1,p+n+1,p+1,p+n+2,p+n+1)}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.setIndex(ids);geo.computeVertexNormals();return mesh(g,geo,mat);}
function antelope(){
 const root=new THREE.Group(),body=new THREE.Group();root.add(body);
 const fur=material(0xd9bd83),cream=material(0xf1e1b6),dark=material(0x6d5a42),hoof=material(0x4f4537),skin=material(0xffffff,{vertexColors:true,roughness:.94});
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
 return{root,body,head,legs,pose(t,walk,distance=0,slope=0,ground=null){const gait=distance*Math.PI*2/.56;body.position.y=walk?Math.sin(gait*2)*.004:Math.sin(t*1.4)*.008;body.updateWorldMatrix(true,false);head.rotation.z=walk?Math.sin(gait*.5)*.018:-.10+Math.sin(t*.8)*.10;head.rotation.y=walk?0:Math.sin(t*.63)*.16;ears.forEach((e,i)=>e.rotation.z=.24+Math.sin(t*.8+i*2)*.045);legs.forEach(leg=>{const phase=(walk?gait:t*.85)+leg.phase,s=Math.sin(phase);let dx=walk?s*.12:s*.015,dy=-.49+(walk?Math.max(0,Math.cos(phase))*.065:0)+slope*leg.hip.position.x;if(ground){const goal=body.localToWorld(V(leg.hip.position.x+dx,0,leg.hip.position.z));const floor=ground(goal.x,goal.z),lift=walk?Math.max(0,Math.cos(phase))*(.105+Math.abs(slope)*.15):Math.pow(Math.max(0,Math.cos(phase)),10)*.035;goal.y=floor+(.035+lift)*root.scale.y;body.worldToLocal(goal);dx=goal.x-leg.hip.position.x;dy=goal.y-leg.hip.position.y;leg.floor=floor;leg.lift=lift;}const r=Math.min(.499,Math.hypot(dx,dy)),k=Math.acos(THREE.MathUtils.clamp((r*r-.25*.25-.25*.25)/(.125),-1,1));leg.hip.rotation.z=Math.atan2(dx,-dy)-Math.atan2(.25*Math.sin(k),.25+.25*Math.cos(k));leg.knee.rotation.z=k;if(ground){for(let attempt=0;attempt<5;attempt++){leg.hip.updateWorldMatrix(true,true);const toe=leg.knee.localToWorld(V(.013,-.253,0)),depth=ground(toe.x,toe.z)+.030*root.scale.y-toe.y;if(depth<.002)break;const localA=body.worldToLocal(toe.clone()),localB=body.worldToLocal(toe.clone().add(V(0,depth+.008,0)));dx+=localB.x-localA.x;dy+=localB.y-localA.y;const reach=Math.min(.499,Math.hypot(dx,dy)),bend=Math.acos(THREE.MathUtils.clamp((reach*reach-.125)/.125,-1,1));leg.hip.rotation.z=Math.atan2(dx,-dy)-Math.atan2(.25*Math.sin(bend),.25+.25*Math.cos(bend));leg.knee.rotation.z=bend;}}});tail.rotation.y=Math.sin(t*1.7)*.32;tail.rotation.z=.3+Math.sin(t*1.2)*.08;}};
}
export function createHerd(scene,route,pathHeight=(a,b,t)=>a.y+(b.y-a.y)*t,surfaceAt=null){
 const animals=[antelope(),antelope(),antelope()];animals.forEach((a,i)=>{scene.add(a.root);a.root.scale.setScalar([1.06,.97,.89][i]);a.body.scale.x=[1.04,1,.98][i];a.body.scale.z=[1.02,1,.96][i];});
 const lengths=[0];for(let i=1;i<route.length;i++)lengths[i]=lengths[i-1]+route[i].distanceTo(route[i-1]);
 const tangent=new THREE.Vector3();
 function sample(distance){if(distance<0){tangent.subVectors(route[1],route[0]).normalize();return{p:route[0].clone().addScaledVector(tangent,distance),dir:tangent.clone()}}let i=1;while(i<lengths.length-1&&lengths[i]<distance)i++;const f=THREE.MathUtils.clamp((distance-lengths[i-1])/(lengths[i]-lengths[i-1]),0,1);const p=route[i-1].clone().lerp(route[i],f);p.y=pathHeight(route[i-1],route[i],f);return{p,dir:route[i].clone().sub(route[i-1]).normalize()}}
 let lastDistance=0;
 function update(t,distance,dt){const moving=Math.abs(distance-lastDistance)>.00001;lastDistance=distance;animals.forEach((a,i)=>{const d=distance-i*1.5,samplePoint=sample(d),p=samplePoint.p,dir=samplePoint.dir;const before=sample(d-.26).p,after=sample(Math.min(lengths.at(-1),d+.26)).p,tangent=after.clone().sub(before),heading=-Math.atan2(tangent.z,tangent.x);const side=V(-dir.z,0,dir.x);p.addScaledVector(side,Math.sin(t*.52+i)*.012);a.root.position.copy(p).add(V(0,.064,0));let delta=heading-a.root.rotation.y;delta=Math.atan2(Math.sin(delta),Math.cos(delta));a.root.rotation.y+=delta*Math.min(1,dt*12);const slope=Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z));a.body.rotation.z=THREE.MathUtils.clamp(slope*.6,-.55,.55);const forward=V(1,0,0).applyAxisAngle(V(0,1,0),a.root.rotation.y);const ground=surfaceAt?(x,z)=>Math.max(...[-.027,0,.027].map(offset=>surfaceAt(x+forward.x*offset,z+forward.z*offset,p.y+.071))):null;a.pose(t+i*.37,moving,distance+i*.073,slope,ground);});}
 const fadeMaterials=new Map();for(const a of animals)a.root.traverse(o=>{if(o.material&&!fadeMaterials.has(o.material))fadeMaterials.set(o.material,{opacity:o.material.opacity,transparent:o.material.transparent})});let lastOpacity=1;
 function setOpacity(value){if(Math.abs(value-lastOpacity)<.0001)return;lastOpacity=value;for(const [m,base]of fadeMaterials){const transparent=base.transparent||value<.999;if(m.transparent!==transparent){m.transparent=transparent;m.needsUpdate=true}m.opacity=base.opacity*value;}}
 update(0,0,1);
 return {animals,lengths,sample,update,setOpacity,reset(){lastDistance=0;update(0,0,1)},eye(){const a=animals[0].root;const forward=V(1,0,0).applyQuaternion(a.quaternion);return{position:a.position.clone().add(V(0,1.02,0)).addScaledVector(forward,.5),forward}}};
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
export function createTraffic(scene,roadY){
 const colors=[0xdcd8c2,0x9caa9e,0xce7952,0xc4b295,0xa8b2a2,0xddd5b9,0xc58d66,0xb5b49e],stopLine=3.20,braking=1.55,acceleration=1.18,entry=-10.2,exit=10.35;
 const startX=[-10.2,-7.7,-5.05,-2.62,.08,2.63,5.18,7.87];
 const cars=colors.map((color,i)=>{const c=car(color,i===0||i===5);Object.assign(c,{id:i,half:i===0||i===5?.83:.59,cruise:2.78+(i%3)*.025,speed:2.8,clearing:false,active:true,releasedAt:0,brake:0});c.root.position.set(startX[i],roadY+.14,-.05);scene.add(c.root);return c;});
 let stopped=false,leader=null,spawnClock=0,serial=0,time=0;const waiting=[];
 function reserveRoad(value){
  if(value&&!stopped){const candidates=cars.filter(c=>c.active&&stopLine-c.root.position.x-c.half>=c.speed*c.speed/(2*braking)+.24).sort((a,b)=>b.root.position.x-a.root.position.x);leader=candidates[0]||null;for(const c of cars)c.clearing=c.active&&(!leader||c.root.position.x>leader.root.position.x);}
  if(!value&&stopped){const queue=cars.filter(c=>c.active&&!c.clearing).sort((a,b)=>b.root.position.x-a.root.position.x);queue.forEach((c,i)=>c.releasedAt=time+i*.24);leader=null;cars.forEach(c=>c.clearing=false);}
  stopped=value;
 }
 function ready(){const occupied=cars.some(c=>c.active&&c.root.position.x+c.half>stopLine+.08&&c.root.position.x-c.half<9.1);return stopped&&!occupied&&(!leader||leader.speed<.045);}
 function show(c){const x=c.root.position.x,fade=THREE.MathUtils.smoothstep(x,-8.15,-7.25)*(1-THREE.MathUtils.smoothstep(x,9.3,10.25));c.root.visible=c.active&&fade>.015;c.root.traverse(o=>{if(o.material&&o.userData.baseOpacity!==undefined)o.material.opacity=o.userData.baseOpacity*fade;});}
 cars.forEach(show);
 return {cars,get speed(){const active=cars.filter(c=>c.active);return active.reduce((v,c)=>v+c.speed,0)/Math.max(1,active.length);},get ready(){return ready();},get stopLine(){return stopLine;},get leaderId(){return leader?.id??null;},set stopped(v){reserveRoad(v);},get stopped(){return stopped;},reset(){stopped=false;leader=null;spawnClock=0;serial=0;time=0;waiting.length=0;cars.forEach((c,i)=>{Object.assign(c,{speed:c.cruise,active:true,clearing:false,releasedAt:0,brake:0});c.root.position.x=startX[i];show(c);});},
  update(dt){
   time+=dt;spawnClock=Math.max(0,spawnClock-dt);
   const order=cars.filter(c=>c.active).sort((a,b)=>b.root.position.x-a.root.position.x),updates=[];
   for(let i=0;i<order.length;i++){
    const c=order[i],ahead=order[i-1],gap=ahead?ahead.root.position.x-ahead.half-c.root.position.x-c.half:Infinity;
    let desired=c.cruise,travelLimit=Infinity;
    // Followers react to their own headway, not a shared stop command.
    if(ahead){const safeGap=.64+c.speed*.34;desired=Math.min(desired,Math.sqrt(Math.max(0,ahead.speed*ahead.speed+2*braking*(gap-.65))));if(gap<safeGap)desired=Math.min(desired,Math.max(0,ahead.speed+(gap-safeGap)*1.45));travelLimit=Math.max(0,gap-.60);}
    if(stopped&&c===leader){const remaining=stopLine-c.half-c.root.position.x;desired=Math.min(desired,Math.sqrt(2*braking*Math.max(0,remaining-.05)));travelLimit=Math.min(travelLimit,Math.max(0,remaining-.035));}
    if(!stopped&&time<c.releasedAt)desired=0;
    let nextSpeed=c.speed+THREE.MathUtils.clamp(desired-c.speed,-braking*dt,acceleration*dt);if(nextSpeed<.012&&desired<.012)nextSpeed=0;
    const travel=Math.min(travelLimit,(c.speed+nextSpeed)*.5*dt);updates.push({c,nextSpeed,travel});
   }
   for(const {c,nextSpeed,travel}of updates){c.speed=nextSpeed;c.root.position.x+=travel;c.wheels.forEach(w=>w.rotation.y+=travel*7.4);if(c.root.position.x>exit){c.active=false;c.speed=0;c.clearing=false;waiting.push(c);}show(c);}
   // Re-enter one car at a time, with an independent gap; no looping convoy or batch reset.
   if(waiting.length&&spawnClock<=0){const c=waiting[0],tail=cars.filter(v=>v.active).sort((a,b)=>a.root.position.x-b.root.position.x)[0],space=tail?tail.root.position.x-tail.half-entry-c.half:Infinity;
    if(space>1.18){waiting.shift();c.root.position.x=entry;c.speed=Math.min(c.cruise,tail?tail.speed:c.cruise);c.active=true;c.releasedAt=time;c.clearing=false;if(stopped&&!leader)leader=c;spawnClock=.84+[.12,.04,.21,0,.16][serial++%5];show(c);}
   }
  }
 };
}

export function createSnow(scene){
 const mobile=matchMedia('(pointer: coarse)').matches,count=1080,positions=new Float32Array(count*3),sizes=new Float32Array(count),alphas=new Float32Array(count),softness=new Float32Array(count),velocity=new Float32Array(count),phase=new Float32Array(count);let seed=527;
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){const near=i<120,mid=i<600;positions[i*3]=(random()-.5)*42;positions[i*3+1]=random()*27-4;positions[i*3+2]=near?9+random()*9:(random()-.5)*28;sizes[i]=(near?5.8+random()*5.0:mid?2.4+random()*2.6:1.0+random()*1.4)*(mobile?.68:1);alphas[i]=(near?.40+random()*.3:mid?.54+random()*.32:.24+random()*.3)*(mobile?.82:1);softness[i]=near?.12:.33;velocity[i]=near?.95+random()*.6:.40+random()*.60;phase[i]=random()*6.28;}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));geo.setAttribute('aAlpha',new THREE.BufferAttribute(alphas,1));geo.setAttribute('aSoft',new THREE.BufferAttribute(softness,1));
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{dpr:{value:Math.min(devicePixelRatio,mobile?1:2)},wind:{value:0}},vertexShader:'attribute float aSize;attribute float aAlpha;attribute float aSoft;uniform float dpr;varying float vAlpha;varying float vSoft;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*dpr;vAlpha=aAlpha;vSoft=aSoft;}',fragmentShader:'uniform float wind;varying float vAlpha;varying float vSoft;void main(){vec2 p=gl_PointCoord-.5;float a=.3+wind*.1;mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));p=rot*p;p.x*=1.25;float d=length(p);float alpha=(1.-smoothstep(vSoft,.51,d))*vAlpha;if(alpha<.005)discard;gl_FragColor=vec4(1.,.965,.86,alpha);}'});
 const points=new THREE.Points(geo,mat);points.frustumCulled=false;scene.add(points);
 return{points,update(t,dt,pulse=0){const gust=.28+Math.sin(t*.17)*.16+Math.sin(t*.043)*.12+pulse*.055;mat.uniforms.wind.value=gust;for(let i=0;i<count;i++){positions[i*3+1]-=velocity[i]*dt;positions[i*3]+=dt*(gust+Math.sin(t*.55+phase[i])*.17);positions[i*3+2]+=Math.sin(t*.35+phase[i])*dt*.06;if(positions[i*3+1]<-4){positions[i*3+1]=23;positions[i*3]=(random()-.5)*42;}if(positions[i*3]>22)positions[i*3]=-22;}geo.attributes.position.needsUpdate=true;}};
}

export function createMist(scene){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d');for(const [x,y,r,a]of [[.16,.55,.21,.40],[.33,.46,.28,.45],[.53,.55,.30,.45],[.72,.43,.25,.43],[.88,.56,.19,.35]]){c.save();c.scale(1,.32);const gr=c.createRadialGradient(x*512,y*400,0,x*512,y*400,r*512);gr.addColorStop(0,`rgba(255,255,255,${a})`);gr.addColorStop(.48,`rgba(255,255,255,${a*.55})`);gr.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=gr;c.fillRect(0,0,512,400);c.restore()}c.globalCompositeOperation='destination-in';for(const vertical of [false,true]){const fade=c.createLinearGradient(0,0,vertical?0:512,vertical?128:0);fade.addColorStop(0,'rgba(255,255,255,0)');fade.addColorStop(.2,'white');fade.addColorStop(.8,'white');fade.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=fade;c.fillRect(0,0,512,128)}const texture=new THREE.CanvasTexture(canvas);const cloudData=[[-3,.55,5,16,3.2,.38],[5,.4,5.4,15,3.0,.34],[1,1.65,6.5,17,1.9,.30],[0,1.8,-.7,19,2.6,.23],[-6,1.0,2.8,7,2.1,.21]];const clouds=cloudData.map(([x,y,z,w,h,alpha])=>{const m=new THREE.SpriteMaterial({map:texture,color:0xd9c7a9,transparent:true,opacity:alpha,depthWrite:false});const o=new THREE.Sprite(m);o.position.set(x,y,z);o.scale.set(w,h,1);scene.add(o);return{object:o,x,y,z,alpha}});return{update(t){clouds.forEach((c,i)=>{c.object.position.x=c.x+Math.sin(t*.035+i)*.35;c.object.position.y=c.y+Math.sin(t*.055+i)*.08;c.object.material.opacity=c.alpha*(.94+.06*Math.sin(t*.11+i));})}};}
