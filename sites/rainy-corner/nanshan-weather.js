import {T,scene,group,mesh,texture} from './kit.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {M,block,seeded} from './nanshan-materials.js';
import {prism} from './nanshan-architecture.js';
import {STREET,TREE_SITES} from './corner-data.js';

import {tr} from './corner-i18n.js';
export const WEATHER_NAMES=Object.freeze({sun:tr('晴天'),rain:tr('雨天'),snow:tr('雪天')});

function accumulationMask(size,min,span,road=false){
  const random=seeded(road?371:731),map=texture(c=>{
    c.fillStyle=road?'#b9b9b9':'#f7f7f7';c.fillRect(0,0,size,size);const scale=size/span,p=v=>(v-min)*scale;
    if(road){
      // Two worn wheel tracks per lane follow the bend, exposing the dark asphalt.
      c.strokeStyle='#141414';c.lineCap='round';c.lineJoin='round';c.lineWidth=.21*scale;c.filter='blur(2px)';
      for(const radius of [1.6,4.7])for(const offset of [-.6,.6]){const r=radius+offset;c.beginPath();c.moveTo(p(min),p(10.2+r));c.lineTo(p(10.2),p(10.2+r));c.arc(p(10.2),p(10.2),r*scale,Math.PI/2,0,true);c.lineTo(p(10.2+r),p(min));c.stroke();}
      c.filter='none';
      for(let i=0;i<1100;i++){c.fillStyle=`rgba(30,30,30,${random()*.26})`;c.beginPath();c.ellipse(random()*size,random()*size,1+random()*9,1+random()*3,random()*Math.PI,0,Math.PI*2);c.fill();}
    }else{
      c.strokeStyle='#080808';c.lineCap='round';c.lineJoin='round';c.lineWidth=1.12*scale;c.filter='blur(3px)';
      for(const path of [[[6,10.4],[5.8,3],[7.56,-3.2]],[[1.56,-5.2],[1.56,-1.5],[1.5,1.5],[5.8,3]],[[-4,-4],[-2,-2],[1.5,1.5]],[[-5.1,-1.56],[-1.5,-1.56],[1.5,1.5]],[[-3.1,4.44],[1,4.5],[5.8,3]]]){c.beginPath();path.forEach(([x,z],i)=>i?c.lineTo(p(x),p(z)):c.moveTo(p(x),p(z)));c.stroke();}
      c.filter='none';c.fillStyle='#000';for(const [x,z]of TREE_SITES)c.fillRect(p(x-.7),p(z-.65),1.4*scale,1.3*scale);
      for(let i=0;i<1300;i++){c.fillStyle=`rgba(255,255,255,${random()*.2})`;c.fillRect(random()*size,random()*size,1,1);}
    }
  },size,size);map.colorSpace=T.NoColorSpace;return map;
}
function snowSurfaces(shops){
  const material=new T.MeshStandardMaterial({color:'#f0f5f4',roughness:.95,transparent:true,opacity:0,depthWrite:false});
  const caps=group(),ground=[];
  for(const shop of shops){
    const g=group(shop.x,.36,shop.z,shop.rotation,caps),h=shop.height;
    if(shop.roof==='gable'){
      const rise=shop.id==='coffee'?1.35:1.2,angle=Math.atan2(rise,3.13),length=Math.hypot(3.13,rise);
      for(const side of [-1,1]){const o=block(length+.17,.05,6.4,side*(1.55+Math.sin(angle)*.092),h+rise/2+.04+Math.cos(angle)*.092,0,material,g,.024);o.rotation.z=-side*angle;}
    }else if(shop.id==='mart'){
      prism([[-2.96,-2.96],[2.96,-2.96],[2.96,.9],[.9,2.96],[-2.96,2.96]],.055,h+.181,material,g);
    }else{
      block(5.59,.065,5.59,0,h+.238,0,material,g,.025);
      for(const x of [-2.86,2.86])block(.16,.045,5.9,x,h+.407,0,material,g,.02);
      for(const z of [-2.86,2.86])block(5.9,.045,.16,0,h+.407,z,material,g,.02);
      for(const x of [-1.8,-.3])block(1.05,.038,.73,x,h+.68,-1.8,material,g,.015);
    }
    if(shop.id!=='mart')for(const x of [-1.8,0,1.8])block(1.1,.035,.22,x,shop.id==='room'?3.75:shop.id==='coffee'?3.995:3.55,3.12,material,g,.015);
  }
  // Snow catches on the car roof, benches and planter ledges as well as buildings.
  block(1.42,.035,1.34,11.76,1.668,-5.14,material,caps,.02);
  block(1.56,.022,.98,11.76,1.163,-3.98,material,caps,.015);
  for(const [x,z,rot]of [[4.4,6.07,0],[7,4.25,Math.PI/2]]){const g=group(x,0,z,rot,caps);block(1.93,.035,.56,0,.922,0,material,g,.015);block(1.96,.028,.1,0,1.53,-.26,material,g,.013);}
  block(3.74,.04,.13,4.5,.835,5.28,material,caps,.015);block(3.74,.04,.13,4.5,.835,3.92,material,caps,.015);
  caps.updateMatrixWorld(true);const geometries=[];caps.traverse(o=>{if(o.isMesh){let geo=o.geometry.clone().applyMatrix4(o.matrixWorld);if(geo.index){const indexed=geo;geo=geo.toNonIndexed();indexed.dispose();}geometries.push(geo);}});const combined=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());caps.removeFromParent();const roofSnow=mesh(combined,material);roofSnow.castShadow=false;roofSnow.receiveShadow=true;
  for(const [span,y,center,road]of [[STREET.size,.168,STREET.center,true],[STREET.pavingSize,.387,STREET.pavingCenter,false]]){
    const m=material.clone();m.alphaMap=accumulationMask(1024,center-span/2,span,road);const o=mesh(new T.PlaneGeometry(span,span),m,center,y,center);o.rotation.x=-Math.PI/2;o.castShadow=false;ground.push(o);
  }
  return {roofSnow,ground,materials:[material,...ground.map(o=>o.material)]};
}
function puddleReflection(){
  const random=seeded(7),shapes=[];
  for(const [x,z,rx,rz]of [[3.7,2.7,1.7,.82],[.5,6.4,1.55,.5],[6.7,-.1,1.0,.62],[-1.55,4.1,.72,.83],[6.8,7.8,1.3,.48]]){
    const s=new T.Shape();for(let i=0;i<=40;i++){const a=i*Math.PI/20,r=.87+random()*.12,xx=Math.cos(a)*rx*r,yy=Math.sin(a)*rz*r;i?s.lineTo(xx,yy):s.moveTo(xx,yy);}s.closePath();const geo=new T.ShapeGeometry(s);const p=geo.attributes.position,uv=geo.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/(2*rx)+.5,p.getY(i)/(2*rz)+.5);geo.translate(x,-z,0);shapes.push(geo);
  }
  const mirror=new Reflector(mergeGeometries(shapes),{textureWidth:768,textureHeight:768,color:'#bacbd2',clipBias:.004,multisample:0});shapes.forEach(g=>g.dispose());mirror.rotation.x=-Math.PI/2;mirror.position.y=.384;mirror.material.transparent=true;mirror.material.depthWrite=false;
  const m=mirror.material;m.uniforms.rainAmount={value:0};m.uniforms.rainTime={value:0};
  m.vertexShader=m.vertexShader.replace('varying vec4 vUv;','varying vec4 vUv;\nvarying vec2 edgeUv;').replace('vUv = textureMatrix','edgeUv = uv;\nvUv = textureMatrix');
  m.fragmentShader=m.fragmentShader.replace('varying vec4 vUv;','varying vec4 vUv;\nvarying vec2 edgeUv;\nuniform float rainAmount;\nuniform float rainTime;').replace('vec4 base = texture2DProj( tDiffuse, vUv );',`vec4 q=vUv;q.x+=sin(q.y*140.0+rainTime*2.0)*.00055*q.w;vec4 base=texture2DProj(tDiffuse,q)*.5;for(int i=0;i<4;i++){vec4 b=q;b.x+=(float(i)-1.5)*.0013*q.w;base+=texture2DProj(tDiffuse,b)*.125;}`).replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );','float edge=1.0-smoothstep(.52,1.0,length((edgeUv-.5)*2.0));gl_FragColor=vec4(mix(base.rgb,color*.16,.18),edge*rainAmount*.47);');
  mirror.castShadow=false;scene.add(mirror);return mirror;
}
export function createWeather(neighborhood){
  let mode='rain',time=8,lastFrost=-1;const weights={sun:0,rain:1,snow:0},random=seeded(86),root=group();
  function floorAt(x,z){
    const min=STREET.pavingCenter-STREET.pavingSize/2,max=STREET.pavingCenter+STREET.pavingSize/2;
    let floor=x>min&&x<max&&z>min&&z<max?.39:.16;
    for(const s of neighborhood.shops){const dx=x-s.x,dz=z-s.z,co=Math.cos(s.rotation),si=Math.sin(s.rotation),lx=dx*co-dz*si,lz=dx*si+dz*co;
      if((s.id==='diner'||s.id==='bar')&&lx>-2.87&&lx<.72&&lz>2.96&&lz<3.9)floor=Math.max(floor,s.id==='bar'?3.4:3.18);
      if(Math.abs(lx)>3.2||Math.abs(lz)>3.2||s.id==='mart'&&lx+lz>3.93)continue;
      const top=s.height+.36+(s.roof==='gable'?(s.id==='coffee'?1.35:1.2)*Math.max(0,1-Math.abs(lx)/3.13)+.16:.45);floor=Math.max(floor,top);
    }
    if(x>10.7&&x<12.8&&z> -7.4&&z< -3.1)floor=Math.max(floor,1.7);
    for(const [cx,cz,r,top]of [[.53,-3.3,1.23,3.0],[1.7,1.6,1.1,2.75]]){const d=Math.hypot(x-cx,z-cz);if(d<r)floor=Math.max(floor,top-d*.35);}
    return floor;
  }
  const count=1900,rainPositions=new Float32Array(count*6),seeds=[];
  const span=STREET.size,min=STREET.center-span/2;
  for(let i=0;i<count;i++)seeds.push({x:random()*span+min,z:random()*span+min,phase:random(),speed:7+random()*6,length:.23+random()*.35});
  const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(rainPositions,3));const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:'#b7d3e2',transparent:true,opacity:.28,depthWrite:false}));rain.frustumCulled=false;root.add(rain);
  rain.material.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('void main() {',`varying float rainEdge;\nvoid main() {\nrainEdge=(1.0-smoothstep(11.5,15.0,position.y))*(1.0-smoothstep(${(span/2-2).toFixed(2)},${(span/2).toFixed(2)},max(abs(position.x-${STREET.center.toFixed(2)}),abs(position.z-${STREET.center.toFixed(2)}))));`);shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying float rainEdge;\nvoid main() {').replace('#include <opaque_fragment>','diffuseColor.a*=rainEdge;\n#include <opaque_fragment>');};
  const snowCount=1800,snowPositions=new Float32Array(snowCount*3),snowSeeds=[],sizes=new Float32Array(snowCount);
  for(let i=0;i<snowCount;i++){snowSeeds.push({x:random()*span+min,z:random()*span+min,phase:random(),speed:.36+random()*.52,drift:random()*6.28});sizes[i]=.65+random()*1.8;}
  const sprite=texture((c,w,h)=>{const grad=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.48);grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.45,'rgba(255,255,255,.95)');grad.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=grad;c.fillRect(0,0,w,h);},32,32);
  const snowGeo=new T.BufferGeometry();snowGeo.setAttribute('position',new T.BufferAttribute(snowPositions,3));snowGeo.setAttribute('flakeSize',new T.BufferAttribute(sizes,1));const snowMat=new T.PointsMaterial({color:'#ffffff',map:sprite,size:.18,transparent:true,opacity:0,depthWrite:false,alphaTest:.02});
  snowMat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('void main() {','attribute float flakeSize;\nvoid main() {').replace('gl_PointSize = size;','gl_PointSize = size * flakeSize;');};
  const flakes=new T.Points(snowGeo,snowMat);flakes.frustumCulled=false;root.add(flakes);
  const rippleSeeds=[];while(rippleSeeds.length<95){const x=random()*25-9.5,z=random()*25-9.5;if(floorAt(x,z)>.5)continue;rippleSeeds.push({x,z,phase:random(),size:.11+random()*.18});}
  const rings=new T.InstancedMesh(new T.RingGeometry(.86,1,24),new T.MeshBasicMaterial({color:'#c0d7da',transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}),rippleSeeds.length);rings.frustumCulled=false;root.add(rings);
  const reflection=puddleReflection(),snow=snowSurfaces(neighborhood.shops),dummy=new T.Object3D(),color=new T.Color();
  const greenery=[];neighborhood.street.traverse(o=>{if(o.isInstancedMesh&&o.userData.vegetation&&o.instanceColor){const factors=[];for(let i=0;i<o.count;i++){o.getMatrixAt(i,dummy.matrix);const e=dummy.matrix.elements,scale=Math.hypot(e[8],e[9],e[10]);factors.push(Math.abs(e[9]/scale)>.5?.86:.24);}greenery.push({o,base:o.instanceColor.array.slice(),factors});}});
  const leafBase=greenery[0]?.o.material.color.clone();
  function update(dt,reduced){
    if(!reduced)time+=dt;const ease=reduced?1:1-Math.exp(-dt*3.6);
    for(const key of Object.keys(weights)){weights[key]=T.MathUtils.lerp(weights[key],Number(key===mode),ease);if(Math.abs(weights[key]-Number(key===mode))<.001)weights[key]=Number(key===mode);}
    const r=weights.rain,s=weights.snow;rain.visible=r>.001;rain.material.opacity=r*.28;flakes.visible=s>.001;flakes.material.opacity=s*.9;rings.visible=r>.001;rings.material.opacity=r*.22;
    if(r>.001){
      // A slanted streak can straddle an eave: clip against both endpoints.
      for(let i=0;i<count;i++){const seed=seeds[i],x=seed.x+Math.sin(time*.23+seed.phase)*.035,z=seed.z,floor=Math.max(floorAt(x,z),floorAt(x-.034,z+.012)),y=floor+(1-((seed.phase+time*seed.speed/15)%1))*(15-floor),k=i*6;rainPositions[k]=x;rainPositions[k+1]=y;rainPositions[k+2]=z;rainPositions[k+3]=x-.034;rainPositions[k+4]=Math.max(floor,y-seed.length);rainPositions[k+5]=z+.012;}rainGeo.attributes.position.needsUpdate=true;
      rippleSeeds.forEach((p,i)=>{const phase=(time*.72+p.phase)%1;dummy.position.set(p.x,floorAt(p.x,p.z)+.008,p.z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.setScalar(.012+phase*p.size);dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix);rings.setColorAt(i,color.setScalar((1-phase)*.82));});rings.instanceMatrix.needsUpdate=true;rings.instanceColor.needsUpdate=true;
    }
    if(s>.001){
      for(let i=0;i<snowCount;i++){const seed=snowSeeds[i],x=seed.x+Math.sin(time*.36+seed.drift)*.46,z=seed.z+Math.cos(time*.29+seed.drift)*.28,floor=floorAt(x,z),k=i*3;snowPositions[k]=x;snowPositions[k+1]=floor+(1-((seed.phase+time*seed.speed/15)%1))*(15-floor);snowPositions[k+2]=z;}snowGeo.attributes.position.needsUpdate=true;
    }
    reflection.visible=r>.001;reflection.material.uniforms.rainAmount.value=r;reflection.material.uniforms.rainTime.value=time;
    snow.roofSnow.visible=s>.001;snow.ground.forEach(o=>o.visible=s>.001);snow.materials.forEach(m=>m.opacity=s*.94);
    M.asphalt.roughness=.97-r*.72-s*.2;M.pavement.roughness=.86-r*.49;M.asphalt.color.setRGB(1-r*.2,1-r*.14,1-r*.08);M.pavement.color.setRGB(1-r*.17,1-r*.12,1-r*.07);
    if(Math.abs(s-lastFrost)>.008||s===0&&lastFrost!==0||s===1&&lastFrost!==1){
      greenery.forEach(({o,base,factors})=>{const a=o.instanceColor.array;for(let i=0;i<o.count;i++)for(let c=0;c<3;c++)a[i*3+c]=T.MathUtils.lerp(base[i*3+c],[.88,.93,.94][c],s*factors[i]);o.instanceColor.needsUpdate=true;});if(leafBase)greenery[0].o.material.color.copy(leafBase).lerp(color.set('#f0f5f3'),s*.82);lastFrost=s;
    }
    return weights;
  }
  return {select(next){if(!Object.hasOwn(WEATHER_NAMES,next))throw new Error(`Unknown weather: ${next}`);mode=next;},update,weights,floorAt,rain,flakes,rings,reflection,snow,get mode(){return mode;},get time(){return time;},get name(){return tr(WEATHER_NAMES[mode]);}};
}
