import * as THREE from '../vendor/three.module.js';
import {antelope,car} from './models.js';

import {snapshotSize,downloadSnapshot} from './night/capture.js';
const W=1536,H=1024,canvas=document.querySelector('#painting'),paint=canvas.getContext('2d',{alpha:true}),stage=document.querySelector('#night-stage'),cue=document.querySelector('#scroll-cue'),hint=document.querySelector('#enter-hint');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer: coarse)').matches,assets=window.JOURNEY_ASSETS||{};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)},mix=(a,b,t)=>a+(b-a)*t;
let position=0,elapsed=0,last=performance.now(),hidden=document.hidden,night=null,nightReady=false,nightActive=false,loaded=false,locked=false,scrollLimit=1,targetPosition=0,scale=1,left=0,top=0,fxScale=1,lastBlend=-1,duskFrames=0,touchScrolling=false;
let musicVisual={pulse:0,energy:0},nightInteractive=false,lastMusicMessage=0,firstNightEntry=true,helpOnEntry=true;const pendingCommands=[],previousScene=document.querySelector('#previous-scene');
let savingScreenshot=false,lastScreenshot=null;
const plate=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=assets.dusk||'./assets/dusk.webp';}).catch(()=>{document.querySelector('#error').hidden=false;document.querySelector('#loader').style.display='none';return null});
// Static artwork and live canvases stay on the compositor. No WebGL-to-2D frame copies.
const dusk=document.createElement('div');dusk.id='dusk-stage';document.querySelector('#stage').appendChild(dusk);
if(plate){plate.alt='';plate.draggable=false;plate.className='dusk-plate';dusk.appendChild(plate)}dusk.appendChild(canvas);
const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(1);renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;renderer.domElement.className='dusk-models';dusk.appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,2000);camera.position.set(0,0,800);camera.lookAt(0,0,0);
scene.add(new THREE.HemisphereLight(0xfff5ec,0xc3b4b0,2.3));const sunlight=new THREE.DirectionalLight(0xffead2,2.5);sunlight.position.set(-300,650,450);scene.add(sunlight);const fill=new THREE.DirectionalLight(0xe0ebf0,.8);fill.position.set(400,300,-100);scene.add(fill);
function prepare(root){const materials=[];root.traverse(o=>{if(o.material){o.material=o.material.clone();materials.push(o.material)}});root.userData.fadeMaterials=materials;root.userData.lastOpacity=-1;}
const herd=Array.from({length:3},()=>{const a=antelope();prepare(a.root);a.body.scale.z=.90;scene.add(a.root);return a});
const vehicles=[0xece1ca,0xc57e60,0xe6dcc6,0xb0b7b1].map((color,i)=>{const c=car(color,i===3);prepare(c.root);scene.add(c.root);return c});
const route=[[568,922],[573,781],[622,688],[646,637],[720,632],[723,441]],lengths=[0];for(let i=1;i<route.length;i++)lengths[i]=lengths[i-1]+Math.hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]);
function readScroll(){targetPosition=clamp(scrollY/scrollLimit)}
function resize(){const width=innerWidth,height=innerHeight,ratio=width/height;scale=Math.max(width/W,height/H)*(ratio<.7?1:1.008);left=clamp(width/2-(ratio<.7?720:W/2)*scale,width-W*scale,0);top=(height-H*scale)/2;dusk.style.width=W*scale+'px';dusk.style.height=H*scale+'px';
 const renderScale=Math.min(1,scale*Math.min(devicePixelRatio,1.5));canvas.width=Math.round(W*renderScale);canvas.height=Math.round(H*renderScale);fxScale=canvas.width/W;renderer.setSize(canvas.width,canvas.height,false);scrollLimit=Math.max(1,document.documentElement.scrollHeight-height);readScroll();lastBlend=-1;}
