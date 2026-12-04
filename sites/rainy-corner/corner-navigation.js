import {T} from './kit.js';

export function createNavigation({camera,controls,canvas,shops,pickables,reduced,onMode,onDirect}){
  const keys=new Set(),pad=new Set(),raycaster=new T.Raycaster(),pointer=new T.Vector2();
  let active=null,transition=null,saved=null,yaw=0,pitch=0,drag=null,hoverAt=0;
  const world=(shop,v)=>new T.Vector3(...v).applyAxisAngle(new T.Vector3(0,1,0),shop.rotation).add(shop.root.position);
  const local=(shop,v)=>v.clone().sub(shop.root.position).applyAxisAngle(new T.Vector3(0,1,0),-shop.rotation);
  function flush(){keys.clear();pad.clear();drag=null;}
  function orient(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);camera.updateMatrixWorld();}
  function setAngles(position,target){const d=target.clone().sub(position).normalize();yaw=Math.atan2(-d.x,-d.z);pitch=Math.asin(d.y);}
  function enter(id){
    const shop=shops.find(s=>s.id===id);if(!shop||active?.id===id)return;
    onDirect();flush();
    if(!saved){controls.enableDamping=false;controls.update();controls.enableDamping=true;saved={position:camera.position.clone(),target:controls.target.clone(),fov:camera.fov};}
    controls.enabled=false;active=shop;
    const position=world(shop,shop.spawn),target=world(shop,shop.look);setAngles(position,target);
    const endQuaternion=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
    const outside=world(shop,shop.id==='mart'?[3,1.65,3]:[1.56,1.65,4.2]);
    transition={elapsed:0,duration:reduced.matches?0:.95,from:camera.position.clone(),via:outside,to:position,fromQ:camera.quaternion.clone(),toQ:endQuaternion,fromFov:camera.fov,toFov:camera.aspect<.8?92:68,leaving:false};
    onMode(shop,true);canvas.focus({preventScroll:true});
  }
  function exit(){
    if(!saved)return;onDirect();flush();const restore=saved;
    const temp=camera.clone();temp.position.copy(restore.position);temp.lookAt(restore.target);
    transition={elapsed:0,duration:reduced.matches?0:.65,from:camera.position.clone(),via:null,to:restore.position,fromQ:camera.quaternion.clone(),toQ:temp.quaternion.clone(),fromFov:camera.fov,toFov:restore.fov,leaving:true};
    controls.target.copy(restore.target);active=null;onMode(null,true);canvas.focus({preventScroll:true});
  }
  function collides(x,z){
    if(!active)return false;const r=.19;
    if(x< -2.69+r||x>2.69-r||z< -2.69+r||z>2.69-r)return true;
    if(active.id==='mart'&&x+z>3.45-r)return true;
    return active.colliders.some(b=>x>b.x-b.w/2-r&&x<b.x+b.w/2+r&&z>b.z-b.d/2-r&&z<b.z+b.d/2+r);
  }
  function walk(dt){
    let forward=Number(keys.has('w')||keys.has('arrowup')||pad.has('forward'))-Number(keys.has('s')||keys.has('arrowdown')||pad.has('back'));
    let sideways=Number(keys.has('d')||keys.has('arrowright')||pad.has('right'))-Number(keys.has('a')||keys.has('arrowleft')||pad.has('left'));
    if(!forward&&!sideways)return;const length=Math.hypot(forward,sideways);forward/=length;sideways/=length;
    const delta=new T.Vector3(-Math.sin(yaw)*forward+Math.cos(yaw)*sideways,0,-Math.cos(yaw)*forward-Math.sin(yaw)*sideways).multiplyScalar(dt*1.8).applyAxisAngle(new T.Vector3(0,1,0),-active.rotation);
    const p=local(active,camera.position);if(!collides(p.x+delta.x,p.z))p.x+=delta.x;if(!collides(p.x,p.z+delta.z))p.z+=delta.z;
    camera.position.copy(world(active,[p.x,1.65,p.z]));
  }
  function hitAt(x,y){
    const rect=canvas.getBoundingClientRect();pointer.set((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
    const hit=raycaster.intersectObjects(pickables,true)[0];if(!hit)return null;let o=hit.object;while(o&&!o.userData.shopId)o=o.parent;return o?.userData.shopId||null;
  }
  canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;onDirect();if(drag){drag=null;return;}drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,distance:0};if(active)canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(drag&&drag.id===e.pointerId){
      drag.distance=Math.max(drag.distance,Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY));
      if(active&&!transition){yaw-=(e.clientX-drag.x)*.004;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.y)*.003,-1.1,1.1);orient();}
      drag.x=e.clientX;drag.y=e.clientY;
    }else if(!active&&!transition&&performance.now()-hoverAt>100){hoverAt=performance.now();canvas.style.cursor=hitAt(e.clientX,e.clientY)?'pointer':'grab';}
  });
  canvas.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const click=drag.distance<6;drag=null;if(!active&&!transition&&click){const id=hitAt(e.clientX,e.clientY);if(id)enter(id);}});
  canvas.addEventListener('pointercancel',()=>drag=null);canvas.addEventListener('lostpointercapture',()=>drag=null);
  const movingKeys=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&saved){e.preventDefault();e.stopPropagation();exit();return;}
    const key=e.key.toLowerCase();if(!active||transition||!movingKeys.includes(key)||e.target.closest('button,input,textarea,select,a,video,[data-capture-panel]'))return;
    e.preventDefault();keys.add(key);
  });
  document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',flush);document.addEventListener('visibilitychange',flush);
  canvas.addEventListener('keydown',e=>{
    if(active||transition)return;
    const key=e.key;const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];if(!arrows.includes(key)&&!['+','=','-','Home'].includes(key))return;e.preventDefault();onDirect();
    if(key==='Home'){controls.reset();return;}
    const spherical=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if(key==='ArrowLeft')spherical.theta+=.12;if(key==='ArrowRight')spherical.theta-=.12;if(key==='ArrowUp')spherical.phi-=.08;if(key==='ArrowDown')spherical.phi+=.08;
    if(key==='+'||key==='=')spherical.radius*=.9;if(key==='-')spherical.radius/=.9;
    spherical.phi=T.MathUtils.clamp(spherical.phi,controls.minPolarAngle,controls.maxPolarAngle);spherical.radius=T.MathUtils.clamp(spherical.radius,controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(spherical));controls.update();
  });
  return {
    enter,exit,world,local,collides,
    get active(){return active;},get transitioning(){return Boolean(transition);},get saved(){return saved;},
    move(key,pressed){if(pressed)pad.add(key);else pad.delete(key);},
    resize(ratio,newFov){if(saved){saved.position.sub(saved.target).multiplyScalar(ratio).add(saved.target);saved.fov=newFov;if(transition?.leaving){transition.to.copy(saved.position);transition.toFov=newFov;}else if(transition){transition.toFov=camera.aspect<.8?92:68;}else if(active){camera.fov=camera.aspect<.8?92:68;camera.updateProjectionMatrix();}}},
    update(dt){
      if(transition){
        const t=transition;t.elapsed+=dt;const p=t.duration&&!reduced.matches?Math.min(1,t.elapsed/t.duration):1;const ease=p*p*(3-2*p);
        if(t.via&&p<.72){const k=p/.72;camera.position.lerpVectors(t.from,t.via,k*k*(3-2*k));}
        else if(t.via){const k=(p-.72)/.28;camera.position.lerpVectors(t.via,t.to,k*k*(3-2*k));}else camera.position.lerpVectors(t.from,t.to,ease);
        camera.quaternion.slerpQuaternions(t.fromQ,t.toQ,ease);camera.fov=T.MathUtils.lerp(t.fromFov,t.toFov,ease);camera.updateProjectionMatrix();
        if(p===1){transition=null;if(t.leaving){saved=null;controls.enabled=true;controls.update();}else orient();onMode(active,false);canvas.style.cursor=active?'grab':'default';}return;
      }
      if(active)walk(dt);
    }
  };
}
