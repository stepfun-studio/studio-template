function buildPigmentHints(T,scene,relief,reduced){
  const vertices=[],motion=[],colors=[],beats=[];
  const axis=relief.frontTarget.clone().sub(relief.frontPosition).normalize();
  const right=axis.clone().cross(new T.Vector3(0,1,0)).normalize(),up=right.clone().cross(axis);
  const displacement=new T.Vector3();
  for(const [index,place] of ["moon","roof","tree"].entries()){
    const count=place==="tree"?14:40;
    for(let i=0;i<count;i++){
      const f=(i+.5)/count,a=i*2.39996,w=Math.sin(a),j=Math.cos(a);
      let u,v,dx,dy;
      if(place==="moon"){
        const angle=-1.1+3.85*f;
        dx=Math.cos(angle);dy=Math.sin(angle);
        u=.905+.032*dx+.003*w;v=.176-.044*dy+.003*j;
      }else if(place==="roof"){
        u=.53+.095*f;v=.848-.018*(1-Math.abs(2*((f*2)%1)-1))+.004*j;
        dx=(f-.5)*1.3+w*.4;dy=.65+.4*j;
      }else{
        u=.244+.012*w;v=.49+.09*f;dx=-.6+.34*j;dy=.6+.2*w;
      }
      const p=relief.pigmentAt(u,v),depth=p.distanceTo(relief.frontPosition);
      p.addScaledVector(axis,-depth*.005);vertices.push(p.x,p.y,p.z);
      displacement.copy(right).multiplyScalar(dx*.020).addScaledVector(up,dy*.025).addScaledVector(axis,-.019-.009*f).multiplyScalar(depth);
      motion.push(displacement.x,displacement.y,displacement.z);
      const color=new T.Color(place==="moon"?(i%4?0xffde8a:0xfff9cb):place==="roof"?(i%4?0xb6d9fc:0xffda91):0xa3bac1);
      colors.push(color.r,color.g,color.b);
      beats.push(index*.32+f*.30+.11*w,1.7+2.4*((i*13)%23)/23);
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,arr,size] of [["position",vertices,3],["drift",motion,3],["color",colors,3],["beat",beats,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
  const uniforms={clock:{value:0},scale:{value:1}};
  const material=new T.ShaderMaterial({uniforms,vertexColors:true,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,vertexShader:`
      uniform float clock,scale;attribute vec3 drift;attribute vec2 beat;varying vec3 hue;varying float intensity;
      void main(){
        float cycle=fract(clock*.34+beat.x),t=smoothstep(.04,.94,cycle);
        intensity=smoothstep(.0,.23,cycle)*(1.-smoothstep(.52,1.,cycle));hue=color;
        vec4 mv=modelViewMatrix*vec4(position+drift*t,1.);
        gl_Position=projectionMatrix*mv;gl_PointSize=beat.y*scale*(1.+.25*intensity);
      }`,fragmentShader:`
      varying vec3 hue;varying float intensity;
      void main(){float r=length(gl_PointCoord-.5)*2.;float core=1.-smoothstep(.04,.86,r);
        gl_FragColor=vec4(hue,intensity*(core+.19*(1.-smoothstep(.3,1.,r))));}`});
  const points=new T.Points(g,material);points.frustumCulled=false;points.visible=false;points.renderOrder=12;scene.add(points);
  return (visible,time)=>{points.visible=visible;uniforms.clock.value=reduced?1.6:time;uniforms.scale.value=Math.min(devicePixelRatio,1.7);};
}

function createGuidedVisit({T,byId,mobile,reduced,scene,view,camera,relief,street,phase,isWalking,act,refresh}){
  const tap=mobile?"Tap":"Click",key="starry-night-guided-visit-v1";
  const steps={
    release:[1,"Release the moonlight",tap+" where the light lifts from the paint."],
    orbit:[2,"Orbit the lights","Drag sideways to look between the cypress and the rooftops."],
    zoom:[3,"Find your distance",mobile?"Pinch to move among the grains.":"Scroll to move among the grains."],
    stir:[4,"Stir the field",tap+" a floating light to send another wave through the painting."],
    restore:[5,"Gather the painting","Touch the gathering star to call the grains home."],
    gathering:[5,"The painting returns","Follow the crescent as the village takes shape."],
    enter:[6,"Into the village","Choose the path beside the church."],
    path:[6,"The hillside path","Drag to look around on the way down."],
    lamp:[7,"The lantern house","Raise the wick to light the way to the bakehouse."],
    bread:[8,"The bakehouse","Follow the gold lights. Dust the loaf on the baker’s board."],
    hoop:[9,"The cooper’s yard","Follow the lights to the barrel. Strike the hoop three times to seat it."],
    done:[9,"The hoop is set","All three workshops are yours to revisit."]
  };
  const stops={lamp:["Lantern house","Raise the wick"],bread:["Bakehouse","Dust the loaf"],hoop:["Cooper’s yard","Strike the hoop"]};
  const itinerary=["release","orbit","zoom","stir","restore","enter","lamp","bread","hoop"].map(name=>{
    const el=document.createElement("li");el.textContent=steps[name][1];byId("itinerary").append(el);return el;
  });
  const paintHints=buildPigmentHints(T,scene,relief,reduced);
  const anchors={moon:relief.getMoon(),tree:relief.pigmentAt(.245,.54),roof:relief.pigmentAt(.58,.84),gather:relief.pigmentAt(.50,.43),...street.points};
  const ray=new T.Raycaster(),mouse=new T.Vector2();
  const marks={},layer=byId("sceneMarks"),canvas=byId("painting"),feedback=byId("worldNote");
  for(const id of Object.keys(anchors)){
    const btn=document.createElement("button");btn.type="button";btn.className="sceneMark";btn.hidden=true;
    btn.dataset.anchor=id;btn.innerHTML='<i aria-hidden="true"></i><span></span>';layer.append(btn);
    marks[id]={btn,label:btn.lastElementChild};
    let origin=null;
    btn.onpointerdown=e=>{origin=[e.clientX,e.clientY];};
    btn.onclick=e=>{
      if(!origin||e.detail===0||Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<8)activate(id);
      origin=null;
    };
  }
  const p=new T.Vector3(),eyeVector=new T.Vector3();
  let active=false,stage="",resumeAt="",yaw=0,radius=0,noteId="",noteEnd=0;
  function preferred(){try{return localStorage.getItem(key)!=="free";}catch{return true;}}
  function remember(){try{localStorage.setItem(key,"free");}catch{}}
  function set(next){
    if(stage===next)return;
    stage=next;yaw=view.theta;radius=view.radius;
    if(stops[next])street.plan(next);else street.clear();
  }
  function sync(old,current){
    if(!active)return;
    if(current==="assembled")set(old==="splat-return"||old==="rebuild"?"enter":"release");
    else if(current==="splat-in"||(current==="splats"&&!["orbit","zoom","stir","restore"].includes(stage)))set("orbit");
    else if(current==="splat-return"||current==="rebuild")set("gathering");
    else if(current==="entry")set("path");
    else if(current==="walk")set("lamp");
  }
  function start(){active=true;stage="";resumeAt="";noteId="";sync("",phase());refresh();}
  function leave(save=true){
    resumeAt=save&&stops[stage]?stage:"";street.clear();active=false;stage="";noteId="";
    delete document.body.dataset.step;if(save)remember();refresh();
  }
  function draw(){
    document.body.dataset.visit=active?"guided":"free";
    byId("visitMeta").hidden=!active;
    byId("rejoin").textContent=resumeAt?"Rejoin route":"Join village route";
    byId("rejoin").hidden=active||phase()!=="walk";
    Object.values(marks).forEach(({btn})=>btn.hidden=true);
    const current=active&&steps[stage]?steps[stage][0]:0;
    itinerary.forEach((el,i)=>{
      el.classList.toggle("passed",current&&(i+1<current||stage==="done"));
      if(i+1===current&&stage!=="done")el.setAttribute("aria-current","step");else el.removeAttribute("aria-current");
    });
    if(!current)return;
    document.body.dataset.step=stage;
    byId("visitCount").textContent=stage==="done"?"Visit complete":current+" / 9";
    byId("phaseName").textContent=steps[stage][1];byId("hint").textContent=steps[stage][2];
    byId("advance").disabled=stage==="gathering"||(stage==="stir"&&phase()!=="splats");
    byId("advance").lastElementChild.textContent=stage==="path"?(isWalking()?"Pause walk":"Continue walking"):stage==="done"?"Explore freely":steps[stage][1];
    byId("live").textContent=steps[stage][1]+". "+steps[stage][2];
  }
  function next(id){set(id);refresh();}
  function near(id){return Math.hypot(camera.position.x-anchors[id].x,camera.position.z-anchors[id].z)<2.9;}
  const whispers={lamp:"Slide up to raise the wick, or down to dim it.",bread:"Brush across the crust to leave a trail of flour.",hoop:"Lift the mallet, then release to strike the hoop."};
  function announce(id,message){
    noteId=id;noteEnd=performance.now()+1700;byId("live").textContent=message;feedback.dataset.reply=message;
  }
  function activate(id){
    if(phase()==="walk"&&stops[id]){
      if(!near(id)){if(street.walking)street.stop();else street.follow(id);return;}
      if(eyeVector.copy(anchors[id]).project(camera).z>1||Math.abs(eyeVector.x)>1||Math.abs(eyeVector.y)>1){
        act("face",anchors[id]);return;
      }
      const before=street.hits,complete=street.use(id,performance.now()*.001);
      if(id==="hoop"&&!complete&&before===street.hits)return;
      if(active&&id===stage&&complete){next(id==="lamp"?"bread":id==="bread"?"hoop":"done");if(stage==="done")remember();}
      announce(id,id==="lamp"?(complete?"The flame steadies.":"The wick is low. Lift it to light the lane."):id==="bread"?"Flour settles on the crust.":complete?"The hoop rings true.":street.hits+" of 3 strikes");
      return;
    }
    if(id==="gather"){if(active)primary();else act("restore");return;}
    if(active&&stage==="enter"&&id==="roof"){act("enter");return;}
    if(phase()==="assembled")act("release",anchors[id]);
    else if(phase()==="splats")act("stir",anchors[id]);
  }
  function primary(){
    if(stage==="done"){leave();return;}
    if(stops[stage]){activate(stage);return;}
    if(!byId("advance").disabled)act(stage);
  }
  function tick(){
    const ph=phase(),rect=canvas.getBoundingClientRect();
    paintHints(ph==="assembled"&&stage!=="enter",performance.now()*.001);
    if(active&&stage==="orbit"&&Math.abs(view.theta-yaw)>.18)next("zoom");
    else if(active&&stage==="zoom"&&Math.abs(Math.log(view.radius/radius))>.13)next("stir");
    const shown=new Set();let closest=null,bestDistance=Infinity;
    function mark(id,text,edge=false){
      const {btn,label}=marks[id];p.copy(anchors[id]).project(camera);
      let x=(1+p.x)*rect.width/2,y=(1-p.y)*rect.height/2;
      const off=p.z< -1||p.z>1||x<28||x>rect.width-28||y<70||y>rect.height-54;
      if(off&&!edge)return;
      if(stops[id]&&!off&&near(id)){
        const distance=camera.position.distanceToSquared(anchors[id]);
        if(distance<bestDistance){closest=id;bestDistance=distance;}
      }
      if(off&&stops[id]&&near(id))text="Look toward "+stops[id][0];
      if(off){eyeVector.copy(anchors[id]).applyMatrix4(camera.matrixWorldInverse);
        x=eyeVector.x<0?76:rect.width-76;y=rect.height*.52;}
      const labelLeft=x>rect.width*.67,clamped=Math.max(23,Math.min(rect.width-23,x));
      btn.classList.toggle("leftLabel",labelLeft);btn.classList.toggle("edgeMark",off);
      btn.dataset.symbol=off?(eyeVector.x<0?"left":"right"):id==="gather"?(stage==="orbit"?"orbit":stage==="zoom"?"zoom":"gather"):stage==="enter"&&id==="roof"?"enter":"";
      if(label.textContent!==text){label.textContent=text;btn.setAttribute("aria-label",text);}
      btn.style.transform="translate("+Math.round(clamped+rect.left)+"px,"+Math.round(y+rect.top)+"px) translate(-50%,-50%)";
      btn.hidden=false;shown.add(id);
    }
    if(ph==="walk"){
      for(const [id,[place,verb]] of Object.entries(stops)){
        if(active&&stage!==id)continue;
        if(!active&&!near(id))continue;
        const here=near(id);
        mark(id,here?verb+(id==="hoop"&&street.hits>0&&street.hits<3?" · "+street.hits+"/3":""):
          (street.walking?"Pause walk · ":"Walk to ")+place,active);
      }
    }else if((ph==="assembled"&&stage!=="enter")||(ph==="splats"&&(!active||stage==="stir"))){
      const verb=ph==="assembled"?"Scatter ":"Stir ";
      mark("moon",verb+"moonlight");mark("tree",verb+"cypress");mark("roof",verb+"rooftops");
      if(!shown.size)mark("moon","Scatter moonlight",true);
      if(!active&&ph==="splats")mark("gather","Gather the stars",true);
    }else if(active&&stage==="enter")mark("roof","Enter the village",true);
    else if(active&&["orbit","zoom","restore"].includes(stage))mark("gather",stage==="orbit"?"Orbit the field":stage==="zoom"?"Look closer":"Gather the stars",true);
    for(const id in marks)if(!shown.has(id))marks[id].btn.hidden=true;
    let line=ph==="walk"&&closest?whispers[closest]:"";
    if(noteId&&ph==="walk"&&near(noteId)&&performance.now()<noteEnd){
      p.copy(anchors[noteId]).project(camera);
      if(p.z>0&&p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1)line=feedback.dataset.reply;
    }
    if(closest&&street.held===closest)line=closest==="lamp"?"Release to leave the flame at this height.":closest==="hoop"?"Release to bring the mallet down.":"";
    feedback.hidden=!line;if(feedback.textContent!==line)feedback.textContent=line;
  }
  function aim(x,y){
    const r=canvas.getBoundingClientRect();
    mouse.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);ray.setFromCamera(mouse,camera);
    return r;
  }
  function objectAt(x,y,closeOnly){
    const r=aim(x,y);
    for(const id in stops){
      if((active&&stage!==id)||((closeOnly||!active)&&!near(id)))continue;
      p.copy(anchors[id]).project(camera);
      if(street.pick(ray,id)||(p.z>0&&p.z<1&&Math.hypot((1+p.x)*r.width/2+r.left-x,(1-p.y)*r.height/2+r.top-y)<(mobile?23:14)))return id;
    }
    return null;
  }
  function grasp(x,y){
    if(phase()!=="walk")return null;
    const id=objectAt(x,y,true);
    if(id){view.clearWalk();street.gripStart(id,x,y,performance.now()*.001,ray);}
    return id;
  }
  function trace(x,y){aim(x,y);street.gripMove(x,y,performance.now()*.001,ray);}
  function drop(id,cancel){
    if(cancel||street.held!==id||!near(id)||phase()!=="walk"){street.cancelGrip();return;}
    activate(id);street.cancelGrip();
  }
  function hitObject(x,y){
    if(phase()!=="walk")return false;
    const id=objectAt(x,y,false);
    if(id){activate(id);return true;}
    if(active&&stops[stage]&&street.onTrail(ray)){if(street.walking)street.stop();else street.follow(stage);return true;}
    street.stop();return false;
  }
  byId("leaveVisit").onclick=()=>{leave();canvas.focus({preventScroll:true});};
  byId("rejoin").onclick=()=>{active=true;set(resumeAt||"lamp");resumeAt="";refresh();};
  return {get active(){return active;},preferred,start,leave,sync,draw,tick,primary,hitObject,grasp,trace,drop,
    stirred(){if(active&&stage==="stir")next("restore");}};
}
