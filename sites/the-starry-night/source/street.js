function buildStreetEncounters(ctx){
  const {T,world,camera}=ctx,m=world.landmarks;
  const group=new T.Group();group.visible=false;ctx.scene.add(group);
  const points={lamp:m.lantern.clone(),bread:m.bakehouse.clone(),hoop:m.cooperage.clone()};
  const fronts={bread:m.bakeryFront,hoop:m.cooperFront};
  const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.86});
  // Paint the grain in local UVs so it stays on the tool as the player turns.
  function finish(kind){
    const c=document.createElement("canvas");c.width=384;c.height=192;
    const g=c.getContext("2d"),img=g.createImageData(c.width,c.height);
    let seed=84932;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
      const u=(x+.5)/c.width,v=(y+.5)/c.height,alpha=u*Math.PI*2,tilt=v*Math.PI;
      const X=-Math.cos(alpha)*Math.sin(tilt),Z=Math.sin(alpha)*Math.sin(tilt),Y=Math.cos(tilt);
      const grain=random(),i=(y*c.width+x)*4;
      let r,b,h;
      if(kind==="crust"){
        const mottling=Math.sin(15*X+2*Math.sin(11*Z))*Math.cos(12*Z+6*Y);
        const toast=15*mottling+9*Math.sin(29*Z+8*Math.sin(25*X))+(grain-.5)*26;
        const rim=26*Math.max(-.2,Y),pit=grain>.966?29:0;
        r=155+rim+toast-pit;h=85+rim*.85+toast-pit;b=37+rim*.47+toast*.67-pit*.65;
        if(Y>0){
          for(const n of [-1,0,1]){
            const t=Z+n*.072,side=X-n*.43-t*.32-.012*Math.sin(59*t+n);
            const cut=1-(t/.70)**2-(side/.085)**2;
            if(cut<=0)continue;
            const crumb=Math.min(1,cut*5),lip=side<0?-.65:.5;
            r+=(42+lip*34)*crumb;h+=(39+lip*31)*crumb;b+=(22+lip*23)*crumb;
          }
        }
      }else{
        const wave=v*36+.57*Math.sin(u*8+v*13)+.22*Math.sin(22*u+v*16);
        const line=Math.pow((1+Math.cos(wave*Math.PI*2))/2,6);
        const streak=13*Math.sin(wave*.85)-23*line+(grain-.5)*15;
        r=136+streak;h=95+streak*.88;b=60+streak*.68;
      }
      img.data[i]=r;img.data[i+1]=h;img.data[i+2]=b;img.data[i+3]=255;
    }
    g.putImageData(img,0,0);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4;
    return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:kind==="crust"?.007:.003,roughness:.93});
  }
  function mesh(parent,geo,material,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,material);obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const bakery=new T.Group();group.add(bakery);bakery.position.copy(points.bread);
  bakery.rotation.y=Math.atan2(m.bakeryFront.x,m.bakeryFront.z);
  const wood=finish("wood");
  mesh(bakery,new T.BoxGeometry(1.12,.056,.57),wood);
  const crust=new T.SphereGeometry(1,64,40),vertices=crust.attributes.position;
  for(let j=0;j<vertices.count;j++){
    const x=vertices.getX(j),y=vertices.getY(j),z=vertices.getZ(j);
    const ripple=1+.022*Math.sin(7*x+3*z)*Math.cos(7*z-y)+.012*Math.sin(13*x+4*z);
    let cut=0;
    if(y>0)for(const n of [-1,0,1]){
      const t=z+n*.072,side=x-n*.43-t*.32-.012*Math.sin(59*t+n);
      cut=Math.max(cut,.072*Math.max(0,1-(t/.70)**2-(side/.085)**2));
    }
    vertices.setXYZ(j,x*ripple,Math.max(-.64,y*ripple-cut),z*ripple);
  }
  crust.computeVertexNormals();
  const loaf=mesh(bakery,crust,finish("crust"),0,.126,0);
  loaf.scale.set(.41,.164,.225);
  // Stamp flour into the crust's own UVs so each pass stays put from every angle.
  const crustMap=loaf.material.map,crustCanvas=crustMap.image,paint=crustCanvas.getContext("2d");
  const cleanCrust=paint.getImageData(0,0,crustCanvas.width,crustCanvas.height);
  const brush=document.createElement("canvas");brush.width=brush.height=64;
  const powder=brush.getContext("2d");
  for(let i=0;i<640;i++){
    const a=i*2.39996,r=30*Math.sqrt((i+.5)/640),x=32+r*Math.cos(a),y=32+r*Math.sin(a);
    powder.fillStyle="rgba(250,235,203,"+(.08+.55*(1-r/31))+")";
    powder.fillRect(x,y,1+i%3,1+(i%7===0?1:0));
  }
  let lastUV=null,floured=false;
  function dustAt(uv){
    const w=crustCanvas.width,h=crustCanvas.height;
    const du=lastUV?T.MathUtils.euclideanModulo(uv.x-lastUV.x+.5,1)-.5:0;
    const dv=lastUV?uv.y-lastUV.y:0;
    const count=Math.min(18,Math.max(1,Math.ceil(Math.hypot(du*w,dv*h)/4)));
    for(let i=1;i<=count;i++){
      const v=uv.y-dv*(1-i/count),x=T.MathUtils.euclideanModulo(uv.x-du*(1-i/count),1)*w,y=(1-v)*h;
      const width=23/Math.max(.27,Math.sin(Math.PI*v));
      for(const k of [-1,0,1])paint.drawImage(brush,x+k*w-width/2,y-11,width,22);
    }
    lastUV=uv.clone();crustMap.needsUpdate=true;floured=true;
  }
  points.bread.y+=.23;
  const barrel=new T.Group();group.add(barrel);barrel.position.copy(points.hoop);
  barrel.rotation.y=Math.atan2(m.cooperFront.x,m.cooperFront.z);
  const hoop=mesh(barrel,new T.TorusGeometry(.32,.022,7,56),mat(0x9d9b87,.65),0,.38,0);
  hoop.rotation.x=Math.PI/2;
  const tool=new T.Group();tool.position.set(.12,.67,.25);barrel.add(tool);
  mesh(tool,new T.CylinderGeometry(.018,.025,.36,9),wood,0,-.12,0);
  const head=mesh(tool,new T.CylinderGeometry(.073,.077,.21,16),wood,0,-.31,0);head.rotation.z=Math.PI/2;
  const ferrule=mat(0x5c5954,.59);
  for(const y of [-.075,.075])mesh(head,new T.CylinderGeometry(.076,.076,.016,24),ferrule,0,y,0);
  const gleam=mesh(barrel,new T.TorusGeometry(.321,.021,7,18,.76),new T.MeshBasicMaterial({color:0xc8ae86,transparent:true,opacity:0,depthWrite:false}));
  gleam.rotation.set(Math.PI/2,0,.78);
  points.hoop.y+=.32;
  const glow=new T.PointLight(0xffb853,0,7,2);glow.position.copy(points.lamp);group.add(glow);
  const spriteCanvas=document.createElement("canvas");spriteCanvas.width=spriteCanvas.height=64;
  const g=spriteCanvas.getContext("2d"),gradient=g.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,"#fff");gradient.addColorStop(.23,"#fff");gradient.addColorStop(.54,"#ffffff60");gradient.addColorStop(1,"#ffffff00");
  g.fillStyle=gradient;g.fillRect(0,0,64,64);
  const dot=new T.CanvasTexture(spriteCanvas);
  function cloud(n,color,size,add=true){
    const buffer=new T.BufferGeometry(),pos=new Float32Array(n*3);
    buffer.setAttribute("position",new T.BufferAttribute(pos,3));
    const material=new T.PointsMaterial({size,color,map:dot,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending});
    const object=new T.Points(buffer,material);object.frustumCulled=false;group.add(object);object.visible=false;return object;
  }
  const motes=cloud(75,0xffda81,.044),flour=cloud(165,0xfff0ce,.024,false),trail=cloud(50,0xeac477,.058);
  const steam=cloud(90,0xffefd9,.035,false),embers=cloud(13,0xffc873,.027);
  const panes=mesh(group,new T.CylinderGeometry(.136,.091,.203,6,1,true),
    new T.MeshBasicMaterial({color:0xffcc70,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  panes.position.copy(points.lamp);
  // Project the flame into the lit glass. The opaque painted panes still carry
  // the iron cage, while the apparent flame stays centred as the viewer turns.
  const flame=new T.Mesh(panes.geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{height:{value:.25},clock:{value:0}},
    vertexShader:`varying vec2 pane;void main(){
      vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.),v=modelViewMatrix*vec4(position,1.);
      pane=vec2((v.x-centre.x)/.13,position.y/.1015);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform float height,clock;varying vec2 pane;void main(){
      float y=(pane.y+.82)/(.55+.99*height),u=clamp(y,0.,1.);
      float x=pane.x-.04*sin(clock*4.7+u*3.)*u*u;
      float width=.025+.20*pow(max(0.,sin(3.14159*u)),.7)*(1.-.55*u);
      float body=(1.-smoothstep(width*.32,width*1.22,abs(x)))*smoothstep(-.03,.08,y)*(1.-smoothstep(.80,1.,y));
      vec3 colour=mix(vec3(1.,.35,.055),vec3(1.,.90,.55),1.-u);
      gl_FragColor=vec4(colour,body*(.55+.40*height));}`
  }));panes.add(flame);flame.scale.setScalar(1.015);
  const adjuster=new T.Group();group.add(adjuster);adjuster.position.copy(points.lamp);
  const towardLane=m.crossing.clone().sub(points.lamp);adjuster.rotation.y=Math.atan2(towardLane.x,towardLane.z);
  const brass=mat(0xae8950,.65),wheel=new T.Group();adjuster.add(wheel);wheel.position.set(.045,-.115,.126);
  const disc=mesh(wheel,new T.CylinderGeometry(.045,.046,.024,24),brass);disc.rotation.x=Math.PI/2;
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    mesh(wheel,new T.BoxGeometry(.011,.013,.022),brass,.044*Math.sin(a),.044*Math.cos(a),0).rotation.z=-a;
  }
  mesh(wheel,new T.BoxGeometry(.008,.03,.005),mat(0xdebb75),0,.014,.014);
  const picks={lamp:[panes,disc],bread:[loaf],hoop:[head,tool.children[0],hoop]};
  function pick(ray,id){return ray.intersectObjects(picks[id],false).length>0;}
  function onTrail(ray){
    if(!trail.visible)return false;
    ray.params.Points.threshold=.23;
    return ray.intersectObject(trail,false).length>0;
  }
  const flourOrigin=new T.Vector3(),defaultDust=new T.Vector2(.25,.76);
  let grip=null,wick=.12,lift=.55,lastPuff=-100,strikeStart=-1.02;
  function force(time){
    return grip?T.MathUtils.clamp(Math.max((time-grip.time)/1.05,grip.rise/66),0,1):0;
  }
  function wickAt(time){
    const delta=Math.abs(grip.rise)>4?grip.rise/65:(time-grip.time)*.77;
    return T.MathUtils.clamp(grip.base+delta,.12,1);
  }
  function gripStart(id,x,y,time,ray){
    grip={id,y,time,base:wick,rise:0,stamped:false};walking=false;lastUV=null;
    if(id==="bread")gripMove(x,y,time,ray);
  }
  function gripMove(x,y,time,ray){
    if(!grip)return;
    grip.rise=grip.y-y;
    if(grip.id!=="bread")return;
    const hit=ray.intersectObject(loaf,false)[0];
    if(!hit){lastUV=null;return;}
    if(lastUV&&lastUV.distanceToSquared(hit.uv)<.000032)return;
    dustAt(hit.uv);grip.stamped=true;
    if(time-lastPuff>.085){flourOrigin.copy(hit.point);lastPuff=time;}
  }
  function cancelGrip(){grip=null;lastUV=null;}
  let lastLamp=-100,lastBlow=-100,hits=0,finished=false;
  let path=[],walking=false,pathIndex=0,goal=null;
  function use(id,time){
    const strength=grip?force(time):0;
    if(id==="lamp"){
      wick=grip&&Math.abs(grip.rise)>4?wickAt(time):Math.max(.70,grip?wickAt(time):.70);
      lastLamp=time;cancelGrip();return wick>=.44;
    }
    if(id==="bread"){
      if(!grip?.stamped){dustAt(defaultDust);flourOrigin.copy(points.bread);}
      lastPuff=time;cancelGrip();return true;
    }
    if(time-lastBlow<.27){cancelGrip();return false;}
    strikeStart=grip?tool.rotation.x:-1.02;lift=.45+.55*strength;cancelGrip();
    if(finished){finished=false;hits=0;}
    lastBlow=time;hits++;finished=hits===3;return finished;
  }
  function clear(){cancelGrip();path=[];walking=false;goal=null;trail.visible=false;}
  // A short grid search follows the same walkable ground as the player's feet.
  function plan(id){
    clear();goal=id;
    const dest=points[id],start=camera.position,front=fronts[id];
    const tx=dest.x+(front?.x||0)*1.65,tz=dest.z+(front?.z||0)*1.65;
    const grid=.6,span=175,mid=87,first=mid*span+mid,previous=new Int16Array(span*span);
    previous.fill(-1);previous[first]=first;
    const queue=[first],X=i=>start.x+(i%span-mid)*grid,Z=i=>start.z+(Math.floor(i/span)-mid)*grid;
    let best=first,error=Infinity;
    for(let q=0;q<queue.length;q++){
      const n=queue[q],x=X(n),z=Z(n),d=Math.hypot(tx-x,tz-z);
      if(d<error){best=n;error=d;}if(d<.46)break;
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const ix=n%span+dx,iz=Math.floor(n/span)+dz,j=iz*span+ix;
        if(ix<0||ix>=span||iz<0||iz>=span||previous[j]!==-1)continue;
        if(!world.canWalk(X(j),Z(j))||!world.canWalk((x+X(j))/2,(z+Z(j))/2))continue;
        previous[j]=n;queue.push(j);
      }
    }
    for(let i=best;;i=previous[i]){path.push(new T.Vector3(X(i),world.groundAt(X(i),Z(i))+.12,Z(i)));if(i===first)break;}
    path.reverse();pathIndex=1;
  }
  function follow(id){plan(id);walking=path.length>1;}
  function move(view,dt){
    if(!walking)return;
    if(view.walkKeys.size||Math.hypot(view.stick.x,view.stick.y)>.10){walking=false;return;}
    const p=camera.position,next=path[pathIndex],dx=next.x-p.x,dz=next.z-p.z,dist=Math.hypot(dx,dz);
    const f=Math.min(1,dt*3.4/Math.max(.0001,dist));
    if(!world.canWalk(p.x+dx*f,p.z+dz*f)){walking=false;return;}
    p.x+=dx*f;p.z+=dz*f;
    const aim=points[goal],yaw=Math.atan2(p.x-aim.x,p.z-aim.z);
    view.walkAngles.yaw+=Math.atan2(Math.sin(yaw-view.walkAngles.yaw),Math.cos(yaw-view.walkAngles.yaw))*Math.min(1,dt*7);
    const pitch=Math.atan2(aim.y-p.y,Math.hypot(aim.x-p.x,aim.z-p.z));
    view.walkAngles.pitch+=(pitch-view.walkAngles.pitch)*Math.min(1,dt*6);
    if(f===1&&++pathIndex>=path.length)walking=false;
  }
  function update(visible,time){
    group.visible=visible;if(!visible)return;
    const lampAge=time-lastLamp,blow=time-lastBlow;
    const cues=id=>goal===id||(!goal&&camera.position.distanceToSquared(points[id])<65);
    const t=ctx.reduced?1.2:time;
    const flicker=.5+.31*Math.sin(2.8*t)+.19*Math.sin(7.1*t);
    const dial=grip?.id==="lamp"?wickAt(time):wick;
    flame.material.uniforms.height.value=dial;flame.material.uniforms.clock.value=t;
    wheel.rotation.z=-dial*4.8;
    panes.material.opacity=.055+.28*dial+(cues("lamp")?.17*flicker:.02)+.21*Math.exp(-lampAge*1.7);
    glow.intensity=.35+7.6*dial*dial+6*dial*Math.exp(-lampAge*2.5)+(cues("lamp")?1.25*flicker:0);
    embers.visible=cues("lamp");steam.visible=cues("bread");
    for(const obj of [embers,steam]){
      if(!obj.visible)continue;
      const baking=obj===steam,attr=obj.geometry.attributes.position;
      obj.position.copy(baking?points.bread:points.lamp);
      for(let i=0;i<attr.count;i++){
        const h=(i/attr.count+t*(baking?.28:.35))%1,strand=i%3-1;
        const x=baking?strand*.115+.043*Math.sin(h*7+t*.8+strand):.037*Math.sin(i*2.4+h*4);
        attr.setXYZ(i,x+h*h*.069*(baking?1:-1),.06+h*(baking?.50:.36),.03*Math.cos(h*8+strand));
      }
      attr.needsUpdate=true;obj.material.opacity=baking?.20:.68;
    }
    const impact=.12,after=Math.max(0,blow-impact),seat=T.MathUtils.smoothstep(after,0,.14);
    const seated=hits>0?hits-1+seat:0;
    hoop.position.y=.38-.052*seated+.024*lift*Math.exp(-after*12)*Math.sin(after*43);
    hoop.rotation.x=Math.PI/2+.048*(1-seated/3)+.026*lift*Math.exp(-after*15)*Math.sin(after*49);
    gleam.position.y=hoop.position.y+.004;gleam.rotation.x=hoop.rotation.x;
    gleam.material.opacity=blow<impact?0:.66*lift*Math.exp(-after*8);
    tool.position.y=hoop.position.y+.38;
    const beckon=cues("hoop")&&!ctx.reduced&&blow>.55?.23*Math.pow(.5+.5*Math.sin(t*2.25),4):0;
    const rest=-1.02-beckon;
    if(grip?.id==="hoop")tool.rotation.x=rest-.90*force(time);
    else if(blow<impact)tool.rotation.x=T.MathUtils.lerp(strikeStart,-.08,(blow/impact)**2);
    else tool.rotation.x=T.MathUtils.lerp(-.08,rest,T.MathUtils.smoothstep(after,0,.29))-.19*lift*Math.sin(after*28)*Math.exp(-after*10);
    head.getWorldPosition(points.hoop);
    for(const [obj,age,id,life] of [[motes,lampAge,"lamp",2.3],[flour,time-lastPuff,"bread",.84]]){
      obj.visible=age>=0&&age<life;if(!obj.visible)continue;
      obj.position.copy(id==="bread"?flourOrigin:points[id]);const attr=obj.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        const a=i*2.39996,r=(.04+.23*((i*47)%83)/83)*(age+.16);
        const y=id==="bread"?.014+age*(.37+.31*(i%13)/13)-.59*age*age:age*(.23+.27*(i%9)/9);
        attr.setXYZ(i,Math.cos(a+age)*r,y,Math.sin(a+age)*r);
      }
      attr.needsUpdate=true;obj.material.opacity=1-age/life;
    }
    trail.visible=path.length>1;
    if(trail.visible){
      const attr=trail.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        const s=((i/attr.count+time*.094)%1)*(path.length-1),j=Math.floor(s),f=s-j,a=path[j],b=path[Math.min(j+1,path.length-1)];
        attr.setXYZ(i,a.x+(b.x-a.x)*f+.065*Math.sin(i*3.1),a.y+(b.y-a.y)*f+.035*Math.sin(time*3+i),a.z+(b.z-a.z)*f);
      }
      attr.needsUpdate=true;
      trail.geometry.computeBoundingSphere();
    }
  }
  return {points,pick,onTrail,use,plan,follow,move,update,clear,gripStart,gripMove,cancelGrip,get held(){return grip?.id;},stop(){walking=false;},get hits(){return hits;},get walking(){return walking;},
    inspection(){return {held:grip?.id||null,light:glow.intensity,wick,wheel:wheel.rotation.z,flourVersion:crustMap.version,mallet:tool.rotation.x,band:hoop.position.y,hits};},
    reset(){group.visible=false;clear();lastLamp=lastBlow=lastPuff=-100;wick=.12;hits=0;finished=false;
      if(floured){paint.putImageData(cleanCrust,0,0);crustMap.needsUpdate=true;floured=false;}}};
}
