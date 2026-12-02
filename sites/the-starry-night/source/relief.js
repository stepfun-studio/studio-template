/* The scan is registered to one optical centre, like an anamorphic stage set.
   Each ray deposits its pigment on the first real surface in the village. */
async function buildPaintRelief(ctx) {
  const {T,renderer,scene}=ctx;
  const image=new Image();image.src="__STARRY_PAINT_DATA__";await image.decode();
  const aspect=image.width/image.height, aperture=44.86, far=235;
  const frontPosition=new T.Vector3(-2.26,10.07,36.62);
  const direction=new T.Vector3(.05835,.14449,-.98778).normalize();
  const frontTarget=frontPosition.clone().addScaledVector(direction,26);
  const projector=new T.PerspectiveCamera(aperture,aspect,.14,far);
  projector.position.copy(frontPosition);projector.lookAt(frontTarget);projector.updateMatrixWorld();
  const clip=new T.Matrix4().multiplyMatrices(projector.projectionMatrix,projector.matrixWorldInverse);
  const halfHeight=Math.tan(aperture*Math.PI/360),halfWidth=halfHeight*aspect;
  const right=new T.Vector3().setFromMatrixColumn(projector.matrixWorld,0);
  const up=new T.Vector3().setFromMatrixColumn(projector.matrixWorld,1);
  const texture=new T.Texture(image);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;texture.needsUpdate=true;

  // A one-time linear-depth capture supplies both the emitter homes on the CPU
  // and an occlusion comparison for the projector on the GPU. Respect holes
  // in the tree crowns and the instance transforms of the individual shoots.
  const W=ctx.mobile?448:704,H=Math.round(W/aspect);
  const target=new T.WebGLRenderTarget(W,H,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});
  const materials=new Map(),substituted=[];
  scene.traverse(node=>{
    if(!node.isMesh || !node.visible || !node.material.visible || Array.isArray(node.material))return;
    const base=node.material;let depth=materials.get(base);
    if(!depth){
      const cut=!!(base.map&&base.alphaTest>0);
      depth=new T.ShaderMaterial({side:base.side,uniforms:cut?{stencil:{value:base.map},cutoff:{value:base.alphaTest}}:{},
        vertexShader:`varying float axial;varying vec2 texCoord;
          void main(){vec4 p=vec4(position,1.);
           #ifdef USE_INSTANCING
            p=instanceMatrix*p;
           #endif
           vec4 mv=modelViewMatrix*p; axial=-mv.z;texCoord=uv;gl_Position=projectionMatrix*mv;}`,
        fragmentShader:`varying float axial;varying vec2 texCoord;
          ${cut?"uniform sampler2D stencil;uniform float cutoff;":""}
          void main(){${cut?"if(texture2D(stencil,texCoord).a<cutoff)discard;":""}
           float d=clamp(axial/235.,0.,.9999)*255.;gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);}`});
      materials.set(base,depth);
    }
    substituted.push([node,base]);node.material=depth;
  });
  const before=renderer.getRenderTarget(),back=scene.background,clear=renderer.getClearColor(new T.Color());
  const oldAlpha=renderer.getClearAlpha(),oldShadows=renderer.shadowMap.enabled;
  const capture=new Uint8Array(W*H*4);
  try {
    renderer.shadowMap.enabled=false;scene.background=null;renderer.setClearColor(0xffff00,1);
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,projector);
    renderer.readRenderTargetPixels(target,0,0,W,H,capture);
  } finally {
    renderer.setRenderTarget(before);renderer.setClearColor(clear,oldAlpha);scene.background=back;
    renderer.shadowMap.enabled=oldShadows;
    for(const [node,base] of substituted)node.material=base;
    for(const depth of materials.values())depth.dispose();
  }
  const depths=new Float32Array(W*H);
  for(let i=0;i<depths.length;i++){
    const depth=far*(capture[4*i]/255+capture[4*i+1]/65025);
    depths[i]=depth>185?105:depth;
  }
  function axialAt(u,v){
    const x=T.MathUtils.clamp(Math.floor(u*W),0,W-1),y=T.MathUtils.clamp(Math.floor((1-v)*H),0,H-1);
    return depths[x+W*y];
  }
  function alongRay(u,v,axial,out){
    return out.copy(frontPosition).addScaledVector(direction,axial)
      .addScaledVector(right,(2*u-1)*halfWidth*axial).addScaledVector(up,(1-2*v)*halfHeight*axial);
  }
  const moon=alongRay(.905,.176,axialAt(.905,.176),new T.Vector3());
  const naturalMoon=ctx.sky?.moonCenter||moon;
  // The silhouette is annotated on the scan itself. It tells us which
  // pigment belongs to the tree when a sideways step uncovers the distant sky.
  const sw=520,sh=412;
  const masks=document.createElement("canvas");masks.width=sw;masks.height=sh;
  const mg=masks.getContext("2d",{willReadFrequently:true});
  mg.fillStyle="#ff0000";mg.fillRect(0,0,sw,sh);
  function region(points,col){
    mg.fillStyle=col;mg.beginPath();
    points.forEach(([x,y],i)=>i?mg.lineTo(x,y):mg.moveTo(x,y));mg.closePath();mg.fill();
    mg.lineJoin="round";mg.strokeStyle=col;mg.lineWidth=col==="#00ff00"?16:6;mg.stroke();
  }
  region([[0,316],[37,311],[68,300],[125,300],[182,302],[220,282],[240,279],[260,288],
    [282,276],[291,270],[294,256],[297,268],[313,264],[340,257],[360,257],[379,264],
    [397,255],[424,246],[451,238],[458,225],[475,220],[482,213],[501,207],[514,208],
    [520,212],[520,412],[0,412]],"#000");
  region([[62,412],[61,374],[64,337],[74,302],[72,242],[75,200],[76,167],[78,128],
    [81,146],[82,173],[89,198],[94,171],[94,120],[95,94],[92,65],[94,48],[99,28],
    [102,24],[102,59],[100,82],[108,109],[108,130],[115,165],[117,202],[121,237],
    [122,266],[128,278],[132,248],[136,237],[137,258],[141,271],[145,249],[152,238],
    [148,260],[154,277],[169,292],[181,304],[193,321],[207,320],[200,335],[202,347],
    [212,353],[218,371],[235,391],[242,412]],"#00ff00");
  const membership=mg.getImageData(0,0,sw,sh).data;
  const semantics=new T.CanvasTexture(masks);
  // Continue the adjacent blue currents behind the foreground tree. Borrow
  // from both unobstructed sides of a row; remove refracted gold points from
  // this fill so a star can never be duplicated in a newly revealed opening.
  const healed=document.createElement("canvas");healed.width=sw;healed.height=sh;
  const hg=healed.getContext("2d",{willReadFrequently:true});hg.drawImage(image,0,0,sw,sh);
  const healedImage=hg.getImageData(0,0,sw,sh),raw=new Uint8Array(healedImage.data);
  const candidates=[];let lastSky=-1;
  for(let y=0;y<sh;y++){
    const row=[];for(let x=0;x<sw;x++)if(membership[(y*sw+x)*4]>175)row.push(x);
    candidates.push(row);
    if(row.length>2)lastSky=y;
    for(let x=0;x<sw;x++){
      const dst=(y*sw+x)*4;
      if(membership[dst]>175)continue;
      const sy=lastSky>=0?Math.min(y,lastSky):0,valid=candidates[sy];if(!valid.length)continue;
      let l=0,h=valid.length;while(l<h){const m=(l+h)>>1;if(valid[m]<x)l=m+1;else h=m;}
      const left=Math.max(0,l-1),rightIdx=Math.min(valid.length-1,l);
      const a=valid[left],b=valid[rightIdx],mix=b>a?(x-a)/(b-a):.5;
      const ia=4*(sy*sw+valid[Math.max(0,left-Math.floor(Math.abs(x-a)*.7))]);
      const ib=4*(sy*sw+valid[Math.min(valid.length-1,rightIdx+Math.floor(Math.abs(x-b)*.7))]);
      let red=raw[ia]*(1-mix)+raw[ib]*mix,green=raw[ia+1]*(1-mix)+raw[ib+1]*mix,blue=raw[ia+2]*(1-mix)+raw[ib+2]*mix;
      if(red>blue*.87){red=Math.min(red,blue*.58+13);green=Math.min(green,blue*.76+14);blue=Math.max(blue,88);}
      healedImage.data.set([red,green,blue,255],dst);
    }
  }
  hg.putImageData(healedImage,0,0);
  const restoredSky=new T.CanvasTexture(healed);restoredSky.colorSpace=T.SRGBColorSpace;
  const cover={value:-1},entry={value:0},separation={value:0},disocclude={value:0},wave={value:-3},hit={value:new T.Vector3()};
  const splatWave={value:-2},splatOrigin={value:new T.Vector2(.5,.5)},splatContact={value:new T.Vector3()};
  // Use the same edge pockets as the travelling grains. This lookup is in
  // painting coordinates, so a pocket stays on its pigment during an orbit.
  const edgeWidth=256,edgeHeight=Math.round(edgeWidth/aspect);
  const edgeBytes=new Uint8Array(edgeWidth*edgeHeight*4),edgePocket={};
  for(let row=0;row<edgeHeight;row++)for(let col=0;col<edgeWidth;col++){
    classifyPaintEdge((col+.5)/edgeWidth,(row+.5)/edgeHeight,0,edgePocket);
    const k=4*(row*edgeWidth+col);
    edgeBytes[k]=Math.round(255*edgePocket.strength);
    edgeBytes[k+1]=Math.round(255*T.MathUtils.clamp(.5+edgePocket.delay/.10,0,1));
    edgeBytes[k+3]=255;
  }
  const edgeTiming=new T.DataTexture(edgeBytes,edgeWidth,edgeHeight,T.RGBAFormat);
  edgeTiming.minFilter=edgeTiming.magFilter=T.LinearFilter;
  edgeTiming.generateMipmaps=false;edgeTiming.needsUpdate=true;
  function splatRadius(progress){
    const t=T.MathUtils.clamp(progress,0,1);
    // Give the grains at the finger time to leave their surface before
    // the disturbance travels through the rest of the painting.
    const launch=.34+.66*T.MathUtils.smoothstep(t,0,.53);
    return -.075+1.81*t*launch;
  }
  const originalLight={value:texture},footprint={value:target.texture},calibration={value:clip};
  const background={value:scene.background?.isColor?scene.background.clone():new T.Color(0x071125)};
  // Align the physical moon under its painted disc before the reconstructed
  // scene is first visible. The sphere stays in this orientation all the way
  // to the street, and the normal overlook restores its original survey pose.
  const skyGroup=ctx.sky?.group,skyCentre=ctx.overview,baseMoon=naturalMoon.clone();
  const turnSky=new T.Quaternion().setFromUnitVectors(baseMoon.clone().sub(skyCentre).normalize(),moon.clone().sub(skyCentre).normalize());
  let skyRegistered=false;
  function registerSky(on){
    if(!skyGroup||skyRegistered===on)return;skyRegistered=on;
    if(on){skyGroup.quaternion.copy(turnSky);skyGroup.position.copy(skyCentre).sub(skyCentre.clone().applyQuaternion(turnSky));}
    else {skyGroup.quaternion.identity();skyGroup.position.set(0,0,0);}
    skyGroup.updateMatrixWorld(true);
  }
  const visited=new Set();
  for(const [node,base] of substituted){
    if(visited.has(base)||base.isShaderMaterial)continue;
    visited.add(base);
    const sky=!!(ctx.sky&&node.parent===ctx.sky.group);
    const tree=/cypress|trunk|bough|needle|foliage/.test(node.name.toLowerCase());
    const prior=base.onBeforeCompile,key=base.customProgramCacheKey();
    base.onBeforeCompile=function(shader,r){
      prior.call(this,shader,r);
      Object.assign(shader.uniforms,{oilScan:originalLight,oilDepth:footprint,oilCamera:calibration,
        oilCover:cover,oilEntry:entry,oilSide:separation,oilPeel:disocclude,oilWave:wave,oilTouch:hit,oilBackdrop:background,
        oilSemantics:{value:semantics},oilHealedSky:{value:restoredSky},oilOrigin:{value:frontPosition},
        oilSplatWave:splatWave,oilSplatOrigin:splatOrigin,oilSplatContact:splatContact,oilEdgeTiming:{value:edgeTiming}});
      shader.vertexShader="uniform mat4 oilCamera;varying vec4 oilClip;varying vec3 oilPos;\n"+shader.vertexShader.replace(
        "#include <project_vertex>",`#include <project_vertex>
         vec4 oilLocal=vec4(transformed,1.);
         #ifdef USE_BATCHING
           oilLocal=batchingMatrix*oilLocal;
         #endif
         #ifdef USE_INSTANCING
           oilLocal=instanceMatrix*oilLocal;
         #endif
         vec4 oilWorld=modelMatrix*oilLocal;oilPos=oilWorld.xyz;oilClip=oilCamera*oilWorld;`);
      shader.fragmentShader=`uniform sampler2D oilScan,oilDepth,oilSemantics,oilHealedSky,oilEdgeTiming;uniform float oilCover,oilEntry,oilSide,oilPeel,oilWave;
        uniform vec3 oilTouch,oilBackdrop,oilOrigin,oilSplatContact;uniform float oilSplatWave;uniform vec2 oilSplatOrigin;varying vec3 oilPos;varying vec4 oilClip;
        `+shader.fragmentShader.replace("#include <dithering_fragment>",`#include <dithering_fragment>
         if(oilCover>=0.){
           if(oilCover<.0001)discard;
           if(oilWave>-.44 && distance(oilPos,oilTouch)<oilWave)discard;
           vec2 film=oilClip.xy/(2.*max(.001,oilClip.w))+.5;
           vec3 touchLight=vec3(0.);
           if(oilSplatWave>-.08){
             vec2 edge=clamp(film,vec2(0.),vec2(1.));
             vec2 radial=(edge-oilSplatOrigin)*vec2(${aspect.toFixed(7)},1.);
             float range=length(radial);
             float layer=distance(oilPos,oilSplatContact)/max(9.,distance(oilSplatContact,oilOrigin));
             float layerDelay=.22*smoothstep(.18,.62,layer)*(1.-smoothstep(.12,.43,oilSplatWave));
             float passed=oilSplatWave-range-layerDelay;
             vec2 rim=texture2D(oilEdgeTiming,edge).rg;
             passed-=rim.r*(rim.g-.5)*.10;
             if(passed>.109)discard;
             if(passed>-.077){
               vec3 ink=sqrt(max(texture2D(oilScan,edge).rgb,vec3(0.)));
               vec3 lum=vec3(.23,.62,.15);
               float light=dot(ink,lum);
               float neighbour=dot(sqrt(max(texture2D(oilScan,edge+vec2(.0028,-.0021)).rgb,vec3(0.))),lum);
               vec2 grainUV=edge*vec2(384.,304.)+vec2(3.6*(ink.g-ink.r),2.3*ink.b);
               float grain=fract(sin(dot(floor(grainUV),vec2(12.9898,78.233)))*43758.5453);
               vec2 chipUV=grainUV*.31+vec2(1.3*ink.b,1.8*ink.g);
               float chip=fract(sin(dot(floor(chipUV),vec2(41.71,27.09)))*32119.7);
               float drift=.012*sin(36.*edge.x+4.7*sin(31.*edge.y))*cos(22.*edge.y+3.4*ink.b);
               float bearing=atan(radial.y,radial.x+.00001);
               drift+=min(.014,.14*range)*(1.-smoothstep(.12,.30,range))
                 *(.65*sin(3.*bearing+4.*ink.b)+.35*sin(5.*bearing-3.*ink.g));
               float threshold=-.030+.048*chip+.045*grain+.014*light+drift
                 +.014*clamp(5.*(light-neighbour),0.,1.);
               threshold-=rim.r*(.012+.014*chip);
               if(passed>threshold)discard;
               // Brief glints on the original surface precede the launch of
               // the moving grains. Each site's pulse ends with its pigment.
               if(range<.115 && all(equal(edge,film))){
                 float leading=smoothstep(-.074,-.032,passed+.011*chip);
                 float pulse=leading*(1.-smoothstep(threshold-.032,threshold,passed))
                   *(1.-smoothstep(.026,.115,range))*(1.-smoothstep(.22,.68,layer));
                 vec2 fleck=fract(grainUV)-vec2(.36+.22*chip,.36+.25*grain);
                 float tip=exp(-21.*dot(fleck,fleck))*smoothstep(.61,.94,grain+.09*light);
                 float warm=smoothstep(.01,.23,ink.r-.88*ink.b);
                 touchLight=mix(vec3(.30,.57,.95),vec3(1.,.78,.32),warm)*tip*pulse*(.36+.37*light);
               }
             }
           }
           if(oilCover<.999){
             float flow=.50+.25*sin(film.x*37.+sin(film.y*24.))+.18*cos(film.y*41.-film.x*5.3);
             float grit=fract(sin(dot(floor(film*vec2(163.,130.)),vec2(16.13,53.25)))*4362.7);
             if(oilCover<.16+.69*flow+.14*grit)discard;
           }
           float border=min(min(film.x,film.y),min(1.-film.x,1.-film.y));
           if(oilClip.w<=0.)border=-1.;
           vec3 physical=gl_FragColor.rgb;
           float openLand=smoothstep(.0,.47,oilEntry);
           float outer=max(oilPeel,openLand);
           if(border<0.){
             vec3 dark=linearToOutputTexel(vec4(oilBackdrop,1.)).rgb;
             gl_FragColor.rgb=mix(dark,physical,outer);
           }else{
             vec2 encodedDepth=texture2D(oilDepth,film).rg;
             float nearest=(encodedDepth.r+encodedDepth.g/255.)*235.;
             float zSlop=.24+.012*oilClip.w;
             float front=1.-smoothstep(zSlop,zSlop+.8,oilClip.w-nearest);
             vec2 marks=texture2D(oilSemantics,film).rg;
             float feather=mix(1.,smoothstep(0.,.15,border),outer);
             float lane=length((film-vec2(.54,.105))*vec2(1.3,1.05));
             float distanceOnSet=clamp((oilClip.w-10.)/93.,0.,1.);
             float openAt=${sky?".28+.25*min(lane,1.)":".03+.18*distanceOnSet+.24*min(lane,1.)"};
             float lift=1.-smoothstep(openAt,openAt+.44,oilEntry);
             vec3 pigment=linearToOutputTexel(texture2D(oilScan,film)).rgb;
             float inkFace;
             ${sky?`
               vec3 fill=linearToOutputTexel(texture2D(oilHealedSky,film)).rgb;
               float skyFace=smoothstep(.12,.94,marks.r);
               pigment=mix(pigment,mix(physical,fill,.14),(1.-skyFace)*outer);
               inkFace=mix(1.,.08+.92*front,outer)*mix(1.,mix(.48,.90,skyFace),oilSide);
             `:`
               float compatible=${tree?"marks.g":"1.-max(marks.r,marks.g)"};
               vec3 n=normalize(cross(dFdx(oilPos),dFdy(oilPos)));
               float face=max(0.,dot(n,normalize(oilOrigin-oilPos)));
               vec3 luma=vec3(.27,.56,.17);
               vec3 delta=pigment-physical;
               float y=dot(delta,luma);
               float concord=1.-smoothstep(.17,.56,length(delta-vec3(y))+.54*abs(y));
               float registered=compatible*front*smoothstep(.02,.44,face);
               inkFace=mix(1.,registered,outer)*mix(1.,.34+.43*concord,oilSide);
               vec3 glaze=physical*sqrt(clamp((pigment+.065)/(physical+.065),vec3(.42),vec3(2.7)));
               pigment=mix(pigment,glaze,oilSide*(.43+.38*(1.-concord)));
             `}
             float deposit=inkFace*feather*lift;
             gl_FragColor.rgb=mix(physical,pigment,deposit)+touchLight;
           }
         }`);
    };
    base.customProgramCacheKey=()=>key+(sky?"-vault-registration-5":tree?"-tree-registration-5":"-village-registration-5");
    base.needsUpdate=true;
  }

  const raster=document.createElement("canvas");raster.width=image.width;raster.height=image.height;
  const g=raster.getContext("2d",{willReadFrequently:true});g.drawImage(image,0,0);
  const pixels=g.getImageData(0,0,raster.width,raster.height).data;
  const srgb=Array.from({length:256},(_,i)=>{const s=i/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
  function morton(u,v){
    function spread(x){x=(x|(x<<8))&0x00ff00ff;x=(x|(x<<4))&0x0f0f0f0f;x=(x|(x<<2))&0x33333333;return (x|(x<<1))&0x55555555;}
    return spread(Math.floor(T.MathUtils.clamp(u,0,1)*1023))|(spread(Math.floor(T.MathUtils.clamp(v,0,1)*1023))<<1);
  }
  function targets(homes,count){
    const columns=Math.round(Math.sqrt(count*aspect)),rows=Math.ceil(count/columns);
    const positions=new Float32Array(count*3),colors=new Float32Array(count*3),tangents=new Float32Array(count*3);
    const sizes=new Float32Array(count),glow=new Float32Array(count),depths=new Float32Array(count);
    const ordered=[],cells=[],temp=new T.Vector3();
    let seed=32471;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<count;i++){
      temp.fromArray(homes,i*3).project(projector);
      ordered.push([morton(.5+.5*temp.x,.5-.5*temp.y),i]);
      const row=Math.floor(i/columns),n=Math.min(columns,count-columns*row);
      const u=(i%columns+.16+.68*rand())/n,v=(row+.16+.68*rand())/rows;
      cells.push([morton(u,v),u,v]);
    }
    cells.sort((a,b)=>a[0]-b[0]);ordered.sort((a,b)=>a[0]-b[0]);
    for(let j=0;j<count;j++){
      const k=ordered[j][1],u=cells[j][1],v=cells[j][2],surfaceDepth=axialAt(u,v);
      let z=surfaceDepth-(surfaceDepth>65?2.3:.07);
      const ix=(Math.floor(v*image.height)*image.width+Math.floor(u*image.width))*4;
      const lit=pixels[ix]*.32+pixels[ix+1]*.58+pixels[ix+2]*.10;
      const luminous=rand()<(lit>130?.049:.024);
      if(luminous){
        // Place a few points in front of the original pigment, along its optical
        // ray. Their front registration survives a sizeable sideways parallax.
        z*=.62+.32*rand();
        glow[k]=.34+.66*rand();
      }
      z=Math.max(1.,z);depths[k]=z;
      alongRay(u,v,z,temp).toArray(positions,k*3);
      right.toArray(tangents,k*3);
      for(let ch=0;ch<3;ch++)colors[3*k+ch]=srgb[pixels[ix+ch]];
      sizes[k]=2*z*halfWidth/columns*(1.1+.79*rand());
    }
    return {positions,colors,tangents,sizes,glow,depths};
  }
  const temp=new T.Vector3(),normal=direction.clone().negate(),pickPlane=new T.Plane();
  const pickList=substituted.map(([node])=>node);
  function paintUV(point,out=new T.Vector2()){
    temp.copy(point).project(projector);
    return out.set(.5+.5*temp.x,.5+.5*temp.y);
  }
  function pickPainting(raycaster){
    if(raycaster.ray.origin.distanceToSquared(frontPosition)<1e-5){
      pickPlane.setFromNormalAndCoplanarPoint(direction,frontTarget);
      const pt=raycaster.ray.intersectPlane(pickPlane,new T.Vector3());
      if(!pt)return null;
      const uv=paintUV(pt);
      if(uv.x<0||uv.x>1||uv.y<0||uv.y>1)return null;
      return alongRay(uv.x,1-uv.y,axialAt(uv.x,1-uv.y),pt);
    }
    const first=raycaster.intersectObjects(pickList,false)[0];
    if(!first)return null;
    const uv=paintUV(first.point);
    if(uv.x<0||uv.x>1||uv.y<0||uv.y>1||temp.z>1||temp.z<-1)return null;
    return first.point;
  }
  function obliqueViews(compact){
    const width=compact?266:412,height=Math.round(width/aspect);
    const colorTarget=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace});
    const rangeTarget=new T.WebGLRenderTarget(width,height);
    const savedTarget=renderer.getRenderTarget(),oldBG=scene.background,oldColor=renderer.getClearColor(new T.Color());
    const oldAlpha=renderer.getClearAlpha(),oldShadow=renderer.shadowMap.enabled,registered=skyRegistered;
    const oldCover=cover.value,oldPeel=disocclude.value,oldSep=separation.value,oldSplat=splatWave.value;
    const observations=[],axis=new T.Vector3(0,1,0);
    try {
      cover.value=-1;disocclude.value=1;separation.value=1;splatWave.value=-2;
      registerSky(true);renderer.shadowMap.enabled=false;
      for(const angle of [-.64,.64,-2.20,2.20]){
        const outer=Math.abs(angle)>1,wide=outer?Math.round(width*.62):width,tall=Math.round(wide/aspect);
        const side=new T.PerspectiveCamera(outer?86:66,aspect,.14,far);
        side.position.copy(frontPosition).sub(frontTarget).applyAxisAngle(axis,angle).add(frontTarget);
        side.position.y+=outer?3.2:1.1;side.lookAt(frontTarget);side.updateMatrixWorld();
        const rgb=new Uint8Array(4*wide*tall),zrgba=new Uint8Array(rgb.length);
        colorTarget.setSize(wide,tall);rangeTarget.setSize(wide,tall);
        for(const [node,base] of substituted)node.material=base;
        scene.background=oldBG;renderer.setRenderTarget(colorTarget);renderer.clear();renderer.render(scene,side);
        renderer.readRenderTargetPixels(colorTarget,0,0,wide,tall,rgb);
        for(const [node,base] of substituted)node.material=materials.get(base);
        scene.background=null;renderer.setClearColor(0xffff00,1);renderer.setRenderTarget(rangeTarget);renderer.clear();renderer.render(scene,side);
        renderer.readRenderTargetPixels(rangeTarget,0,0,wide,tall,zrgba);
        observations.push({rgb,zrgba,width:wide,height:tall,camera:side,outer});
      }
    } finally {
      for(const [node,base] of substituted)node.material=base;
      registerSky(registered);cover.value=oldCover;disocclude.value=oldPeel;separation.value=oldSep;splatWave.value=oldSplat;
      renderer.setRenderTarget(savedTarget);scene.background=oldBG;renderer.setClearColor(oldColor,oldAlpha);
      renderer.shadowMap.enabled=oldShadow;
      colorTarget.dispose();rangeTarget.dispose();
      for(const depth of materials.values())depth.dispose();
    }
    return observations;
  }
  function gaussians(compact){
    return sampleGaussianPigment({T,compact,aspect,pixels,image,healedImage,membership,sw,sh,srgb,
      right,up,direction,frontPosition,halfWidth,halfHeight,axialAt,alongRay,projector,observations:obliqueViews(compact)});
  }
  let entryActive=false,active=false;
  const waveRadius=t=>-.45+190*t;
  const surface={get visible(){return active;}};
  return {center:frontTarget,frontTarget,frontPosition,moon,surface,targets,waveRadius,
    pigmentAt(u,v){return alongRay(u,v,axialAt(u,v),new T.Vector3());},
    gaussians,paintUV,pickPainting,splatRadius,
    splatTransition(t,origin){
      registerSky(true);entryActive=false;entry.value=0;wave.value=-3;cover.value=1;
      if(origin){paintUV(origin,splatOrigin.value);splatContact.value.copy(origin);}
      splatWave.value=splatRadius(t);active=t<1;
    },
    distance(){return frontPosition.distanceTo(frontTarget);},
    off(){splatWave.value=-2;registerSky(false);entryActive=false;entry.value=0;wave.value=-3;cover.value=-1;active=false;},
    frontFov(cam){return T.MathUtils.radToDeg(2*Math.atan(halfHeight*Math.max(1.18,aspect*1.10/cam.aspect)));},
    show(t){splatWave.value=-2;registerSky(true);entryActive=false;entry.value=0;wave.value=-3;cover.value=T.MathUtils.clamp(t,0,1);active=t>.001;},
    release(t,origin){splatWave.value=-2;registerSky(true);entryActive=false;entry.value=0;cover.value=t<.999?1:0;wave.value=waveRadius(t);hit.value.copy(origin);active=t<.999;},
    enter(t){splatWave.value=-2;registerSky(true);entryActive=true;entry.value=t;wave.value=-3;cover.value=t<1?1:-1;active=t<.9999;},
    updateView(cam){
      if(cover.value<=0)return;
      temp.copy(cam.position).sub(frontTarget).normalize();
      const axis=Math.acos(T.MathUtils.clamp(temp.dot(normal),-1,1));
      const shift=cam.position.distanceTo(frontPosition);
      const orbit=T.MathUtils.smoothstep(axis,.015,.59);
      // Pure dolly-in preserves registration on the actual surfaces yet opens
      // up the unpainted margin so the observer can reach the set.
      const near=T.MathUtils.smoothstep(shift,1.8,17);
      disocclude.value=Math.max(T.MathUtils.smoothstep(axis,.003,.115),near*.42);
      separation.value=entryActive?orbit*(1-.25*entry.value):Math.max(orbit,.36*near);
    },
    getMoon(){return moon;},
    moonHit(ray){
      const pick=which=>{
        pickPlane.setFromNormalAndCoplanarPoint(normal,which);
        const pt=ray.ray.intersectPlane(pickPlane,new T.Vector3());
        return pt&&pt.distanceTo(which)<7.2?pt:null;
      };
      return pick(moon);
    }
  };
}
