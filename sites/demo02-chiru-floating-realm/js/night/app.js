import * as THREE from './vendor/three.module.js';
import {C,V,buildArchitecture} from './architecture.js';
import {createHerd,createTraffic,createSnow,createMist} from './inhabitants.js';
import {buildLandscape} from './landscape.js';
import {EffectComposer} from './vendor/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './vendor/addons/postprocessing/RenderPass.js';
import {SSAOPass} from './vendor/addons/postprocessing/SSAOPass.js';
import {OutputPass} from './vendor/addons/postprocessing/OutputPass.js';
import {snapshotSize,downloadSnapshot} from './capture.js';
const canvas=document.querySelector('#scene');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}catch(error){document.querySelector('#error').hidden=false;document.querySelector('#loading').remove();throw error}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.info.autoReset=false;
const scene=new THREE.Scene();scene.background=new THREE.Color(C.fog);
scene.add(new THREE.HemisphereLight(0xfff8ed,0xb4a892,1.30));
const sun=new THREE.DirectionalLight(0xfff1db,2.10);sun.position.set(-12,24,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:23,bottom:-16,near:1,far:70});sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;sun.shadow.radius=4;scene.add(sun);scene.add(sun.target);
const fill=new THREE.DirectionalLight(0xf5e9ca,.35);fill.position.set(15,6,-6);scene.add(fill);
const architecture=buildArchitecture(scene),herd=createHerd(scene,architecture.route,architecture.pathHeight,architecture.surfaceAt),traffic=createTraffic(scene,architecture.roadY),snow=createSnow(scene),mist=createMist(scene);
const landscape=buildLandscape(scene);
let aoDirty=true,aoUpdates=0,shadowUpdates=0,nightFrames=0,lastShadow=-Infinity;
const orthographic=new THREE.OrthographicCamera(),first=new THREE.PerspectiveCamera(64,1,.05,180);
orthographic.near=.1;orthographic.far=180;
const composer=new EffectComposer(renderer);composer.renderTarget1.samples=4;composer.renderTarget2.samples=4;const renderPass=new RenderPass(scene,orthographic);composer.addPass(renderPass);
const ao=new SSAOPass(scene,orthographic,innerWidth,innerHeight);ao.kernelRadius=4;ao.minDistance=.003;ao.maxDistance=.1;composer.addPass(ao);
// Cache contact shading while the camera is still; camera controls invalidate it.
// Exclude moving animals, traffic, bridge and water from the cache.
const aoExcluded=new Set([landscape.far,architecture.wheel,architecture.bridge,...herd.animals.map(a=>a.root),...traffic.cars.map(c=>c.root)]);
architecture.world.traverse(o=>{if(o.isMesh&&o.material?.transparent)aoExcluded.add(o)});
const renderAO=ao.render.bind(ao);ao.render=(renderer,writeBuffer,readBuffer,...args)=>{
 if(aoDirty){const visibility=[];for(const o of aoExcluded){visibility.push([o,o.visible]);o.visible=false}
  try{renderAO(renderer,writeBuffer,readBuffer,...args);aoDirty=false;aoUpdates++;}finally{for(const [o,visible]of visibility)o.visible=visible}
 }else{ao.copyMaterial.uniforms.tDiffuse.value=ao.blurRenderTarget.texture;ao.copyMaterial.blending=THREE.CustomBlending;ao.renderPass(renderer,ao.copyMaterial,ao.renderToScreen?null:readBuffer);}
};
composer.addPass(new OutputPass());
let firstPerson=false,azimuth=.60,elevation=.48,zoom=1,lookYaw=0,lookPitch=0,followHerd=false,lastFollowUpdate=-1;
const target=V(.0,5.6,.4),home={azimuth:.60,elevation:.48,zoom:1};
function updateOverview(){const radius=46;orthographic.position.set(target.x+Math.sin(azimuth)*Math.cos(elevation)*radius,target.y+Math.sin(elevation)*radius,target.z+Math.cos(azimuth)*Math.cos(elevation)*radius);orthographic.lookAt(target);orthographic.zoom=zoom;orthographic.updateProjectionMatrix();aoDirty=true;lastShadow=-Infinity;}
function resize(){const w=innerWidth,h=innerHeight,ratio=w/h;renderer.setSize(w,h,false);composer.setSize(w,h);const span=ratio<1?25/ratio:20.3;orthographic.left=-span*ratio/2;orthographic.right=span*ratio/2;orthographic.top=span/2;orthographic.bottom=-span/2;orthographic.updateProjectionMatrix();first.aspect=ratio;first.updateProjectionMatrix();updateOverview()}
addEventListener('resize',resize);resize();
const cp=architecture.checkpoints;
const initialState=()=>({auto:false,distance:0,target:cp.bridge,stage:0,bridge:false,signal:false,gate:false,moving:false,finished:false,wait:0,waterSafe:false,waterRestored:false,falling:false,fallTime:0,falls:0,trafficReleased:false,arrivalNotice:false,loopCount:0,returnTime:0,entranceTime:1});
const state=initialState();
const guideButton=document.querySelector('#guide-step'),followButton=document.querySelector('#follow');
function currentGuide(){
 if(state.auto||state.finished||state.falling||state.moving)return null;
 const at=index=>state.distance>=herd.lengths[index]-.025;
 if(!at(cp.bridge))return state.waterSafe?{step:2,type:'walk',index:cp.bridge,anchor:'walk',label:'水势减弱后，点击光点前行',ready:state.distance>=herd.lengths[cp.waterExit]||architecture.waterFlow<=.32}:{step:1,type:'water',anchor:'water',label:'转动水轮，减弱瀑布',ready:true};
 if(!state.bridge)return{step:3,type:'bridge',anchor:'bridge',label:'转动朱红方台，接通断桥',ready:true};
 if(!at(cp.road))return{step:4,type:'walk',index:cp.road,anchor:'bridge',label:'桥面落稳后，带羊群登桥',ready:architecture.bridgeReady};
 if(!at(cp.roadExit))return{step:5,type:'walk',index:cp.roadExit,anchor:'signal',label:traffic.ready?'车辆已停稳，点击通行':'等待车辆缓慢停稳',ready:traffic.ready};
 if(!state.gate)return{step:6,type:'gate',anchor:'gate',label:'点亮山门，开启最后一段归途',ready:true};
 return{step:7,type:'walk',index:cp.gate,anchor:'gate',label:'沿折梯前行，抵达避雪处',ready:true};
}
function guidePoint(g){if(g.anchor==='walk')return architecture.route[cp.waterExit].clone().add(V(0,.50,0));const object=architecture.interactions.find(i=>i.type===g.anchor)?.object;if(!object)return null;return new THREE.Box3().setFromObject(object).getCenter(V(0,0,0)).add(V(0,.55,0));}
let guideSignature='';
function updateGuide(){const g=currentGuide(),key=g?g.step+':'+g.ready:'';guideButton.hidden=!g||rules?.open;if(!g)return;if(key!==guideSignature){guideSignature=key;guideButton.textContent=g.step;guideButton.dataset.label=g.label;guideButton.setAttribute('aria-label',`第 ${g.step} 步：${g.label}`);guideButton.setAttribute('aria-disabled',String(!g.ready));guideButton.classList.toggle('waiting',!g.ready);}
 const p=guidePoint(g);if(!p)return;p.project(firstPerson?first:orthographic);const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2;guideButton.classList.toggle('edge',Math.abs(p.x)>.9||Math.abs(p.y)>.85||p.z>1);guideButton.style.left=Math.max(28,Math.min(innerWidth-28,x))+'px';guideButton.style.top=Math.max(108,Math.min(innerHeight-40,y))+'px';
}
guideButton.onclick=()=>{const g=currentGuide();if(!g)return;if(!g.ready){toast(g.label);return;}action(g.type,g.index);};
const toastElement=document.querySelector('#toast');let toastTimer;
function toast(message){toastElement.textContent=message;toastElement.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastElement.classList.remove('show'),3500);}
function updateUI(){
 document.querySelector('#auto').setAttribute('aria-pressed',String(state.auto));document.querySelector('#auto').ariaLabel=state.auto?'暂停自动演示 · A':'自动演示迁徙 · A';
 document.querySelector('#play-symbol').setAttribute('d',state.auto?'M7 6h3v12H7ZM14 6h3v12h-3Z':'M8 5.5 18 12 8 18.5Z');
 document.querySelector('#manual').setAttribute('aria-pressed',String(!state.auto));
 document.querySelectorAll('#progress i').forEach((e,i)=>e.classList.toggle('on',i<=state.stage));
 const guide=currentGuide(),beacon=guide?.type==='walk'?(guide.step===2?cp.waterExit:guide.index):state.moving?state.target:null;
 architecture.beacons.forEach(b=>b.object.visible=!state.auto&&!state.finished&&!state.falling&&b.index===beacon);
}
function toggleAuto(){if(state.falling)return;state.auto=!state.auto;state.moving=state.auto&&!state.finished;state.wait=0;state.arrivalNotice=false;toast(state.auto?'自动迁徙 · 抵达后循环':'已交还给你 · 跟随光点逐步前行');updateUI();}
function manual(){state.auto=false;state.moving=false;state.wait=0;state.arrivalNotice=false;toast('跟随光点 · 亲手带领羊群前行');updateUI();}
function view(){firstPerson=!firstPerson;lookYaw=0;lookPitch=0;if(firstPerson&&followHerd){followHerd=false;followButton.setAttribute('aria-pressed','false')}herd.animals[0].root.visible=!firstPerson;aoDirty=true;document.querySelector('#view').ariaLabel=firstPerson?'切换第三视角 · V':'切换第一视角 · V';document.querySelector('#view').setAttribute('aria-pressed',String(firstPerson));toast(firstPerson?'第一视角 · 拖动转头':'第三视角 · 左键旋转，右键平移，滚轮缩放');}
function toggleFollow(){if(firstPerson)view();followHerd=!followHerd;followButton.setAttribute('aria-pressed',String(followHerd));if(followHerd){zoom=2.35;azimuth=.35;elevation=.30;target.copy(herd.animals[1].root.position).add(V(0,.55,0));updateOverview();toast('跟随羊群 · 单指旋转，双指缩放')}else{target.set(0,5.6,.4);azimuth=home.azimuth;elevation=home.elevation;zoom=home.zoom;updateOverview();toast('返回全景')}}
function reset(options={}){
 const keepView=options.preserveView,wasFirst=firstPerson;
 Object.assign(state,initialState());if(!options.preserveEnvironment){architecture.setBridgeProgress(0);traffic.reset();}architecture.setWaterSafe(false);architecture.setGateLit(false);herd.reset();
 herd.animals.forEach((a,i)=>{a.root.rotation.x=0;a.root.rotation.z=0;a.root.scale.setScalar([1.06,.97,.89][i]);a.root.visible=true;});
 if(!keepView){target.set(0,5.6,.4);azimuth=home.azimuth;elevation=home.elevation;zoom=home.zoom;firstPerson=false;lookYaw=0;lookPitch=0;followHerd=false;followButton.setAttribute('aria-pressed','false');}else{firstPerson=wasFirst;herd.animals[0].root.visible=!firstPerson;}
 herd.setOpacity(1);document.querySelector('#view').setAttribute('aria-pressed',String(firstPerson));document.querySelector('#view').ariaLabel=firstPerson?'切换第三视角 · V':'切换第一视角 · V';updateOverview();updateUI();if(!options.silent)toast('已回到瀑布旁的起点');
}
function action(type,index){
 if(state.finished||state.falling)return;
 if(type==='water'&&state.waterSafe){toast('水轮已调整 · 跟随前方光点继续');return;}
 if(type==='bridge'&&state.bridge){toast('转桥已接通 · 跟随前方光点继续');return;}
 if(type==='gate'&&state.gate){toast('山门已点亮 · 跟随光点前行');return;}
 if(type==='signal'&&state.trafficReleased){toast('羊群已通过 · 车流正常通行');return;}
 if(type==='water'){if(state.distance>=herd.lengths[cp.bridge])return;state.waterSafe=true;architecture.setWaterSafe(true);state.target=cp.bridge;state.moving=state.auto;state.wait=0;toast(state.auto?'水轮转动 · 等水势减弱后通过':'水轮转动 · 水势减弱后点击前方光点');}
 if(type==='bridge'){if(state.distance<herd.lengths[cp.bridge]-.15){toast('先带羊群穿过瀑布，抵达朱红方台');return;}state.bridge=true;state.stage=1;state.target=cp.road;state.moving=state.auto;state.arrivalNotice=false;toast('转桥正在对接 · 等桥面落稳');}
 if(type==='signal'){if(state.stage<1){toast('先沿通路抵达上方道路');return;}state.signal=true;traffic.stopped=true;toast('车辆正在减速让行');}
 if(type==='gate'){if(state.distance<herd.lengths[cp.roadExit]-.2){toast('先沿通路穿过拱桥');return;}state.gate=true;architecture.setGateLit(true);state.stage=3;state.target=cp.gate;state.moving=state.auto;state.wait=0;state.arrivalNotice=false;toast(state.auto?'山门已点亮 · 沿折梯前行':'山门已点亮 · 点击光点踏上归途');}
 if(type==='walk'){
  if(state.distance>=herd.lengths[cp.bridge]-.025&&!state.bridge){toast('点击朱红方台，接通转桥');return;}
  if(state.distance>=herd.lengths[cp.roadExit]-.025&&!state.gate){toast('先点亮山门');return;}
  if(state.distance>=herd.lengths[cp.road]-.025&&state.distance<herd.lengths[cp.roadExit]-.025){if(!traffic.ready){toast('等待车辆缓慢停稳');return;}state.target=cp.roadExit;state.stage=2;}
  state.moving=true;state.arrivalNotice=false;state.wait=0;
 }
 updateUI();
}
function washout(){state.falling=true;state.fallTime=0;state.falls++;state.moving=false;state.auto=false;if(firstPerson)view();toast('水势过大 · 羊群被冲落，回到起点重试');updateUI();}
const rules=document.querySelector('#rules');function help(){if(rules.open)rules.close();else rules.showModal()}
document.querySelector('#view').onclick=view;followButton.onclick=toggleFollow;document.querySelector('#auto').onclick=toggleAuto;document.querySelector('#manual').onclick=manual;document.querySelector('#reset').onclick=reset;document.querySelector('#help').onclick=help;document.querySelector('#close-help').onclick=()=>rules.close();document.querySelector('#start-manual').onclick=()=>{rules.close();manual()};document.querySelector('#start-demo').onclick=()=>{rules.close();if(!state.auto)toggleAuto()};rules.addEventListener('click',e=>{if(e.target===rules){const r=rules.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)rules.close()}});
function command(k){if(k==='p'){saveScreenshot();return;}if(rules.open){if(k==='h'||k==='?'||k==='Escape')rules.close();return}if(k==='a')toggleAuto();if(k==='v')view();if(k==='r')reset();if(k==='h'||k==='?')help();if(k===' '){if(state.auto)toggleAuto();else if(state.moving){state.moving=false;toast('羊群已停下')}else action('walk');}}
addEventListener('keydown',e=>{if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const k=/^Key[AVRHP]$/.test(e.code)?e.code.slice(3).toLowerCase():e.code==='Space'?' ':e.key.toLowerCase();if(['a','v','r','h','p','?',' '].includes(k)){e.preventDefault();command(k)}});
let drag=null,pinch=null;const touches=new Map(),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
function hitsAt(e){pointer.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);raycaster.setFromCamera(pointer,firstPerson?first:orthographic);const objects=architecture.interactions.filter(i=>i.object.visible);const hits=raycaster.intersectObjects(objects.map(i=>i.object),true);if(!hits.length)return null;let obj=hits[0].object;while(obj){const match=objects.find(i=>i.object===obj);if(match)return match;obj=obj.parent}return null}
function panCamera(dx,dy){if(firstPerson||followHerd)return;const units=(orthographic.top-orthographic.bottom)/(innerHeight*zoom),right=V(1,0,0).applyQuaternion(orthographic.quaternion),up=V(0,1,0).applyQuaternion(orthographic.quaternion);target.addScaledVector(right,-dx*units).addScaledVector(up,dy*units);target.clamp(V(-25,-2,-25),V(25,24,25));updateOverview()}
function pinchState(){const [a,b]=[...touches.values()];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{canvas.focus({preventScroll:true});touches.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={px:e.clientX,py:e.clientY,moved:0,pan:e.button===2||e.button===1||e.shiftKey};if(touches.size===2){pinch=pinchState();drag.moved=100}canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'});
canvas.addEventListener('pointermove',e=>{if(!touches.has(e.pointerId)){canvas.style.cursor=hitsAt(e)?'pointer':'grab';return}touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2){const next=pinchState();if(pinch&&!firstPerson){zoom=THREE.MathUtils.clamp(zoom*next.d/Math.max(1,pinch.d),.55,4.5);panCamera(next.x-pinch.x,next.y-pinch.y)}pinch=next;if(drag)drag.moved=100;return}if(!drag)return;const dx=e.clientX-drag.px,dy=e.clientY-drag.py;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.px=e.clientX;drag.py=e.clientY;if(firstPerson){lookYaw-=dx*.003;lookPitch=THREE.MathUtils.clamp(lookPitch-dy*.003,-.85,.85)}else if(drag.pan||e.shiftKey)panCamera(dx,dy);else{azimuth-=dx*.003;elevation=THREE.MathUtils.clamp(elevation+dy*.002,.12,1.35);updateOverview()}});
function releasePointer(e,cancel=false){if(!cancel&&drag&&drag.moved<7&&!drag.pan&&touches.size===1){const hit=hitsAt(e);if(hit)action(hit.type,hit.index)}touches.delete(e.pointerId);pinch=null;if(touches.size){const p=[...touches.values()][0];drag={px:p.x,py:p.y,moved:100,pan:false}}else{drag=null;canvas.style.cursor='grab'}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)}
canvas.addEventListener('pointerup',e=>releasePointer(e));canvas.addEventListener('pointercancel',e=>releasePointer(e,true));addEventListener('blur',()=>{drag=null;pinch=null;touches.clear()});
canvas.addEventListener('wheel',e=>{e.preventDefault();if(e.shiftKey&&parent!==window){parent.postMessage({type:'journey-scroll',delta:e.deltaY},'*');return}if(!firstPerson){zoom=THREE.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0007),.55,4.5);updateOverview()}},{passive:false});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let elapsed=0,last=performance.now(),hidden=false;
const musicTarget={pulse:0,energy:0},musicVisual={pulse:0,energy:0};let musicUpdated=0;
function setMusic(visual){if(!visual||!Number.isFinite(visual.pulse)||!Number.isFinite(visual.energy))return;musicTarget.pulse=THREE.MathUtils.clamp(visual.pulse,0,1);musicTarget.energy=THREE.MathUtils.clamp(visual.energy,0,1);musicUpdated=performance.now();}
document.addEventListener('visibilitychange',()=>{hidden=document.hidden;last=performance.now()});
function simulation(dt){
 elapsed+=dt;const t=elapsed;
 if(performance.now()-musicUpdated>300){musicTarget.pulse=0;musicTarget.energy=0}for(const k of ['pulse','energy'])musicVisual[k]=THREE.MathUtils.damp(musicVisual[k],reduced?0:musicTarget[k],k==='pulse'?16:3,dt);architecture.setRhythm(musicVisual.pulse,musicVisual.energy);
 architecture.bridge.updateMatrixWorld(true);
 architecture.update(t,reduced?0:dt);traffic.update(dt);if(!reduced){snow.update(t,dt,musicVisual.pulse);mist.update(t);}
 if(state.finished){state.returnTime+=dt;herd.setOpacity(reduced?1:Math.max(0,1-(state.returnTime-3.2)/.8));if(state.returnTime>=4){const auto=state.auto,loops=state.loopCount+1,falls=state.falls;reset({preserveView:true,preserveEnvironment:true,silent:true});Object.assign(state,{auto,moving:auto,loopCount:loops,falls,entranceTime:0});herd.setOpacity(reduced?1:0);updateUI();toast(auto?'新一轮迁徙开始':'已回到起点 · 跟随光点再出发');}}
 else if(state.entranceTime<1){state.entranceTime=Math.min(1,state.entranceTime+dt/.7);herd.setOpacity(reduced?1:state.entranceTime);}
 if(state.bridge&&!architecture.bridgeReady){architecture.setBridgeProgress(architecture.bridgeProgress+dt/2.8);if(architecture.bridgeReady)toast('桥面已落稳 · 可以通过');}
 else if(!state.bridge&&architecture.bridgeProgress>0)architecture.setBridgeProgress(architecture.bridgeProgress-dt/2.8);
 if(state.falling){
  state.fallTime+=dt;herd.update(t,state.distance,dt);
  herd.animals.forEach((a,i)=>{const u=Math.max(0,state.fallTime-i*.12);a.root.position.x+=u*.36;a.root.position.y-=u*u*3.6;a.root.position.z+=u*1.1;a.root.rotation.z=-Math.min(.65,u*.45);a.root.rotation.x=Math.min(.3,u*.2);a.root.visible=u<1.8;});
  if(state.fallTime>2.15){const falls=state.falls;reset();state.falls=falls;toast('回到起点 · 先点击水轮，再通过瀑布');}
  return;
 }
 const roadApproach=herd.lengths[cp.road]-1.5,roadClear=herd.lengths[cp.roadExit]+3.5;
 if(state.waterSafe&&!state.waterRestored&&state.distance>herd.lengths[cp.waterExit]+3.5){architecture.setWaterSafe(false);state.waterRestored=true;}
 if(state.distance>=roadApproach&&!state.trafficReleased&&!state.signal){state.signal=true;traffic.stopped=true;toast('羊群接近 · 车辆自动停车让行');}
 if(state.signal&&!state.trafficReleased&&state.distance>roadClear){traffic.stopped=false;state.trafficReleased=true;toast('羊群全部通过 · 车流恢复');}
 if(state.moving&&!state.finished){
  const endpoint=herd.lengths[state.target];let canMove=true;
  if(state.distance>=herd.lengths[cp.waterWait]-.01&&state.distance<herd.lengths[cp.waterExit]){
   if(state.auto&&!state.waterSafe){canMove=false;state.wait+=dt;if(state.wait>.8)action('water');}
   if(state.waterSafe&&architecture.waterFlow>.32)canMove=false;
  }
  if(state.target>cp.bridge&&state.distance>=herd.lengths[cp.bridge]-.02&&!architecture.bridgeReady)canMove=false;
  if(state.target>cp.road&&state.distance>=herd.lengths[cp.road]-.02&&state.distance<herd.lengths[cp.roadExit]&&!traffic.ready)canMove=false;
  if(canMove){let next=Math.min(endpoint,state.distance+dt*(state.auto?1.12:.85));
   if(state.auto&&!state.waterSafe)next=Math.min(next,herd.lengths[cp.waterWait]);
   const hit=herd.lengths[cp.waterWait]+.48;
   if(state.distance<hit&&next>=hit&&architecture.waterFlow>.38){state.distance=hit;herd.update(t,state.distance,dt);washout();return;}
   state.distance=next;
  }
  if(state.distance>=endpoint-.001){
   state.wait+=dt;
   if(state.target===cp.bridge){if(state.auto&&state.wait>.8){action('bridge');state.wait=0;}else if(!state.auto){state.moving=false;if(!state.arrivalNotice){toast('点击朱红方台，接通前方阶梯');state.arrivalNotice=true;}}}
   else if(state.target===cp.road){if(traffic.ready&&state.auto){state.target=cp.roadExit;state.stage=2;state.moving=true;state.wait=0;toast('车辆已停稳 · 羊群通过');updateUI();}else if(!state.auto){state.moving=false;toast(traffic.ready?'车辆已停稳 · 点击光点通行':'等待车辆停稳，再点击光点通行');updateUI();}else if(!state.arrivalNotice){toast('等待车辆停稳');state.arrivalNotice=true;}}
   else if(state.target===cp.roadExit){if(state.auto&&state.wait>.8){action('gate');state.wait=0;}else if(!state.auto){state.moving=false;if(!state.arrivalNotice){toast('点击山门，开启最后一段归途');state.arrivalNotice=true;}}}
   else if(state.target===cp.gate){state.finished=true;state.moving=false;state.returnTime=0;traffic.stopped=false;toast('迁徙完成 · 稍作停留后回到起点');updateUI();}
  }
 }
 herd.update(reduced?0:t,state.distance,dt);
 if(firstPerson){const eye=herd.eye();first.position.copy(eye.position);const dir=eye.forward.clone().applyAxisAngle(V(0,1,0),lookYaw);dir.y=Math.sin(lookPitch)-.16+herd.sample(state.distance).dir.y*.45;first.lookAt(first.position.clone().add(dir));}
}
function render(){if(followHerd&&!firstPerson&&elapsed-lastFollowUpdate>.05){target.lerp(herd.animals[1].root.position.clone().add(V(0,.55,0)),.45);updateOverview();lastFollowUpdate=elapsed}const camera=firstPerson?first:orthographic;renderPass.camera=camera;ao.camera=camera;ao.enabled=!firstPerson;
 if(elapsed-lastShadow>=1/30||lastShadow>elapsed){renderer.shadowMap.needsUpdate=true;lastShadow=elapsed;shadowUpdates++;}
 updateGuide();renderer.info.reset();composer.render();nightFrames++;
}
function captureImage(width,height){
 const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio(),snowDpr=snow.points.material.uniforms.dpr.value,visibility=architecture.beacons.map(b=>b.object.visible);
 try{
  architecture.beacons.forEach(b=>b.object.visible=false);renderer.setPixelRatio(1);renderer.setSize(width,height,false);composer.setPixelRatio(1);composer.setSize(width,height);
  snow.points.material.uniforms.dpr.value=snowDpr*width/(size.x*ratio);aoDirty=true;renderer.shadowMap.needsUpdate=true;render();
  // Copy within the render task: WebGL's drawing buffer need not be preserved every frame.
  const image=document.createElement('canvas');image.width=width;image.height=height;image.getContext('2d').drawImage(canvas,0,0);return image;
 }finally{
  renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);composer.setPixelRatio(ratio);composer.setSize(size.x,size.y);snow.points.material.uniforms.dpr.value=snowDpr;
  architecture.beacons.forEach((b,i)=>b.object.visible=visibility[i]);aoDirty=true;render();last=performance.now();
 }
}
let savingScreenshot=false;
async function saveScreenshot(){if(parent!==window){parent.postMessage({type:'journey-screenshot'},'*');return;}if(savingScreenshot)return;savingScreenshot=true;try{const {width,height}=snapshotSize();await downloadSnapshot(captureImage(width,height),firstPerson?'雪夜-第一视角':'雪夜-第三视角');}catch(error){console.error(error);toast('截图未能保存，请再按 P 重试');}finally{savingScreenshot=false}}
function frame(now){requestAnimationFrame(frame);let remaining=Math.min((now-last)/1000,.10);last=now;if(hidden||window.presentationInactive)return;while(remaining>.000001){const dt=Math.min(remaining,1/60);simulation(dt);remaining-=dt;}render();}
updateUI();render();requestAnimationFrame(frame);document.querySelector('#loading').style.opacity='0';setTimeout(()=>document.querySelector('#loading')?.remove(),700);
// A small deterministic inspection surface used by the included visual checks.
window.scenePreview={command,setMusic,toggleFollow,getState:()=>({...state,firstPerson,followHerd,guide:currentGuide(),ambient:{elapsed,wheel:architecture.wheel.rotation.z,gateLight:architecture.gateIllumination,head:herd.animals[0].head.rotation.toArray()},cameraState:{azimuth,elevation,zoom,target:target.toArray(),lookYaw,lookPitch},musicVisual:{...musicVisual},trafficSpeed:traffic.speed,trafficStopped:traffic.stopped,trafficReady:traffic.ready,trafficLeader:traffic.leaderId,bridgeProgress:architecture.bridgeProgress,bridgeReady:architecture.bridgeReady,cars:traffic.cars.map(c=>({id:c.id,active:c.active,x:c.root.position.x,speed:c.speed,half:c.half,clearing:c.clearing})),carCount:traffic.cars.length,waterFlow:architecture.waterFlow,checkpoints:cp,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,herd:herd.animals.map(a=>a.root.position.toArray())}),action,reset,toggleAuto,view,step:seconds=>{for(let i=0;i<seconds*60;i++)simulation(1/60);render()},project:type=>{const i=architecture.interactions.find(i=>i.type===type);if(!i)return null;const p=new THREE.Box3().setFromObject(i.object).getCenter(V(0,0,0)).project(firstPerson?first:orthographic);return{x:(p.x+1)*innerWidth/2,y:(1-p.y)*innerHeight/2}},camera:(az,el,z=1)=>{azimuth=az;elevation=el;zoom=z;updateOverview()},setAO:v=>ao.enabled=v};
window.scenePreview.focusHerd=()=>{target.copy(herd.animals[1].root.position).add(V(0,.5,0));azimuth=.35;elevation=.22;zoom=4.1;updateOverview();render()};
window.scenePreview.captureImage=captureImage;
window.scenePreview.performance=()=>({nightFrames,aoUpdates,shadowUpdates,drawCalls:renderer.info.render.calls,pixelRatio:renderer.getPixelRatio()});
window.scenePreview.focusArchitecture=(which='right')=>{target.set(...(which==='right'?[9.35,8.25,.1]:[-7.1,9.3,.3]));azimuth=.6;elevation=.38;zoom=2.6;updateOverview();render()};
window.scenePreview.auditHerdPath=()=>{const issues=[],local=V(0,0,0),point=V(0,0,0);architecture.setBridgeProgress(1);architecture.world.updateMatrixWorld(true);const bounds=architecture.colliders.map(o=>[o,new THREE.Box3().setFromObject(o)]);for(let d=0;d<=herd.lengths.at(-1);d+=.08){herd.update(d,d,.08/1.12);for(let ai=0;ai<3;ai++){const a=herd.animals[ai];a.root.updateMatrixWorld(true);for(const leg of a.legs){leg.knee.localToWorld(point.set(.013,-.253,0));const floor=architecture.surfaceAt(point.x,point.z,a.root.position.y),depth=floor-(point.y-.022*a.root.scale.y);if(depth>.018)issues.push({kind:'hoof',d:+d.toFixed(2),animal:ai,depth:+depth.toFixed(3),at:point.toArray()})}for(const [x,y,r]of [[-.25,.59,.12],[0,.58,.13],[.25,.62,.12],[.56,.87,.065]]){a.body.localToWorld(point.set(x,y,0));const radius=r*a.root.scale.y;for(const [o,box]of bounds){if(box.distanceToPoint(point)>radius)continue;local.copy(point);o.worldToLocal(local);const hit=o.geometry.boundsTree.closestPointToPoint(local,{},0,radius);if(hit&&hit.distance<radius-.012){issues.push({kind:'body',d:+d.toFixed(2),animal:ai,depth:+(radius-hit.distance).toFixed(3),at:point.toArray(),mesh:o.uuid});break}}}}}architecture.setBridgeProgress(state.bridge?1:0);herd.update(elapsed,state.distance,1);render();return{length:herd.lengths.at(-1),samples:Math.ceil(herd.lengths.at(-1)/.08),issues};};

