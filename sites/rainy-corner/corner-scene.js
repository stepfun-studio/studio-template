import {T,scene,configureTextureSampling} from './kit.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {PALETTE as P} from './corner-data.js';
import {createNeighborhood} from './nanshan-model.js';
import {createUI} from './corner-ui.js';
import {createNavigation} from './corner-navigation.js';
import {createWeather} from './nanshan-weather.js';
import {M} from './nanshan-materials.js';

const status=document.createElement('p');status.className='scene-error';status.setAttribute('role','status');status.textContent='正在点亮这一条小街…';document.body.append(status);
try{start();}catch(error){console.error(error);status.hidden=false;status.textContent='三维街角暂时无法打开。请开启浏览器图形加速后重新打开。';}
function start(){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','听雨街角三维场景。点击店铺进入，拖动旋转，室内使用 WASD 行走。');document.body.append(canvas);
  const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(env,.04).texture;scene.environmentIntensity=.24;env.dispose();pmrem.dispose();
  const hemisphere=new T.HemisphereLight('#fff7dc','#71918b',1.75);scene.add(hemisphere);
  const sunlight=new T.DirectionalLight('#fff1d1',2.75);sunlight.position.set(-8,22,17);sunlight.castShadow=true;sunlight.shadow.mapSize.set(2048,2048);Object.assign(sunlight.shadow.camera,{left:-19,right:21,top:20,bottom:-18,near:1,far:70});sunlight.shadow.bias=-.0002;sunlight.shadow.normalBias=.028;scene.add(sunlight);
  const fill=new T.DirectionalLight('#b5edff',.65);fill.position.set(18,12,-6);scene.add(fill);
  const neighborhood=createNeighborhood(),weather=createWeather(neighborhood);configureTextureSampling(renderer,scene);scene.fog=new T.FogExp2(P.sky,0);
  const camera=new T.PerspectiveCamera(38,innerWidth/innerHeight,.06,220);const homeTarget=new T.Vector3(1,-.1,1),homeDirection=new T.Vector3(1,.84,1.26).normalize();
  const controls=new OrbitControls(camera,canvas);controls.target.copy(homeTarget);controls.enableDamping=true;controls.dampingFactor=.07;controls.minDistance=17;controls.maxDistance=110;controls.minPolarAngle=.12;controls.maxPolarAngle=1.47;controls.panSpeed=.5;controls.zoomSpeed=.85;
  const target=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const composer=new EffectComposer(renderer,target),renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.17,.5,1);composer.addPass(bloom);composer.addPass(new OutputPass());
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');let nav,ui,tour=null,busy=false,baseDistance=0,frames=0,motionPreference=reduced.matches;
  function overviewFov(){return innerWidth/innerHeight<.8?49:38;}
  function fit(){
    stopTour();const aspect=innerWidth/innerHeight,next=aspect<.8?46/aspect:57,ratio=baseDistance?next/baseDistance:1;
    camera.aspect=aspect;
    if(!nav?.active&&!nav?.transitioning){if(baseDistance)camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);else camera.position.copy(controls.target).addScaledVector(homeDirection,next);camera.fov=overviewFov();controls.update();}
    nav?.resize(ratio,overviewFov());baseDistance=next;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);
    controls.position0.copy(homeTarget).addScaledVector(homeDirection,next);controls.target0.copy(homeTarget);
  }
  function stopTour(){if(!tour)return;tour=null;ui?.setTour(false,reduced.matches);}
  function toggleTour(){
    if(nav.active||nav.transitioning)return;if(tour){stopTour();return;}
    const s=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if(reduced.matches){s.theta+=Math.PI/4;camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(s));controls.update();return;}
    tour={s,elapsed:0,target:controls.target.clone()};ui.setTour(true,false);
  }
  const states={
    sun:{background:P.sky,sky:'#f6f2d9',ground:'#8c947d',key:'#fff0cf',hemi:.75,intensity:3,fill:.4,bloom:.08,exposure:1.03,environment:.24,point:15,fog:0,glow:1.3},
    rain:{background:'#19394c',sky:'#b0cbdc',ground:'#5f7480',key:'#accedc',hemi:.85,intensity:.87,fill:.65,bloom:.23,exposure:1.09,environment:.21,point:27,fog:.0025,glow:3.3},
    snow:{background:'#b6cbd7',sky:'#e0edf1',ground:'#a0b0b9',key:'#e4edf1',hemi:1.15,intensity:1.45,fill:.5,bloom:.13,exposure:1.04,environment:.3,point:20,fog:.006,glow:2}
  };
  for(const state of Object.values(states))for(const key of ['background','sky','ground','key'])state[key]=new T.Color(state[key]);
  const temporary=new T.Color();scene.background=new T.Color();
  function scalar(key){return Object.entries(states).reduce((sum,[name,state])=>sum+state[key]*weather.weights[name],0);}
  function color(target,key){target.setRGB(0,0,0);for(const [name,state]of Object.entries(states))target.add(temporary.copy(state[key]).multiplyScalar(weather.weights[name]));}
  function lighting(){
    color(scene.background,'background');scene.fog.color.copy(scene.background);scene.fog.density=scalar('fog');
    color(hemisphere.color,'sky');color(hemisphere.groundColor,'ground');color(sunlight.color,'key');hemisphere.intensity=scalar('hemi');sunlight.intensity=scalar('intensity');fill.intensity=scalar('fill');
    bloom.strength=scalar('bloom');bloom.threshold=1.1;renderer.toneMappingExposure=scalar('exposure');scene.environmentIntensity=scalar('environment')+(nav?.active ? .06 : 0);M.lamp.emissiveIntensity=scalar('glow');
    for(const shop of neighborhood.shops){shop.light.intensity=scalar('point');for(const light of shop.upperLights||[])light.intensity=scalar('point')*.75;}
  }
  async function capture(){
    if(busy)return;busy=true;stopTour();ui.setBusy(true);ui.announce('正在生成 PNG…',true);
    try{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      if(renderer.getContext().isContextLost())throw new Error('WebGL context lost');
      const output=document.createElement('canvas'),width=Math.round(canvas.width),height=Math.round(canvas.height);output.width=width;output.height=height;
      weather.update(0,true);lighting();composer.render();const ctx=output.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');ctx.drawImage(canvas,0,0);
      const blob=await new Promise((resolve,reject)=>output.toBlob(b=>b?resolve(b):reject(new Error('No PNG payload')),'image/png'));if(blob.size<1024)throw new Error('PNG payload too small');
      const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`听雨街角-${nav.active?.short||'全景'}-${weather.name}.png`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);ui.announce('画面已保存为 PNG · 请查看浏览器下载');
    }catch(error){console.error('Capture failed',error);ui.announce('画面保存失败，请重试。',true);}finally{busy=false;ui.setBusy(false);}
  }
  ui=createUI({enter:id=>nav.enter(id),exit:()=>nav.exit(),move:(key,pressed)=>nav.move(key,pressed),weather:mode=>{weather.select(mode);ui.setWeather(mode);},tour:toggleTour,capture});ui.setWeather(weather.mode);
  nav=createNavigation({camera,controls,canvas,shops:neighborhood.shops,pickables:[...neighborhood.shops.map(s=>s.root),neighborhood.street],reduced,onDirect:stopTour,onMode:(shop,transitioning)=>ui.setMode(shop,transitioning)});
  controls.addEventListener('start',stopTour);reduced.addEventListener('change',()=>{stopTour();ui.setTour(false,reduced.matches);});
  fit();controls.saveState();addEventListener('resize',fit);ui.setTour(false,reduced.matches);
  const clock=new T.Clock(),projected=new T.Vector3();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.05);if(document.hidden&&frames)return;
    if(motionPreference!==reduced.matches){motionPreference=reduced.matches;stopTour();ui.setTour(false,motionPreference);}
    if(tour){tour.elapsed+=dt;const p=Math.min(1,tour.elapsed/24),s=tour.s.clone();s.theta+=p*p*(3-2*p)*Math.PI*2;controls.target.copy(tour.target);camera.position.copy(tour.target).add(new T.Vector3().setFromSpherical(s));if(p===1)stopTour();}
    if(!nav.active&&!nav.transitioning){controls.target.clamp(new T.Vector3(-5,-2,-5),new T.Vector3(7,6,7));controls.update();}
    nav.update(dt);if(neighborhood.update(reduced.matches?1:dt,nav.active?.id)||frames<2)renderer.shadowMap.needsUpdate=true;
    weather.update(dt,reduced.matches);lighting();composer.render();
    if(!nav.active&&!nav.transitioning){
      neighborhood.shops.forEach((shop,i)=>{projected.copy(shop.marker).project(camera);const pin=ui.pins[i];pin.hidden=projected.z>1||projected.z< -1||Math.abs(projected.x)>1||Math.abs(projected.y)>1;pin.style.transform=`translate(${(projected.x*.5+.5)*innerWidth}px,${(-projected.y*.5+.5)*innerHeight-18}px) translate(-50%,-100%)`;});
    }
    if(++frames===1)status.hidden=true;
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer.setAnimationLoop(null);ui.disable();status.hidden=false;status.textContent='三维画面已暂停，请重新打开页面恢复街角。';});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  window.__corner={scene,camera,controls,renderer,nav,neighborhood,weather,ui,reduced,get frames(){return frames;},get night(){return weather.mode==='rain';},get blend(){return weather.weights.rain;},get touring(){return Boolean(tour);},get busy(){return busy;},get baseDistance(){return baseDistance;}};
}
