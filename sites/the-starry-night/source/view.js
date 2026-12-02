class PaintingCamera {
  constructor(ctx, camera, world) {
    Object.assign(this, {ctx, camera, world});
    this.target = ctx.target.clone();
    this.motion = {x:0,y:0};
    this.walkKeys = new Set();
    this.stick = {x:0,y:0};
    this.walkAngles = {yaw:0,pitch:0};
    this.entryAngles = {yaw:-.13,pitch:.08};
    this.travel = null;
    this.zoomAim = 1;
    this.home();
  }
  home() {
    const {T,overview,target} = this.ctx;
    this.portrait = innerWidth/innerHeight < .85;
    // Move the frame across the original composition on narrow screens to keep its moon reachable.
    this.target.copy(target);
    this.openSpace=false;this.onPainting=false;this.framing=null;
    this.setLens(this.worldLens());
    if (this.portrait) {
      const toMoon = this.ctx.moonCenter.clone().sub(overview);
      const moonBearing = Math.atan2(toMoon.x, -toMoon.z);
      const halfWidth = Math.tan(T.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.aspect;
      const bearing = moonBearing - Math.atan(.58 * halfWidth);
      this.target.x = overview.x + (overview.z - target.z) * Math.tan(bearing);
    }
    const spherical = new T.Spherical().setFromVector3(overview.clone().sub(this.target));
    this.theta = spherical.theta;
    this.phi = spherical.phi;
    this.radius = this.zoomAim = spherical.radius;
    this.motion.x = this.motion.y = 0;
    this.clearWalk(); this.travel = null;
    this.applyOrbit();
  }
  applyOrbit() {
    const {T}=this.ctx;
    const position=this.camera.position;
    position.setFromSphericalCoords(this.radius,this.phi,this.theta).add(this.target);
    if(!this.openSpace||this.onPainting)position.y=Math.max(position.y, this.world.groundAt(position.x,position.z)+(this.onPainting?.22:1.5));
    this.camera.up.set(0,1,0);this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }
  drag(dx,dy,seconds,walking) {
    const gain = Math.min(.008, 2.9/Math.min(innerWidth,innerHeight));
    if(walking){
      this.walkAngles.yaw -= dx*gain*.82;
      this.walkAngles.pitch = this.ctx.T.MathUtils.clamp(this.walkAngles.pitch-dy*gain*.82,-1.30,1.30);
      return;
    }
    const yaw=-dx*gain, tilt=-dy*gain;
    this.theta+=yaw;this.tilt(tilt);
    this.motion.x=this.ctx.T.MathUtils.clamp(yaw/seconds,-3,3);
    this.motion.y=this.ctx.T.MathUtils.clamp(tilt/seconds,-1.6,1.6);
    this.applyOrbit();
  }
  tilt(delta){this.phi=this.ctx.T.MathUtils.clamp(this.phi+delta,this.openSpace?.025:.23,this.openSpace?Math.PI-.025:1.67);}
  zoom(factor) {this.zoomAim=this.ctx.T.MathUtils.clamp(this.zoomAim*factor,this.openSpace?.75:2.2,this.openSpace?185:96);}
  stepOrbit(dt,dragging) {
    if(!dragging){
      const decay=Math.exp(-dt*(this.ctx.reduced?26:10.5));
      this.theta+=this.motion.x*(1-decay)/10.5;
      this.tilt(this.motion.y*(1-decay)/10.5);
      this.motion.x*=decay;this.motion.y*=decay;
    }
    this.radius+=(this.zoomAim-this.radius)*(1-Math.exp(-dt*11));
    this.applyOrbit();
  }
  worldLens(){return this.camera.aspect<.85?77:54;}
  setLens(degrees){
    if(Math.abs(this.camera.fov-degrees)<.0001)return;
    this.camera.fov=degrees;this.camera.updateProjectionMatrix();
  }
  beginFraming(side=false){
    const relief=this.ctx.relief,T=this.ctx.T;
    const end=new T.Spherical().setFromVector3(relief.frontPosition.clone().sub(relief.frontTarget));
    if(side){end.theta+=.59;end.phi-=.035;end.radius*=.98;}
    const turn=Math.atan2(Math.sin(this.theta-end.theta),Math.cos(this.theta-end.theta));
    this.framing={target:this.target.clone(),theta:end.theta+turn,phi:this.phi,radius:this.radius,fov:this.camera.fov,end};
    this.openSpace=true;this.motion.x=this.motion.y=0;
  }
  framePainting(t){
    const start=this.framing,relief=this.ctx.relief,s=t*t*(3-2*t);
    this.target.lerpVectors(start.target,relief.frontTarget,s);
    this.theta=start.theta+(start.end.theta-start.theta)*s;this.phi=start.phi+(start.end.phi-start.phi)*s;
    this.radius=this.zoomAim=Math.exp((1-s)*Math.log(start.radius)+s*Math.log(start.end.radius));
    this.setLens(start.fov+(relief.frontFov(this.camera)-start.fov)*s);
    this.applyOrbit();if(t>=1){this.framing=null;this.onPainting=true;}
  }
  beginEntry() {
    const {T}=this.ctx,start=this.camera.position.clone();
    const raised=(x,z,h)=>new T.Vector3(x,this.world.groundAt(x,z)+h,z);
    // These points run down the existing hillside path, around the cypress,
    // and between the two lit cottages. The final segment is at eye height.
    const lane=[raised(-1.0,28.2,2.08),raised(-3.9,21.3,1.88),
      raised(-2.65,17.6,1.70),raised(-.20,12.65,1.64),raised(.05,7.15,1.64)];
    const points=[start];
    const outside=Math.abs(start.x)>9.5 || start.z<3;
    if(outside){
      const hand=start.x<0?-1:1;
      // Keep a wide turn around the roofs when entering from the far side.
      if(start.z<14)points.push(raised(hand*16,Math.max(start.z+5,12),Math.max(9,start.y*.70)));
      points.push(raised(hand*7.2,24.7,Math.max(4.2,start.y*.34)));
    }
    const nearest=outside?1:Math.max(0,lane.findIndex(p=>p.z<start.z-1.15));
    const route=(!outside && start.z<lane[lane.length-1].z+1.15)
      ? [raised(.2,Math.min(4.3,start.z-2.3),1.64)] : lane.slice(nearest);
    for(const next of route)if(points[points.length-1].distanceTo(next)>.35)points.push(next);
    if(points.length<2)points.push(raised(.1,4.0,1.64));
    const curve=new T.CatmullRomCurve3(points,false,"centripetal");
    const length=curve.getLength();
    this.travel={curve,length,from:this.camera.quaternion.clone(),fov:this.camera.fov,lookX:0,lookY:0,
      duration:T.MathUtils.clamp(length/5.2,4.8,13.5),position:new T.Vector3(),ahead:new T.Vector3(),
      look:new T.Matrix4(),rotation:new T.Quaternion(),angles:new T.Euler(0,0,0,"YXZ")};
    this.motion.x=this.motion.y=0;
    return this.travel.duration;
  }
  lookAlong(dx,dy){
    const gain=Math.min(.007,2.2/Math.min(innerWidth,innerHeight)),trip=this.travel;
    trip.lookX-=dx*gain;trip.lookY=this.ctx.T.MathUtils.clamp(trip.lookY-dy*gain,-1.05,1.05);
  }
  enterAlong(t) {
    const {T}=this.ctx,trip=this.travel,u=t*t*(3-2*t),p=trip.position,q=trip.ahead;
    trip.curve.getPointAt(u,p);
    const eye=this.world.groundAt(p.x,p.z)+1.64;
    // Smoothly lift low approaches onto the road while preserving frame zero.
    p.y+=Math.max(0,eye-p.y)*T.MathUtils.smoothstep(t,0,.17);
    this.camera.position.copy(p);
    const lead=Math.min(1,u+5.0/trip.length);
    trip.curve.getPointAt(lead,q);
    const lamp=this.world.landmarks.lantern;
    const turn=T.MathUtils.smoothstep(u,.67,1);
    q.x+=(lamp.x-q.x)*turn;
    q.z+=(lamp.z-q.z)*turn;
    q.y+=(lamp.y-q.y)*turn;
    trip.look.lookAt(p,q,this.camera.up);trip.rotation.setFromRotationMatrix(trip.look);
    this.camera.quaternion.slerpQuaternions(trip.from,trip.rotation,T.MathUtils.smoothstep(t,0,.35));
    trip.angles.setFromQuaternion(this.camera.quaternion,"YXZ");
    trip.angles.y+=trip.lookX;trip.angles.x=T.MathUtils.clamp(trip.angles.x+trip.lookY,-1.30,1.30);
    this.camera.quaternion.setFromEuler(trip.angles);
    this.setLens(T.MathUtils.lerp(trip.fov,this.worldLens(),T.MathUtils.smoothstep(t,.08,.78)));
    this.camera.updateMatrixWorld();
    if(t>=1){
      this.walkAngles.yaw=trip.angles.y;this.walkAngles.pitch=trip.angles.x;
      this.travel=null;this.onPainting=false;this.openSpace=false;
    }
  }
  clearWalk(){this.walkKeys.clear();this.stick.x=this.stick.y=0;}
  standAt(x,z,yaw,pitch){
    if(!this.world.canWalk(x,z))return false;
    this.clearWalk();this.travel=null;
    this.camera.position.set(x,this.world.groundAt(x,z)+1.64,z);
    Object.assign(this.walkAngles,{yaw,pitch});this.stepWalk(0);return true;
  }
  stepWalk(dt,assistedDirection=null) {
    const p=this.camera.position, keys=this.walkKeys;
    this.walkAngles.yaw+=dt*1.45*(Number(keys.has("KeyQ"))-Number(keys.has("KeyE")));
    const yaw=this.walkAngles.yaw;
    const down=(...codes)=>codes.some(k=>keys.has(k))?1:0;
    let right=down("KeyD","ArrowRight")-down("KeyA","ArrowLeft")+this.stick.x;
    let forward=down("KeyW","ArrowUp")-down("KeyS","ArrowDown")-this.stick.y;
    const scale=dt*3.8/Math.max(1,Math.hypot(right,forward));
    const assist=assistedDirection&&!right&&!forward;
    const dx=(assist?assistedDirection.x:right*Math.cos(yaw)-forward*Math.sin(yaw))*scale;
    const dz=(assist?assistedDirection.y:-right*Math.sin(yaw)-forward*Math.cos(yaw))*scale;
    if(this.world.canWalk(p.x+dx,p.z)) p.x+=dx;
    if(this.world.canWalk(p.x,p.z+dz)) p.z+=dz;
    p.y+=(this.world.groundAt(p.x,p.z)+1.64-p.y)*(1-Math.exp(-dt*14));
    this.camera.rotation.order="YXZ";
    this.camera.rotation.set(this.walkAngles.pitch,yaw,0,"YXZ");this.camera.updateMatrixWorld();
  }
}