addEventListener('resize',resize);addEventListener('scroll',readScroll,{passive:true});addEventListener('touchmove',()=>{if(!nightInteractive)touchScrolling=true},{passive:true});addEventListener('touchend',()=>touchScrolling=false,{passive:true});addEventListener('touchcancel',()=>touchScrolling=false,{passive:true});resize();
addEventListener('visibilitychange',()=>{hidden=document.hidden;last=performance.now();notifyNight()});
function loadNight(){if(night)return;night=document.createElement('iframe');night.title='雪夜交互场景，A 自动迁徙，V 切换视角';night.tabIndex=-1;night.setAttribute('aria-hidden','true');if(assets.nightHTML)night.srcdoc=assets.nightHTML;else night.src='./js/night/index.html';stage.appendChild(night);}
function notifyNight(){night?.contentWindow?.postMessage({type:'journey-visibility',visible:nightActive&&!hidden},'*');}
function sendCommand(key){loadNight();if(nightReady)night.contentWindow.postMessage({type:'journey-command',key},'*');else pendingCommands.push(key);}
function enterNight(key){locked=false;helpOnEntry=!key;loadNight();window.scrollTo({top:scrollLimit,behavior:reduced?'instant':'smooth'});if(key)sendCommand(key);}
function leaveNight(){locked=false;window.focus();document.activeElement?.blur();window.scrollTo({top:0,behavior:reduced?'instant':'smooth'});}
previousScene.onclick=leaveNight;
addEventListener('keydown',e=>{if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.isContentEditable||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const key=/^Key[AVRHP]$/.test(e.code)?e.code.slice(3).toLowerCase():e.code==='Space'?' ':e.key.toLowerCase();if(key==='p'){e.preventDefault();saveScreenshot();return;}if(!['a','v','r','h','?',' '].includes(key)||(!nightInteractive&&!['a','v'].includes(key)))return;e.preventDefault();if(nightInteractive)sendCommand(key);else enterNight(key);});
addEventListener('message',e=>{if(e.source!==night?.contentWindow)return;
 if(e.data?.type==='journey-night-ready'){nightReady=true;lastBlend=-1;notifyNight();for(const key of pendingCommands.splice(0))sendCommand(key)}
 if(e.data?.type==='journey-scroll'&&Number.isFinite(e.data.delta))window.scrollBy({top:e.data.delta,behavior:'instant'});
 
 if(e.data?.type==='journey-screenshot')saveScreenshot();
});
setTimeout(loadNight,1800);
function pathSample(u){const distance=clamp(u)*lengths.at(-1);let i=1;while(i<route.length-1&&lengths[i]<distance)i++;const f=(distance-lengths[i-1])/(lengths[i]-lengths[i-1]);return{x:mix(route[i-1][0],route[i][0],f),y:mix(route[i-1][1],route[i][1],f),distance};}
function shadow(x,y,size,alpha=.10){paint.save();paint.translate(x+size*.17,y+2);paint.scale(1,.23);const g=paint.createRadialGradient(0,0,0,0,0,size*.65);g.addColorStop(0,'rgba(71,63,54,'+alpha+')');g.addColorStop(1,'rgba(71,63,54,0)');paint.fillStyle=g;paint.fillRect(-size,-size,size*2,size*2);paint.restore();}
function opacity(root,value){if(Math.abs(root.userData.lastOpacity-value)<.0001)return;root.userData.lastOpacity=value;for(const mat of root.userData.fadeMaterials){mat.transparent=value<.999;mat.opacity=value}}
function animateDusk(t){paint.setTransform(fxScale,0,0,fxScale,0,0);paint.clearRect(0,0,W,H);
 for(let i=0;i<herd.length;i++){const u=(t/57+i*.15+.18)%1,p=pathSample(u),fade=smooth(0,.035,u)*(1-smooth(.93,1,u)),a=herd[i],size=48-i*3;a.root.visible=fade>.005;a.root.position.set(p.x-13-W/2,H/2-p.y,10+i);a.root.scale.setScalar(size);a.root.rotation.set(.07,-1.02,0);opacity(a.root,fade);a.pose(t+i*.4,true,p.distance/47,0);shadow(p.x-13,p.y,size,.10*fade);}
 for(let i=0;i<vehicles.length;i++){const c=vehicles[i],u=(t/23+i/4+.10)%1,x=-70+u*1690,y=302+x*.092+4,size=33,fade=smooth(0,.06,u)*(1-smooth(.94,1,u));c.root.position.set(x-W/2,H/2-y,18);c.root.scale.setScalar(size);c.root.rotation.set(.31,-.24,-.089);opacity(c.root,fade);c.wheels.forEach(w=>w.rotation.y=t*5);shadow(x,y,size,.10*fade);
  const glow=paint.createRadialGradient(x+size*.53,y-4,0,x+size*.53,y-4,40);glow.addColorStop(0,'rgba(255,208,119,'+(.42*fade*(1+musicVisual.pulse*.20))+')');glow.addColorStop(.25,'rgba(255,189,84,'+(.16*fade*(1+musicVisual.pulse*.20))+')');glow.addColorStop(1,'rgba(255,189,84,0)');paint.fillStyle=glow;paint.fillRect(x-25,y-45,100,85);
 }
 const moon=paint.createRadialGradient(1224,92,10,1224,92,65);moon.addColorStop(0,'rgba(255,199,109,.06)');moon.addColorStop(1,'rgba(255,199,109,0)');paint.fillStyle=moon;paint.fillRect(1159,27,130,130);
 renderer.render(scene,camera);duskFrames++;
}
function render(){const blend=smooth(.14,.86,position),effective=nightReady?blend:0;
 const interactive=nightReady&&position>.92;if(interactive!==nightInteractive){nightInteractive=interactive;stage.classList.toggle('interactive',interactive);previousScene.hidden=!interactive;night.tabIndex=interactive?0:-1;night.setAttribute('aria-hidden',String(!interactive));if(interactive&&firstNightEntry){firstNightEntry=false;if(helpOnEntry)night.contentWindow.postMessage({type:'journey-first-entry'},'*')}if(!interactive&&document.activeElement===night){night.blur();window.focus()}}
 const music=musicVisual={pulse:0,energy:0};sunlight.intensity=2.5*(1+music.energy*.035);if(nightReady&&nightActive&&performance.now()-lastMusicMessage>32){night.contentWindow.postMessage({type:'journey-music',visual:music},'*');lastMusicMessage=performance.now()}
 if(blend!==lastBlend){stage.style.opacity=effective;dusk.style.opacity=1-effective;dusk.style.visibility=effective>=.999?'hidden':'visible';dusk.style.transform='translate3d('+left+'px,'+(top-blend*32)+'px,0)';lastBlend=blend;}
 const shouldPlay=blend>.02;if(shouldPlay!==nightActive){nightActive=shouldPlay;notifyNight()}if(position>.15)loadNight();
 if(effective<.999)animateDusk(reduced?0:elapsed);
 const cueOpacity=position>.06||elapsed>7?'0':'1';if(cue.style.opacity!==cueOpacity)cue.style.opacity=cueOpacity;if(hint.style.opacity!==cueOpacity)hint.style.opacity=cueOpacity;
}
async function saveScreenshot(){
 if(savingScreenshot||!loaded)return;savingScreenshot=true;
 try{
  const {width,height}=snapshotSize(),image=document.createElement('canvas');image.width=width;image.height=height;const ctx=image.getContext('2d'),factor=width/innerWidth,blend=smooth(.14,.86,position),effective=nightReady?blend:0;
  ctx.fillStyle='#50606c';ctx.fillRect(0,0,width,height);
  if(effective>0){const nightImage=night.contentWindow.scenePreview.captureImage(width,height);ctx.globalAlpha=effective;ctx.drawImage(nightImage,0,0);ctx.globalAlpha=1;}
  if(effective<1){const size=renderer.getSize(new THREE.Vector2());try{
   renderer.setSize(Math.round(W*scale*factor),Math.round(H*scale*factor),false);renderer.render(scene,camera);
   // Flatten the dusk image, painted lighting and live models before applying the scene fade.
   const layer=document.createElement('canvas');layer.width=width;layer.height=height;const context=layer.getContext('2d'),x=left*factor,y=(top-blend*32)*factor,w=W*scale*factor,h=H*scale*factor;
   context.drawImage(plate,x,y,w,h);context.drawImage(canvas,x,y,w,h);context.drawImage(renderer.domElement,x,y,w,h);ctx.globalAlpha=1-effective;ctx.drawImage(layer,0,0);ctx.globalAlpha=1;
  }finally{renderer.setSize(size.x,size.y,false);renderer.render(scene,camera);}}
  last=performance.now();const label=effective>=.999?(night.contentWindow.scenePreview.getState().firstPerson?'雪夜-第一视角':'雪夜-第三视角'):effective>0?'暮色至雪夜':'傍晚公路';lastScreenshot=await downloadSnapshot(image,label);
 }catch(error){console.error(error);const message=document.querySelector('#error');if(message.hidden){const original=message.textContent;message.textContent='截图未能保存，请再按 P 重试';message.hidden=false;setTimeout(()=>{message.hidden=true;message.textContent=original},3500);}}
 finally{savingScreenshot=false;}
}
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.06,(now-last)/1000);last=now;if(hidden||!loaded)return;if(!locked){elapsed+=dt;position=touchScrolling||reduced?targetPosition:mix(position,targetPosition,1-Math.exp(-dt*(coarse?16:9)));if(Math.abs(position-targetPosition)<.0004)position=targetPosition;}render();}
if(plate){await renderer.compileAsync(scene,camera);loaded=true;render();document.querySelector('#loader').style.opacity='0';setTimeout(()=>document.querySelector('#loader').remove(),900);requestAnimationFrame(frame);}
window.journeyPreview={getState:()=>({lastScreenshot,savingScreenshot,position,elapsed,nightReady,nightActive,nightInteractive,loaded,chapter:Math.round(position),scene:position<.5?'dusk':'night',scenes:2,models:herd.length,cars:vehicles.length,duskFrames,compositorLayers:true}),enterNight,leaveNight,seek(value){position=clamp(value);locked=true;render()},release(){locked=false},time(value){elapsed=value;render()},reset(){locked=false;window.scrollTo(0,0);targetPosition=0;position=0;elapsed=0;render()}};
