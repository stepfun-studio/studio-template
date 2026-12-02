async function mountPainting(T) {
  const byId=id=>document.getElementById(id);
  const canvas=byId("painting"), advance=byId("advance"), hint=byId("hint"), legend=byId("phaseName");
  const guide=byId("guide"), scrub=byId("scrub"), density=byId("density"), joystick=byId("joystick");
  const mobile=matchMedia("(pointer:coarse)").matches, reduced=matchMedia("(prefers-reduced-motion:reduce)").matches;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
  const scene=new T.Scene();
  scene.background=new T.Color(0x071125);
  const camera=new T.PerspectiveCamera(54,1,.09,290);
  const ctx={T,THREE:T,scene,renderer,camera,mobile,reduced,overview:new T.Vector3(0,12,34),target:new T.Vector3(0,8,-10)};
  let dpr=Math.min(devicePixelRatio,mobile?1.4:1.65);
  function resize(){
    renderer.setPixelRatio(dpr);
    const width=canvas.clientWidth,height=Math.max(1,canvas.clientHeight);
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }
  resize();
  const world=buildWorld(ctx);
  illuminateVillage(ctx,world);
  const sky=buildSky(ctx);
  ctx.world=world;ctx.sky=sky;
  ctx.relief=await buildPaintRelief(ctx);
  const relief=ctx.relief,burst=buildBurst(ctx,world,sky),splats=buildGaussianPainting(ctx);
  ctx.moonCenter=sky.moonCenter;
  const view=new PaintingCamera(ctx,camera,world);
  let phase="orbit", p=0, since=performance.now(), pStart=0, heldDrag=false, focusReturn=null;
  let fromOil=false,routeProgress=0,routeDuration=1,autoWalk=false,refocusStart=0;
  let splatProgress=0,splatScale=.89,sidePreview=false;
  const splatOrigin=new T.Vector3(),splatUV=new T.Vector2();
  const oilHit=new T.Vector3(),zoomTools=byId("zoomTools");
  const ray=new T.Raycaster(), ndc=new T.Vector2();
  const paintedSky=new T.Sphere(ctx.overview,sky.moonCenter.distanceTo(ctx.overview));
  const titles={orbit:"Overlook",burst:"Dispersing",cloud:"Particle field",rebuild:"Reassembling",assembled:"The painting","splat-in":"Scattering light",splats:"Particle painting","splat-return":"Reassembling",entry:"Hillside path",walk:"Village"};
  const copy={
    orbit:mobile?"Drag to orbit · Pinch to zoom":"Drag to orbit · Scroll to zoom",
    burst:"Follow the wave of moonlight",
    cloud:mobile?"Drag to orbit · Pinch to zoom":"Drag to orbit · Scroll to zoom",
    rebuild:"Particles are returning to the painting",assembled:mobile?"Tap the painting to scatter its light":"Click the painting to scatter its light",
    "splat-in":"Drag to follow the rising lights",splats:mobile?"Drag to orbit · Tap to scatter":"Drag to orbit · Click to scatter","splat-return":"Particles are returning to the painting",entry:"Drag to look around",
    walk:mobile?"Joystick to walk · Drag to look":"WASD to walk · Drag to look"
  };
  const actionLabel={orbit:"Touch the moon",burst:"Dispersing",cloud:"Reassemble painting",rebuild:"Reassembling",assembled:"Walk into the lane","splat-in":"Scattering",splats:"Reassemble painting","splat-return":"Reassembling",entry:"Walk",walk:"Return to the painting"};
  const shopfronts=[["Bakehouse",world.landmarks.bakehouse],["Lantern house",world.landmarks.lantern],["Cooper's yard",world.landmarks.cooperage]];
  const facing=new T.Vector3(),sightline=new T.Vector3();
  const street=buildStreetEncounters(ctx);
  const visit=createGuidedVisit({T,byId,mobile,reduced,scene,view,camera,relief,street,
    phase:()=>phase,isWalking:()=>autoWalk,refresh:paintLabels,act:guidedAction});
  function streetName(){
    camera.getWorldDirection(facing);
    let title=titles.walk,best=.58;
    for(const [name,point] of shopfronts){
      sightline.copy(point).sub(camera.position);
      const distance=sightline.length();
      if(distance<.12||distance>12)continue;
      const weight=sightline.multiplyScalar(1/distance).dot(facing)-.020*distance;
      if(weight>best){title=name;best=weight;}
    }
    if(legend.textContent!==title)legend.textContent=title;
  }
  function paintLabels(){
    document.body.dataset.phase=phase;legend.textContent=titles[phase];hint.textContent=copy[phase];
    advance.lastElementChild.textContent=phase==="entry"?(autoWalk?"Pause walk":"Continue walking"):actionLabel[phase];
    byId("actionIcon").innerHTML=phase==="orbit"?'<path d="M18.9 15.2A8.2 8.2 0 0 1 8.8 5.1 8.2 8.2 0 1 0 18.9 15.2Z"/>':
      phase==="walk"?'<path d="m10 5-7 7 7 7M4 12h10a5 5 0 0 1 5 5"/>':'<path d="M4 12h11m-4-4 4 4-4 4M16 5h4v14h-4"/>';
    advance.disabled=!["orbit","cloud","assembled","splats","entry","walk"].includes(phase);
    byId("front").hidden=!["assembled","splat-in","splats"].includes(phase);
    byId("gaussian").hidden=phase!=="assembled";
    zoomTools.hidden=!["orbit","burst","cloud","assembled","splat-in","splats"].includes(phase);
    density.hidden=phase!=="cloud"&&phase!=="splats";
    if(!density.hidden){
      const sizes=phase==="splats",label=sizes?"Particle size":"Dispersion";
      density.firstElementChild.textContent=label;scrub.setAttribute("aria-label",label);
      scrub.min=sizes?58:0;scrub.max=sizes?118:100;
      scrub.value=sizes?Math.round(splatScale*100):Math.round(p*100);
    }
    joystick.hidden=!(phase==="walk"&&mobile);
    canvas.style.cursor=phase==="walk"?"crosshair":"grab";
    if(!visit.active)byId("live").textContent=titles[phase]+". "+copy[phase];
    visit.draw();
  }
  function change(next){
    const previous=phase;
    sidePreview=false;phase=next;since=performance.now();visit.sync(previous,next);paintLabels();
  }
  function reset(){
    street.reset();
    splats.hide();splatProgress=0;world.group.visible=sky.group.visible=true;
    p=0;fromOil=false;routeProgress=0;autoWalk=false;refocusStart=0;burst.reset();relief.off();scrub.value=100;view.home();
    renderer.shadowMap.needsUpdate=true;
    releaseAll();change("orbit");
  }
  function showPainting(side=false){
    view.openSpace=true;view.beginFraming(side);view.framePainting(1);
    burst.gather(1,performance.now()*.001);relief.show(1);change("assembled");
  }
  function paintingHome(){reset();showPainting();}
  function prepareSplats(){
    if(splats.count)return;
    const dust=burst.group.visible;
    burst.group.visible=false;
    try{splats.prepare();}finally{burst.group.visible=dust;}
  }
  function beginSplats(point,instant=false){
    interruptFraming();releaseAll();splatOrigin.copy(point);relief.paintUV(point,splatUV);
    prepareSplats();splats.setFootprintScale(splatScale);
    splatProgress=instant?1:0;
    splats.setOpacity(1);splats.setTransition(splatProgress,splatOrigin,performance.now()*.001);
    burst.reset();relief.splatTransition(splatProgress,splatOrigin);
    if(instant)world.group.visible=sky.group.visible=false;
    change(instant?"splats":"splat-in");
  }
  function returnFromSplats(){
    interruptFraming();releaseAll();world.group.visible=sky.group.visible=true;
    // The source Gaussians remain in place while the first returning grains
    // come into view. Both layers share the original camera and the same scan.
    burst.start(sky.moonCenter);p=pStart=1;fromOil=false;
    burst.setProgress(1,performance.now()*.001);burst.setOpacity(0);
    burst.gather(0,performance.now()*.001);relief.show(0);
    view.beginFraming();change("splat-return");
  }
  function scatter(point){
    if(phase!=="orbit"&&phase!=="assembled")return;
    fromOil=phase==="assembled";
    refocusStart=0;view.framing=null;view.onPainting=false;
    if(fromOil){oilHit.copy(point);burst.startPainting(point);relief.release(0,point);}
    else burst.start(point);
    view.openSpace=true;p=0;view.motion.x=view.motion.y=0;
    change("burst");
  }
  function advanceState(){
    if(visit.active){visit.primary();return;}
    if(phase==="orbit")scatter(sky.moonCenter.clone());
    else if(phase==="cloud"){pStart=p;releaseAll();view.beginFraming();change("rebuild");}
    else if(phase==="assembled"){beginVillageEntry();}
    else if(phase==="splats"){returnFromSplats();}
    else if(phase==="entry"){autoWalk=!autoWalk;view.walkKeys.clear();paintLabels();}
    else if(phase==="walk")paintingHome();
  }
  function stir(point){splats.pulse(point,performance.now()*.001);visit.stirred();}
  function guidedAction(action,point){
    switch(action){
      case "release":beginSplats(point||relief.getMoon());break;
      case "orbit":{
        const frontYaw=Math.atan2(relief.frontPosition.x-relief.frontTarget.x,relief.frontPosition.z-relief.frontTarget.z);
        facePainting(Math.cos(view.theta-frontYaw)>Math.cos(.29));break;
      }
      case "zoom":zoomBy(view.radius>1.1?.72:1.45);break;
      case "stir":stir(point||relief.getMoon());break;
      case "restore":returnFromSplats();break;
      case "enter":beginVillageEntry();break;
      case "path":autoWalk=!autoWalk;view.walkKeys.clear();paintLabels();break;
      case "face":{
        const lamp=point,eye=camera.position;
        view.walkAngles.yaw=Math.atan2(eye.x-lamp.x,eye.z-lamp.z);
        view.walkAngles.pitch=Math.atan2(lamp.y-eye.y,Math.hypot(lamp.x-eye.x,lamp.z-eye.z));
        break;
      }
    }
  }
  function moonHit(x,y){
    const r=canvas.getBoundingClientRect();
    ndc.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);
    ray.setFromCamera(ndc,camera);
    if(phase==="assembled"||phase==="splats")return relief.moonHit(ray);
    if(!ray.intersectObject(sky.moonPick,true).length)return null;
    // The larger pick volume makes the halo tappable; originate the wave on the pigment itself.
    return ray.ray.intersectSphere(paintedSky,new T.Vector3());
  }
  advance.addEventListener("click",advanceState);
  function facePainting(side=false){if(["assembled","splat-in","splats"].includes(phase)){releaseAll();view.beginFraming(side);refocusStart=performance.now();}}
  function interruptFraming(){if(refocusStart){view.framing=null;refocusStart=0;}}
  function zoomBy(factor){interruptFraming();view.zoom(factor);}
  byId("front").addEventListener("click",()=>facePainting(camera.position.distanceTo(relief.frontPosition)<1));
  byId("closer").addEventListener("click",()=>zoomBy(.72));
  byId("farther").addEventListener("click",()=>zoomBy(1/.72));
  byId("home").addEventListener("click",paintingHome);
  byId("gaussian").addEventListener("click",()=>beginSplats(relief.getMoon()));
  function scatterFrame(time){
    burst.setProgress(p,time);
    if(fromOil)relief.release(p,oilHit);
  }
  scrub.addEventListener("input",()=>{
    if(phase==="cloud"){p=Number(scrub.value)/100;scatterFrame(performance.now()/1000);}
    if(phase==="splats"){splatScale=Number(scrub.value)/100;splats.setFootprintScale(splatScale);}
  });
  const pointers=new Map();
  function releaseAll(){
    street.cancelGrip();
    heldDrag=false;pointers.clear();view.clearWalk();byId("stick").style.transform="";
    view.motion.x=view.motion.y=0;
  }
  const allowedToOrbit=()=>["orbit","cloud","burst","assembled","splat-in","splats"].includes(phase);
  const gap=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0||phase==="rebuild"||phase==="splat-return")return;
    canvas.focus({preventScroll:true});
    const object=pointers.size===0?visit.grasp(e.clientX,e.clientY):null;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,last:performance.now(),drag:false,multi:false,object});
    if(pointers.size>1){street.cancelGrip();pointers.forEach(a=>a.multi=true);}
    canvas.setPointerCapture(e.pointerId);view.motion.x=view.motion.y=0;heldDrag=true;
  });
  canvas.addEventListener("pointermove",e=>{
    const finger=pointers.get(e.pointerId);
    if(!finger){
      if(phase==="orbit"&&e.pointerType==="mouse")canvas.style.cursor=moonHit(e.clientX,e.clientY)?"pointer":"grab";
      return;
    }
    const oldGap=pointers.size===2?gap():0;
    const dx=e.clientX-finger.x,dy=e.clientY-finger.y,now=performance.now();
    const seconds=Math.max(.012,(now-finger.last)/1000);
    Object.assign(finger,{x:e.clientX,y:e.clientY,last:now});
    if(Math.hypot(finger.x-finger.x0,finger.y-finger.y0)>4)finger.drag=true;
    if(finger.object&&!finger.multi){if(street.held)visit.trace(e.clientX,e.clientY);return;}
    if(oldGap>0&&allowedToOrbit())zoomBy(oldGap/Math.max(2,gap()));
    else if(finger.drag&&!finger.multi){
      if(phase==="walk")street.stop();
      if(phase==="entry")view.lookAlong(dx,dy);
      else if(allowedToOrbit()||phase==="walk"){interruptFraming();view.drag(dx,dy,seconds,phase==="walk");}
    }
  });
  function pointerEnd(e,cancelled){
    const finger=pointers.get(e.pointerId);
    if(!finger)return;
    pointers.delete(e.pointerId);heldDrag=pointers.size>0;
    if(finger.object){if(!cancelled&&!finger.multi&&street.held)visit.trace(e.clientX,e.clientY);visit.drop(finger.object,cancelled||finger.multi);return;}
    if(!cancelled&&!finger.multi&&!finger.drag&&visit.hitObject(e.clientX,e.clientY))return;
    if(performance.now()-finger.last>85||cancelled||finger.multi)view.motion.x=view.motion.y=0;
    if(!cancelled&&!finger.multi&&!finger.drag&&["orbit","assembled","splats"].includes(phase)){
      const hit=moonHit(e.clientX,e.clientY);
      if(phase==="assembled"||phase==="splats"){
        const picked=relief.pickPainting(ray)||hit;
        if(picked){
          if(phase==="assembled")beginSplats(picked);
          else stir(picked);
        }
      }else if(hit)scatter(hit);
    }
  }
  canvas.addEventListener("pointerup",e=>pointerEnd(e,false));
  canvas.addEventListener("pointercancel",e=>pointerEnd(e,true));
  canvas.addEventListener("lostpointercapture",e=>pointerEnd(e,true));
  canvas.addEventListener("wheel",e=>{e.preventDefault();if(allowedToOrbit())zoomBy(Math.exp(T.MathUtils.clamp(e.deltaY*(e.deltaMode===1?16:1),-400,400)*.0011));},{passive:false});
  let thumb=null;
  function moveStick(e){
    const r=joystick.getBoundingClientRect(),limit=r.width*.32;
    const x=(e.clientX-r.left-r.width/2)/limit,y=(e.clientY-r.top-r.height/2)/limit;
    const m=Math.max(1,Math.hypot(x,y));
    view.stick.x=x/m;view.stick.y=y/m;
    byId("stick").style.transform="translate("+view.stick.x*limit+"px,"+view.stick.y*limit+"px)";
  }
  joystick.addEventListener("pointerdown",e=>{if(thumb!==null)return;street.cancelGrip();thumb=e.pointerId;joystick.setPointerCapture(thumb);moveStick(e);});
  joystick.addEventListener("pointermove",e=>{if(e.pointerId===thumb)moveStick(e);});
  const lift=e=>{if(e.pointerId===thumb){thumb=null;view.stick.x=view.stick.y=0;byId("stick").style.transform="";}};
  ["pointerup","pointercancel","lostpointercapture"].forEach(evt=>joystick.addEventListener(evt,lift));
  const openGuide=()=>{if(!guide.open){focusReturn=document.activeElement;releaseAll();guide.showModal();}};
  const closeGuide=()=>guide.close();
  byId("how").onclick=openGuide;byId("closeGuide").onclick=closeGuide;byId("resume").onclick=closeGuide;
  byId("restartVisit").onclick=()=>{
    focusReturn=canvas;closeGuide();paintingHome();visit.start();
  };
  guide.addEventListener("close",()=>focusReturn?.focus?.({preventScroll:true}));
  guide.addEventListener("click",e=>{if(e.target===guide&&e.target.getBoundingClientRect){const r=guide.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeGuide();}});
  addEventListener("keydown",e=>{
    if(guide.open||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==="KeyH"){e.preventDefault();openGuide();return;}
    if(e.code==="KeyR"){paintingHome();return;}
    if(e.target instanceof HTMLInputElement)return;
    if(["assembled","splat-in","splats"].includes(phase)&&e.code==="KeyF"){e.preventDefault();facePainting();return;}
    if((phase==="assembled"||phase==="splats")&&e.code==="KeyG"){
      e.preventDefault();
      if(!e.repeat){
        if(phase==="assembled")beginSplats(relief.getMoon());
        else stir(relief.getMoon());
      }
      return;
    }
    if(phase==="assembled"&&e.code==="KeyW"&&(!visit.active||document.body.dataset.step==="enter")){
      e.preventDefault();beginVillageEntry(true);view.walkKeys.add(e.code);return;
    }
    if(phase==="entry"&&["KeyW","KeyS","ArrowUp","ArrowDown"].includes(e.code)){
      e.preventDefault();view.walkKeys.add(e.code);return;
    }
    if(allowedToOrbit()&&["Equal","Minus","NumpadAdd","NumpadSubtract"].includes(e.code)){
      e.preventDefault();zoomBy(e.code==="Equal"||e.code==="NumpadAdd"?.82:1/.82);return;
    }
    if(e.code==="Enter"&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat)advanceState();return;}
    if(phase==="walk"&&["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)){e.preventDefault();street.cancelGrip();view.walkKeys.add(e.code);}
    else if(allowedToOrbit()&&e.code.startsWith("Arrow")){
      interruptFraming();
      e.preventDefault();const step=.045;view.theta+=e.code==="ArrowLeft"?step:e.code==="ArrowRight"?-step:0;
      view.tilt(e.code==="ArrowUp"?-step:e.code==="ArrowDown"?step:0);
    }
  });
  addEventListener("keyup",e=>view.walkKeys.delete(e.code));
  addEventListener("blur",releaseAll);
  function resizeView(){
    resize();
    if(phase==="orbit"&&view.portrait!==(innerWidth/innerHeight<.85))view.home();
    else if(["assembled","splat-in","splats"].includes(phase))view.setLens(relief.frontFov(camera));
    else if(!["rebuild","splat-return","entry"].includes(phase))view.setLens(view.worldLens());
  }
  new ResizeObserver(resizeView).observe(canvas);
  function beginVillageEntry(manual=false){
    interruptFraming();releaseAll();autoWalk=!manual;routeProgress=0;
    routeDuration=view.beginEntry();relief.enter(0);burst.enter(0,performance.now()*.001);
    change("entry");
  }
  let frame=0,last=performance.now(),slow=0;
  document.addEventListener("visibilitychange",()=>{releaseAll();if(!document.hidden)last=performance.now();});
  function render(now){
    const elapsed=(now-last)/1000;
    const dt=T.MathUtils.clamp(elapsed,0,.09), time=now*.001;
    last=now;
    if(frame>3&&elapsed>.065)slow+=elapsed>.13?3:1;
    else slow=Math.max(0,slow-2);
    if(slow>=18&&dpr>.76){dpr=Math.max(.76,dpr*.86);resize();slow=0;}
    const age=Math.max(0,(now-since)/1000);
    if(sidePreview&&!guide.open&&age>=.55){
      beginSplats(relief.getMoon());
    }else if(phase==="burst"){
      p=Math.min(1,age/(reduced?1.05:2.15));
      if(p>=1){scrub.value=100;change("cloud");}
    }else if(phase==="splat-in"){
      splatProgress=Math.min(1,age/(reduced?.86:2.20));
      splats.setTransition(splatProgress,splatOrigin,time);
      relief.splatTransition(splatProgress,splatOrigin);
      if(splatProgress>=1){world.group.visible=sky.group.visible=false;change("splats");}
    }else if(phase==="rebuild"||phase==="splat-return"){
      const t=Math.min(1,age/(reduced?.95:3.3));
      if(phase==="splat-return"){
        splatProgress=1-T.MathUtils.smoothstep(t,.12,.68);
        splats.setOpacity(splatProgress);
        if(splatProgress<=0)splats.hide();
        world.group.visible=sky.group.visible=t>=.58;
        burst.setOpacity(T.MathUtils.smoothstep(t,0,.32));
      }
      view.framePainting(t);
      if(!fromOil&&pStart<1){
        p=pStart+(1-pStart)*T.MathUtils.smoothstep(t,0,.48);
        burst.setProgress(p,time);
      }
      burst.gather(t,time);
      if(fromOil&&pStart<.85)relief.release(pStart*(1-t),oilHit);
      else relief.show(T.MathUtils.smoothstep(t,.58,.99));
      if(t>=1){splats.hide();p=0;relief.show(1);change("assembled");}
    }
    if(phase==="entry"){
      const keys=view.walkKeys;
      const back=keys.has("KeyS")||keys.has("ArrowDown");
      const forward=keys.has("KeyW")||keys.has("ArrowUp")||autoWalk;
      const speed=guide.open||document.hidden?0:back?-1:forward?1:0;
      const walkDelta=Math.min(.20,Math.max(0,elapsed));
      routeProgress=T.MathUtils.clamp(routeProgress+speed*walkDelta/routeDuration,0,1);
      view.enterAlong(routeProgress);relief.enter(routeProgress);burst.enter(routeProgress,time);
      if(routeProgress>=1){burst.reset();change("walk");}
    }else if(phase==="walk"){
      if(!guide.open){
        street.move(view,dt);
        view.stepWalk(dt);
        if(!visit.active)streetName();
      }
    }
    else if(["assembled","splat-in","splats"].includes(phase)&&refocusStart){
      const t=T.MathUtils.clamp((now-refocusStart)/(reduced?170:750),0,1);
      view.framePainting(t);if(t>=1)refocusStart=0;
    }else if(phase!=="rebuild"&&phase!=="splat-return")view.stepOrbit(dt,heldDrag);
    if(phase==="burst"||phase==="cloud")scatterFrame(time);
    if(phase==="assembled")burst.gather(1,time);
    street.update(phase==="walk"||phase==="entry",time);
    if(!guide.open)visit.tick();
    relief.updateView(camera);
    if(splats.group.visible)splats.update(camera,time);
    sky.update?.(time,dt);world.update?.(time,dt);
    renderer.render(scene,camera);
    frame++;
    if(frame===2&&!splats.count){
      const warm=()=>{
        if(phase!=="assembled"||splats.count)return;
        prepareSplats();
        renderer.compile(splats.group,camera,scene);
      };
      if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1400});
      else setTimeout(warm,180);
    }
    requestAnimationFrame(render);
  }
  if(new URLSearchParams(location.search).has("verify")){
    window.workshopStatus=street.inspection;
    window.paintingStatus=()=>{
      const pos=(phase==="orbit"?sky.moonCenter:relief.getMoon()).clone().project(camera);
      return {phase,progress:p,routeProgress,autoWalk,frame,particleCount:burst.count,splatCount:splats.count,grainCount:splats.grainCount,splatScale,splatProgress,splatTouch:splatUV.toArray(),camera:camera.position.toArray(),lens:camera.fov,target:view.target.toArray(),radius:view.radius,zoomAim:view.zoomAim,canvasVisible:relief.surface.visible,orientation:camera.quaternion.toArray(),moon:[(pos.x+1)*canvas.clientWidth/2,(1-pos.y)*canvas.clientHeight/2],draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,validGround:world.canWalk(camera.position.x,camera.position.z),sky:sky.group.visible,world:world.group.visible};
    };
  }
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();byId("loadingText").textContent="Rendering has paused. Refresh to return to the painting.";document.body.dataset.phase="loading";});
  last=performance.now();
  function openLocation(){
    if(visit.active)visit.leave(false);
    reset();
    const streets={
      "#bakehouse":[-.65,14.25,-5.45,2.30,8.35],
      "#lantern-house":[.24,13.92,5.20,3.1,8.44],
      "#cooper":[-1.35,4.45,-6.1,2.14,-.08]
    };
    if(["#village","#village-trail","#cottage","#cypress"].includes(location.hash)||streets[location.hash]){
      relief.enter(1);
      view.standAt(world.spawn.x,world.spawn.z,view.entryAngles.yaw,view.entryAngles.pitch);change("walk");
      if(location.hash==="#village-trail"){visit.start();guidedAction("face",street.points.lamp);}
      if(location.hash==="#cottage")view.standAt(1.23,5.68,-2.39,.125);
      if(location.hash==="#cypress")view.standAt(-5.25,20.06,1.50,.44);
      if(streets[location.hash]){
        const [x,z,tx,ty,tz]=streets[location.hash],eye=world.groundAt(x,z)+1.64;
        view.standAt(x,z,Math.atan2(x-tx,z-tz),Math.atan2(ty-eye,Math.hypot(x-tx,z-tz)));
      }
    } else if(location.hash==="#dispersion"){
      view.openSpace=true;burst.start(sky.moonCenter);p=1;burst.setProgress(1,last*.001);
      change("cloud");
    } else {
      showPainting(["#depth","#flight-side","#edge-crossing"].includes(location.hash));
      if(["#splats","#particles","#flight-side"].includes(location.hash))beginSplats(relief.getMoon(),true);
      sidePreview=location.hash==="#edge-crossing";
      if(location.hash==="#guided"||(["","#painting"].includes(location.hash)&&visit.preferred()))visit.start();
    }
  }
  openLocation();addEventListener("hashchange",openLocation);
  requestAnimationFrame(render);
}
