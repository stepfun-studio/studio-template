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
import {createCapture} from './corner-capture.js';
import {createCaptureRenderer} from './corner-capture-renderer.js';
import {EN,tr,missingTranslations,onLocaleChange,updateMetadata} from './corner-i18n.js';
import {interiorOcclusion} from './interior-occlusion.js';

const status=document.createElement('p');status.className='scene-error';status.setAttribute('role','status');status.textContent=tr('正在点亮这一条小街…');document.body.append(status);
updateMetadata();
start().catch(error=>{console.error(error);status.hidden=false;status.textContent=tr('三维街角暂时无法打开。请开启浏览器图形加速后重新打开。');});
async function start(){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label',tr('主理人小屋三维场景。点击店铺进入，拖动旋转，室内使用 WASD 行走。'));document.body.append(canvas);
  const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(env,.04).texture;scene.environmentIntensity=.24;env.dispose();pmrem.dispose();
  const hemisphere=new T.HemisphereLight('#fff7dc','#71918b',1.75);scene.add(hemisphere);
  const sunlight=new T.DirectionalLight('#fff1d1',2.75);sunlight.position.set(-8,22,17);sunlight.castShadow=true;sunlight.shadow.mapSize.set(2048,2048);Object.assign(sunlight.shadow.camera,{left:-19,right:21,top:20,bottom:-18,near:1,far:70});sunlight.shadow.bias=-.0002;sunlight.shadow.normalBias=.028;scene.add(sunlight);
  const fill=new T.DirectionalLight('#b5edff',.65);fill.position.set(18,12,-6);scene.add(fill);
  const neighborhood=await createNeighborhood(),weather=createWeather(neighborhood);configureTextureSampling(renderer,scene);scene.fog=new T.FogExp2(P.sky,0);
  const camera=new T.PerspectiveCamera(38,innerWidth/innerHeight,.06,220);const homeTarget=new T.Vector3(1,-.1,1),homeDirection=new T.Vector3(1,.84,1.26).normalize();
  const controls=new OrbitControls(camera,canvas);controls.target.copy(homeTarget);controls.enableDamping=true;controls.dampingFactor=.07;controls.minDistance=17;controls.maxDistance=110;controls.minPolarAngle=.12;controls.maxPolarAngle=1.47;controls.panSpeed=.5;controls.zoomSpeed=.85;
  const target=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const composer=new EffectComposer(renderer,target),renderPass=new RenderPass(scene,camera),occlusion=interiorOcclusion(scene,camera,innerWidth,innerHeight);composer.addPass(renderPass);composer.addPass(occlusion);const bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.17,.5,1);composer.addPass(bloom);composer.addPass(new OutputPass());
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');let nav,ui,media,tour=null,baseDistance=0,frames=0,motionPreference=reduced.matches;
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
    const inside=Boolean(nav?.active);
    occlusion.enabled=inside;
    color(hemisphere.color,'sky');color(hemisphere.groundColor,'ground');color(sunlight.color,'key');hemisphere.intensity=scalar('hemi')*(inside?.36:1);sunlight.intensity=scalar('intensity');fill.intensity=scalar('fill')*(inside?.3:1);
    bloom.strength=inside?.09:scalar('bloom');bloom.threshold=1.1;renderer.toneMappingExposure=scalar('exposure');scene.environmentIntensity=inside?.16:scalar('environment');M.lamp.emissiveIntensity=scalar('glow');
    for(const shop of neighborhood.shops){shop.light.intensity=inside?(shop.id===nav.active.id?7:2):scalar('point');shop.windowLight.intensity=inside&&shop.id===nav.active.id?(85*weather.weights.sun+28*weather.weights.rain+55*weather.weights.snow):0;for(const light of shop.upperLights||[])light.intensity=scalar('point')*.75;}
  }
  ui=createUI({enter:id=>nav.enter(id),exit:()=>nav.exit(),move:(key,pressed)=>nav.move(key,pressed),weather:mode=>{weather.select(mode);ui.setWeather(mode);},tour:toggleTour,photo:()=>media.photo(),record:()=>media.record(),stopRecording:()=>media.stop(),resetCapture:()=>media.reset()});ui.setWeather(weather.mode);
  const captureRenderer=createCaptureRenderer({renderer,scene,camera,bloom,getView:()=>({target:controls.target,baseDistance,inside:Boolean(nav?.active),transitioning:nav?.transitioning,overviewFov:overviewFov()})});
  media=createCapture({canvas,describe:()=>`${tr('主理人小屋')}-${nav.active?.short||tr('全景')}-${weather.name}`,renderFrame:ctx=>{weather.update(0,reduced.matches);lighting();captureRenderer.draw(ctx);},releaseFrame:()=>captureRenderer.release(),onState:state=>ui.setCaptureState(state),onResult:result=>ui.showCaptureResult(result),onNotice:message=>ui.announce(message)});
  nav=createNavigation({camera,controls,canvas,shops:neighborhood.shops,pickables:[...neighborhood.shops.map(s=>s.root),neighborhood.street],reduced,onDirect:stopTour,onMode:(shop,transitioning)=>ui.setMode(shop,transitioning)});
  onLocaleChange(()=>{for(const shop of neighborhood.shops)for(const key of ['name','short','tag'])shop[key]=tr(shop[key]);status.textContent=tr(status.textContent);canvas.setAttribute('aria-label',tr(canvas.getAttribute('aria-label')));});
  controls.addEventListener('start',stopTour);reduced.addEventListener('change',()=>{stopTour();ui.setTour(false,reduced.matches);});
  fit();controls.saveState();addEventListener('resize',fit);ui.setTour(false,reduced.matches);
  const clock=new T.Clock(),projected=new T.Vector3();
  renderer.setAnimationLoop(()=>{
    const dt=Math.min(clock.getDelta(),.05);if(document.hidden&&frames)return;
    if(motionPreference!==reduced.matches){motionPreference=reduced.matches;stopTour();ui.setTour(false,motionPreference);}
    if(tour){tour.elapsed+=dt;const p=Math.min(1,tour.elapsed/24),s=tour.s.clone();s.theta+=p*p*(3-2*p)*Math.PI*2;controls.target.copy(tour.target);camera.position.copy(tour.target).add(new T.Vector3().setFromSpherical(s));if(p===1)stopTour();}
    if(!nav.active&&!nav.transitioning){controls.target.clamp(new T.Vector3(-5,-2,-5),new T.Vector3(7,6,7));controls.update();}
    nav.update(dt);if(neighborhood.update(reduced.matches?1:dt,nav.active?.id)||frames<2)renderer.shadowMap.needsUpdate=true;
    weather.update(dt,reduced.matches);lighting();composer.render();media.update(performance.now());
    if(!nav.active&&!nav.transitioning){
      neighborhood.shops.forEach((shop,i)=>{projected.copy(shop.marker).project(camera);const pin=ui.pins[i];pin.hidden=projected.z>1||projected.z< -1||Math.abs(projected.x)>1||Math.abs(projected.y)>1;pin.style.transform=`translate(${(projected.x*.5+.5)*innerWidth}px,${(-projected.y*.5+.5)*innerHeight-18}px) translate(-50%,-100%)`;});
    }
    if(++frames===1)status.hidden=true;
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();media.stop('context');renderer.setAnimationLoop(null);ui.disable();status.hidden=false;status.textContent=tr('三维画面已暂停，请重新打开页面恢复街角。');});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  window.__corner={scene,camera,controls,renderer,nav,neighborhood,weather,ui,reduced,media,captureRenderer,locale:{get language(){return EN?'en':'zh-CN';},missing:missingTranslations},get frames(){return frames;},get night(){return weather.mode==='rain';},get blend(){return weather.weights.rain;},get touring(){return Boolean(tour);},get busy(){return ['photo','starting','processing'].includes(media.state);},get baseDistance(){return baseDistance;}};
}
