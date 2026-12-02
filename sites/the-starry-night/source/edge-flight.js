/* Coordinates refer to the original painted aperture; v grows upward. */
function classifyPaintEdge(u,v,seed=0,target={}){
  const aspect=1280/1013;
  let side=0,distance=u*aspect,along=v;
  if(1-v<distance){side=1;distance=1-v;along=1+u*aspect;}
  if((1-u)*aspect<distance){side=2;distance=(1-u)*aspect;along=1+aspect+(1-v);}
  if(v<distance){side=3;distance=v;along=2+aspect+(1-u)*aspect;}
  const phase=along*Math.PI/(1+aspect);
  const broad=.5+.5*Math.sin(5*phase+1.15*Math.sin(3*phase+.54)-.91);
  const lobe=.5+.5*Math.sin(14*phase+1.27*Math.sin(5*phase-.68)+.4);
  const fringe=.5+.5*Math.sin(39*phase+1.94*Math.sin(11*phase+1.6));
  const erosionWidth=.034+.113*broad+.052*lobe+.013*fringe+
    .033*broad*lobe+.003*Math.sin(seed*473.19);
  const k=Math.max(0,Math.min(1,(distance/erosionWidth-.12)/.92));
  target.side=side;target.distance=distance;target.width=erosionWidth;
  target.strength=1-k*k*(3-2*k);
  target.delay=-.035+.063*(.55*(1-broad)+.31*lobe+.14*fringe);
  return target;
}

/* The two entrance cottages sit around z=8.5. The main cypress is rooted at
   (-8.3,19.9). The lower and upper gates cross the air above the lane between
   those structures, with the third control leading past the crown. The
   registered camera faces downhill along -Z. */