window.scenePreview.focusJunction=(which='bridge')=>{target.set(...({bridge:[9.5,3.8,4.2],left:[-1.9,4.6,6.4],mountain:[-3,8.6,-3.9]}[which]||[9.5,3.8,4.2]));azimuth=.6;elevation=.58;zoom=2.65;updateOverview();render()};
window.scenePreview.inspectPaths=()=>{architecture.world.updateMatrixWorld(true);const ray=new THREE.Raycaster(),issues=[],route=architecture.route,solids=[];architecture.world.traverse(o=>{if(o.isMesh&&!o.material?.isShaderMaterial&&o.visible)solids.push(o)});
 for(let i=1;i<route.length;i++){if(i===9)continue;const a=route[i-1],b=route[i];for(let k=1;k<20;k++){const t=k/20,p=a.clone().lerp(b,t);p.y=architecture.pathHeight(a,b,t)+.07;ray.set(p.clone().add(V(0,.45,0)),V(0,-1,0));ray.far=.8;const hits=ray.intersectObjects(solids,false).filter(h=>h.object.visible&&!h.object.material?.isShaderMaterial&&!h.object.isSprite&&h.face?.normal);const hit=hits[0];if(hit&&hit.point.y-p.y>.17)issues.push({segment:i,t,excess:hit.point.y-p.y,at:p.toArray()});}}
 return{issues,landings:architecture.landings};};