function buildEdgeFlightModel(ctx){
  const {T,world,relief}=ctx,aspect=1280/1013;
  const eye=relief.frontPosition,forward=relief.frontTarget.clone().sub(eye).normalize();
  const east=forward.clone().cross(new T.Vector3(0,1,0)).normalize(),up=east.clone().cross(forward);
  const halfY=Math.tan(T.MathUtils.degToRad(relief.frontFov({aspect}))*.5)/1.18,halfX=halfY*aspect;
  const gateLow=new T.Vector3(-3.46,8.1,11.72),gateHigh=new T.Vector3(-3.75,7.65,16.88);
  const shoulder=new T.Vector3(-3.25,9.45,22.85);
  const guardChannels={lower:gateLow.clone(),upper:gateHigh.clone(),shoulder:shoulder.clone(),
    crossingZ:14.0,minimumX:-5.35,maximumX:-1.9,minimumY:5.55,maximumY:10.35};
  const start=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3(),p3=new T.Vector3(),p4=new T.Vector3();
  const picker=new T.Raycaster(eye,new T.Vector3(0,0,-1));
  const classified={};
  function at(u,v,z,out){
    return out.copy(eye).addScaledVector(forward,z)
      .addScaledVector(east,2*(u-.5)*halfX*z)
      .addScaledVector(up,2*(v-.5)*halfY*z);
  }
  function surface(u,v){
    at(u,v,1,start);picker.ray.direction.copy(start).sub(eye).normalize();
    const hit=relief.pickPainting(picker);
    if(hit)start.copy(hit);else at(u,v,26,start);
  }
  function aboveGround(p,margin){
    p.y=Math.max(p.y,world.groundAt(p.x,p.z)+margin);
  }
  function featherCorner(q,lo,hi){
    const shoulder=.09;
    if(q<lo+shoulder)return lo+shoulder*Math.exp((q-lo-shoulder)/shoulder);
    if(q>hi-shoulder)return hi-shoulder*Math.exp((hi-shoulder-q)/shoulder);
    return q;
  }
  function route(u,v,side,seed,throughLane,out=new Float32Array(12),sx,sy,sz){
    // A seed in [0,1] and an integral sample index are both valid. A sparse
    // cell hash avoids identical departures for adjacent uses of a seed.
    let state=(Math.floor(Math.abs(seed)<=1?seed*2147483647:seed)^
      Math.imul(1783+Math.floor(u*577),0x45d9f3b)^Math.imul(131+Math.floor(v*449),0x27d4eb2d))>>>0;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const range=(a,b)=>a+(b-a)*random();
    const mix=T.MathUtils.lerp;
    if(Number.isFinite(sx)&&Number.isFinite(sy)&&Number.isFinite(sz))start.set(sx,sy,sz);
    else surface(u,v);
    const dx=start.x-eye.x,dy=start.y-eye.y,dz=start.z-eye.z;
    const startDepth=Math.max(2,dx*forward.x+dy*forward.y+dz*forward.z);
    const rng0=random(),rng1=random(),rng2=random();
    const bank=throughLane?0:rng0<.41?0:rng0<.79?1:2;
    let endDepth=bank===0?range(8.5,23):bank===1?range(27,52):range(65,94);
    const edge=classifyPaintEdge(u,v,0,classified);
    const along=(side%2===0?v:u),curl=Math.sin(along*Math.PI*6.4+side*1.7);
    // Close particles retain a portion of their actual inside offset. The
    // resulting population straddles the old border; the long tail escapes
    // into open air. The same field wraps across all four corner joins.
    const envelope=.144+.52*edge.width+.039*curl*curl;
    const weight=T.MathUtils.smoothstep(rng1,.035,.54);
    const width=throughLane?(.012+.20*Math.pow(rng1,1.5))*(.79+.32*rng2):
      (.00045+envelope*Math.pow(rng1,1.91))*(.70+.56*rng2)-Math.max(0,edge.distance)*(1-weight)*.76;
    const fan=range(-.19,.19)+.064*curl;
    let uu=u,vv=v;
    if(side===0||side===2){
      uu=side===0?-width/aspect:1+width/aspect;
      vv=featherCorner(v+fan,-.13,1.17);
      if(throughLane&&side===0)endDepth=range(8.4,12.7);
      if(throughLane&&side===2)endDepth=range(12.5,23.0);
    }else if(side===1){
      uu=throughLane?range(.37,.83):featherCorner(u+fan,-.17,1.17);
      vv=1+width;
      if(throughLane)endDepth=range(13.0,25.0);
    }else{
      // The hill rises toward the camera. A lower-rim stream fits in the
      // saddle over z=14..17, where it can clear both soil and the aperture.
      uu=throughLane?range(.31,.84):featherCorner(u+fan,-.085,1.095);
      vv=-width*(throughLane?.84:.76+.16*rng2);
      endDepth=range(20.85,22.6);
    }
    at(uu,vv,endDepth,p4);
    const clearance=world.groundAt(p4.x,p4.z)+(side===3?.54:1.15);
    if(p4.y<clearance){
      // Lift along the projector's vertical axis; this preserves the signed
      // horizontal crossing of the left and right image edges.
      vv+=(clearance-p4.y)/(2*halfY*endDepth*up.y);
      at(uu,vv,endDepth,p4);
    }
    if(throughLane){
      const stream=range(-.62,.62),laneHeight=range(-.83,.88),stagger=range(-.49,.50);
      p1.copy(gateLow);p1.x+=stream;p1.y+=laneHeight;p1.z+=stagger;
      p2.copy(gateHigh);p2.x+=stream*.77+.13*curl;p2.y+=laneHeight*.85;p2.z-=stagger*.43;
      p3.copy(shoulder);
      if(side===0)p3.set(-4.4,9.4,24.3);
      if(side===2)p3.set(-.52,9.55,21.2);
      if(side===1)p3.set(-2.55,12.7,21.7);
      if(side===3)p3.set(-1.72,6.65,19.28);
      p3.x+=stream*.65;p3.y+=laneHeight*.7;p3.z+=stagger;
    }else{
      const lateral=range(-.085,.085)+.03*curl,roll=range(-.065,.085);
      const di=Math.max(2.6,startDepth-mix(.45,3.4,rng2));
      const dm=mix(startDepth,endDepth,range(.29,.54)),dk=mix(startDepth,endDepth,range(.67,.84));
      at(mix(u,uu,.16)+(side%2?lateral*.26:0),mix(v,vv,.16)+(side%2?0:lateral*.26),di,p1);
      at(mix(u,uu,.44)+(side%2?lateral:roll*.5),mix(v,vv,.44)+(side%2?roll*.6:lateral),dm,p2);
      at(mix(u,uu,.78)+(side%2?lateral*.6:roll*.3),mix(v,vv,.78)+(side%2?roll*.28:lateral*.66),dk,p3);
      aboveGround(p1,.25);aboveGround(p2,.80);aboveGround(p3,.95);
    }
    p1.toArray(out,0);p2.toArray(out,3);p3.toArray(out,6);p4.toArray(out,9);
    return out;
  }
  return {classify:classifyPaintEdge,route,guardChannels};
}
