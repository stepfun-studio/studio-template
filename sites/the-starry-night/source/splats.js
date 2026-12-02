/* Round pigment grains retain the calibrated depth of the tree, roofs and
   vault. Their optical cores and Gaussian halos share a single sorted draw. */
function buildGaussianPainting(ctx) {
  const {T,relief,renderer}=ctx;
  const group=new T.Group();
  group.name="Luminous particle reconstruction of The Starry Night";
  group.visible=false;
  ctx.scene.add(group);
  const touchUV=new T.Vector2(.5,.5),viewport=new T.Vector2(),up=new T.Vector3(0,1,0);
  const origin=relief.frontPosition?.clone()||new T.Vector3(0,0,5);
  const normal=relief.frontTarget?relief.frontTarget.clone().sub(origin).normalize():new T.Vector3(0,0,-1);
  const east=normal.clone().cross(up).normalize(),north=east.clone().cross(normal).normalize();
  const uniforms={
    pigmentData:{value:null},airData:{value:null},bodyCount:{value:0},worldHit:{value:origin.clone()},textureWidth:{value:0},viewport:{value:viewport},wave:{value:-1},
    touchUV:{value:touchUV},pulseUV:{value:new T.Vector2()},pulseStart:{value:-1000},clock:{value:0},
    refEye:{value:origin},refEast:{value:east},refNorth:{value:north},refForward:{value:normal},
    fieldOpacity:{value:1},footprintScale:{value:.89},orbitAngle:{value:0},
    dollyReveal:{value:0},frontDepth:{value:null},
    captureWeights:{value:new T.Vector4(1,1,1,1)}
  };

  const vertexShader=`
    uniform sampler2D pigmentData,frontDepth,airData;
    uniform float bodyCount;
    uniform int textureWidth;
    uniform vec2 viewport,touchUV,pulseUV;
    uniform vec3 refEye,refEast,refNorth,refForward,worldHit;
    uniform float wave,clock,pulseStart,footprintScale,orbitAngle,dollyReveal;
    uniform vec4 captureWeights;
    attribute float sampleIndex;
    varying vec2 disc;
    varying vec4 paint,optics;
    const float aspect=1.26357354;
    void main(){
      vec4 source,support,ink,seed;
      vec3 centre;
      float flightClass=0.,visible=1.,kick=0.,ripple=0.,suspended=0.,drift=0.;
      float airGain=0.;
      if(sampleIndex>=bodyCount){
        int aa=(int(sampleIndex)-int(bodyCount))*4;
        ivec2 at=ivec2(aa%textureWidth,aa/textureWidth);
        vec4 placed=texelFetch(airData,at,0);
        vec4 color=texelFetch(airData,at+ivec2(1,0),0);
        vec4 born=texelFetch(airData,at+ivec2(2,0),0);
        vec4 metadata=texelFetch(airData,at+ivec2(3,0),0);
        source=vec4(born.xyz,placed.w);centre=placed.xyz;
        flightClass=born.w;visible=color.a;
        if(visible<.004){
          gl_Position=vec4(2.,2.,2.,1.);disc=vec2(0.);paint=vec4(0.);optics=vec4(0.);return;
        }
        float glint=metadata.z,through=metadata.w;
        float hover=smoothstep(.87,1.,through)*(.016+.057*glint);
        centre+=hover*(refEast*sin(clock*(.34+.10*glint)+17.*metadata.x)+
                       refNorth*cos(clock*(.28+.09*glint)+21.*metadata.y));
        support=vec4(.10+.80*glint,1.,metadata.xy);
        seed=vec4(glint,metadata.x,metadata.y,.38+.55*glint);
        ink=vec4(color.rgb,0.);
        if(flightClass>1.5&&flightClass<3.5){
          float glancing=(1.-smoothstep(.18,.82,through))*
            (1.-smoothstep(.024,.21,dot(ink.rgb,vec3(.2126,.7152,.0722))));
          vec3 rim=mix(vec3(.09,.24,.57),vec3(.71,.40,.10),smoothstep(.72,.99,glint));
          ink.rgb+=glancing*(.45+.50*glint)*rim;
        }
        airGain=.17+.78*sin(3.14159265*through)+.11*glint;
      }else{
      int address=int(sampleIndex)*4;
      ivec2 cell=ivec2(address%textureWidth,address/textureWidth);
      support=texelFetch(pigmentData,cell+ivec2(2,0),0);
      ink=texelFetch(pigmentData,cell+ivec2(3,0),0);
      seed=texelFetch(pigmentData,cell+ivec2(1,0),0);
      source=texelFetch(pigmentData,cell,0);
      vec2 spread=(support.zw-touchUV)*vec2(aspect,1.);
      float distanceFromTouch=length(spread);
      float layerDelay=.22*smoothstep(.18,.62,distance(source.xyz,worldHit)/max(9.,distance(worldHit,refEye)))*(1.-smoothstep(.12,.43,wave));
      float edge=wave-distanceFromTouch-layerDelay;
      visible=smoothstep(-.072,-.006,edge-.014*seed.x);
      float side=smoothstep(.013,.22,orbitAngle);
      if(dollyReveal>.001&&ink.a>.5){
        // An axial move has parallax even with zero turn. At the depth of
        // the original occluder, test where this new ray crosses the set.
        // Reveal the rear grains only where that near silhouette has moved.
        float nearZ=texture2D(frontDepth,support.zw).r*160.;
        float eyeZ=dot(cameraPosition-refEye,refForward);
        vec3 point=texelFetch(pigmentData,cell,0).xyz;
        float backZ=dot(point-refEye,refForward);
        if(nearZ>.1&&backZ>nearZ+2.){
          float visibility=1.;
          if(eyeZ<nearZ-.12){
            float t=(nearZ-eyeZ)/max(.001,backZ-eyeZ);
            vec3 p=mix(cameraPosition,point,t)-refEye;
            vec2 frontUV=.5+.5*vec2(dot(p,refEast)/(.522*nearZ),dot(p,refNorth)/(.413*nearZ));
            float occupied=texture2D(frontDepth,clamp(frontUV,0.,1.)).r*160.;
            if(all(greaterThanEqual(frontUV,vec2(0.)))&&all(lessThanEqual(frontUV,vec2(1.)))&&occupied>.1){
              visibility=smoothstep(max(1.0,nearZ*.09),max(2.6,nearZ*.25),abs(occupied-nearZ));
            }
          }
          // The corrected sky layer supplies its own fine pigment at a
          // tree opening. Native roof/ground samples fill nearer openings.
          float strength=ink.a<1.5?1.:backZ>76.&&nearZ<42.&&support.w>.29?0.:.83;
          side=max(side,dollyReveal*visibility*strength);
        }
      }
      visible*=mix(1.,side,clamp(ink.a,0.,1.));
      visible*=mix(1.,1.-smoothstep(.025,.27,orbitAngle),clamp(-ink.a,0.,1.));
      if(ink.a>.5&&ink.a<1.5)visible*=1.-smoothstep(.12,.29,orbitAngle);
      if(ink.a>1.5)visible*=captureWeights[clamp(int(ink.a)-2,0,3)];
      if(visible<.005){
        gl_Position=vec4(2.,2.,2.,1.);disc=vec2(0.);paint=vec4(0.);optics=vec4(0.);return;
      }
      float angle=seed.y*6.2831853;
      vec2 outward=distanceFromTouch>.001?spread/distanceFromTouch:vec2(cos(angle),sin(angle));
      vec2 tangent=vec2(-outward.y,outward.x);
      float advance=smoothstep(-.033+.016*seed.z,.22+.09*seed.y,edge);
      kick=sin(3.14159265*advance);
      suspended=smoothstep(.92,.995,seed.x);
      float anchoring=1.-.32*seed.w;
      float radial=(1.-.52*seed.w)*(.0042+.002*seed.z+.012*suspended)*advance+
                     anchoring*(.010+.014*seed.y+.017*suspended)*kick;
      float crosswind=(seed.z-.5)*(.005+.008*suspended)*kick;
      drift=sin(clock*(.39+.29*seed.z)+seed.y*21.);
      vec2 offset=outward*radial+tangent*(crosswind+.0016*suspended*advance*drift);
      float lift=(.0009+.0030*seed.z+.020*suspended)*advance+(.002+.007*seed.x)*kick;
      // A further touch excites a travelling shell in the suspended field.
      // It returns to the same positions after the crest has passed.
      vec2 rep=(support.zw-pulseUV)*vec2(aspect,1.);
      float repDistance=length(rep),age=clock-pulseStart;
      float pulseEdge=age*.84-.045-repDistance-.017*seed.y;
      if(age>=0.&&age<2.65&&pulseEdge>0.&&pulseEdge<.34){
        ripple=sin(3.14159265*pulseEdge/.34);
        offset+=(repDistance>.001?rep/repDistance:outward)*ripple*(.010+.017*seed.x+.010*suspended)*anchoring;
        lift+=ripple*(.003+.009*suspended);
      }
      float refDepth=clamp(abs(dot(source.xyz-refEye,refForward)),2.,141.);
      centre=source.xyz+refDepth*(refEast*offset.x+refNorth*offset.y-refForward*lift);
      }
      vec4 eye=viewMatrix*vec4(centre,1.);
      float depth=-eye.z;
      vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
      vec2 halfCone=1./focal;
      float worldRadius=source.w*footprintScale;
      vec2 bounds=depth*halfCone+5.*worldRadius*sqrt(vec2(1.)+halfCone*halfCone);
      if(depth<.11||any(greaterThan(abs(eye.xy),bounds))){
        gl_Position=vec4(2.,2.,2.,1.);disc=vec2(0.);paint=vec4(0.);optics=vec4(0.);return;
      }
      float pxRadius=.5*viewport.y*focal.y*worldRadius/depth;
      float core=clamp(pxRadius,flightClass>0.?.56:.40,flightClass>0.?7.2:18.);
      float hero=support.x;
      float haloRatio=flightClass>0.?2.18+.29*seed.w+.67*hero+.28*airGain:2.2+.55*seed.w+1.1*hero;
      float extent=core*haloRatio+.66;
      vec4 clip=projectionMatrix*eye;
      gl_Position=clip;
      gl_Position.xy+=clip.w*2.*position.xy*extent/viewport;
      gl_Position.z-=.000008*clip.w;
      disc=position.xy*extent/core;
      float near=smoothstep(.12,.65,depth)*(1.-smoothstep(.022,.065,worldRadius/depth));
      float coverage=mix(.55,1.,smoothstep(.14,.45,pxRadius));
      paint=vec4(ink.rgb,visible*support.y*coverage*near);
      optics=vec4(seed.w,hero,haloRatio,1.+.43*kick+.66*ripple+.045*suspended*drift+airGain);
    }`;
  const fragmentShader=`
    uniform float fieldOpacity;
    varying vec2 disc;
    varying vec4 paint,optics;
    void main(){
      float r2=dot(disc,disc),r=sqrt(r2);
      if(r>optics.z)discard;
      float aa=clamp(fwidth(r)*.56,.07,.72);
      float core=1.-smoothstep(1.-aa,1.+aa,r);
      // A sharply bounded pigment core and a lower-opacity optical halo.
      // The moon stays gold, the sky cobalt and the cypress dark green.
      float prominence=optics.x,hero=optics.y;
      float lightness=sqrt(clamp(dot(paint.rgb,vec3(.2126,.7152,.0722)),0.,1.));
      float energy=(.55+.65*lightness+.25*prominence+.31*hero)*optics.w;
      float outer=exp(-2.65*r2/(optics.z*optics.z))*(1.-smoothstep(.66*optics.z,optics.z,r));
      float veil=outer*(.14+.18*prominence+.16*hero)*energy;
      float coreA=core*(.92+.06*prominence);
      float a=coreA+(1.-coreA)*veil;
      if(a*paint.a*fieldOpacity<.004)discard;
      float nz=sqrt(max(0.,1.-min(1.,r2)));
      vec2 glintUV=disc-vec2(-.24,.24);
      float spec=exp(-8.3*dot(glintUV,glintUV));
      float warm=smoothstep(.015,.26,paint.r-paint.b*.75);
      vec3 glint=mix(vec3(.56,.76,1.),vec3(1.,.84,.45),warm);
      vec3 surface=paint.rgb*(1.65+.96*nz+.61*prominence+.38*hero)
                 +glint*(.002+.053*lightness*lightness+.029*prominence*lightness+.082*hero*lightness)*spec;
      vec3 emission=paint.rgb*(1.64+energy)+glint*(.006+.03*hero)*lightness;
      vec3 rgb=(surface*coreA+emission*veil*(1.-coreA))/max(.0001,a);
      // Compress the brightest channel together with its companions so a
      // luminous cadmium or cobalt grain retains its source pigment's hue.
      float luma=dot(rgb,vec3(.2126,.7152,.0722));
      rgb=max(vec3(0.),mix(vec3(luma),rgb,1.09));
      float peak=max(rgb.r,max(rgb.g,rgb.b));
      if(peak>.88)rgb*=(.88+.12*(1.-exp(-8.33*(peak-.88))))/peak;
      gl_FragColor=vec4(rgb,a*paint.a*fieldOpacity);
      #include <colorspace_fragment>
    }`;

  let active=false,count=0,sourceCount=0,centers,atlas,order,depthFloats,keys,lowOrder,lowStarts,highStarts;
  let lastTouchX=NaN,lastTouchY=NaN;
  let bodyCount=0,migrantSources,mainSeeds,repeatSeeds,airCount,airAtlas,airTexture,paths,paintLut;
  let edgeModel,edgeSources,edgeCurves,edgeAirStart,edgeRepeatSeeds;
  const borderTotals={left:0,top:0,right:0,bottom:0,corridor:0};
  let flightProgress=0,holdTime=0,lastFlightClock=-Infinity,lastFlightKey=-10,repeatTime=-1000;
  let airDirty=true,readyPaths=false,pulseSerial=0;
  const airLayers={near:0,village:0,sky:0,migrants:0,seeds:0};
  const lutWidth=160,lutHeight=126,flightPitch=.522,flightHeight=.413;
  const lastBack=new T.Vector3(Infinity,Infinity,Infinity),eyeDirection=new T.Vector3();
  const registrationAxis=normal.clone().negate();
  const captureYaws=[-.64,.64,-2.20,2.20];
  function prepare(){
    if(order)return;
    const data=relief.gaussians(ctx.mobile);
    sourceCount=data.count;
    const depthWidth=144,depthHeight=114;
    const nearField=new Uint8Array(depthWidth*depthHeight*4);
    for(let i=0;i<data.count;i++){
      if((data.sideOnly?.[i]||0)>=0)continue;
      const j=3*i,axial=(data.centers[j]-origin.x)*normal.x+(data.centers[j+1]-origin.y)*normal.y+(data.centers[j+2]-origin.z)*normal.z;
      if(axial<1||axial>72)continue;
      const x=T.MathUtils.clamp(Math.floor(data.uv[2*i]*depthWidth),0,depthWidth-1);
      const y=T.MathUtils.clamp(Math.floor(data.uv[2*i+1]*depthHeight),0,depthHeight-1);
      const p=4*(y*depthWidth+x),v=Math.round(axial*255/160);
      if(!nearField[p]||v<nearField[p])nearField[p]=v;
    }
    const depthTexture=new T.DataTexture(nearField,depthWidth,depthHeight,T.RGBAFormat);
    depthTexture.minFilter=T.NearestFilter;depthTexture.magFilter=T.NearestFilter;
    depthTexture.generateMipmaps=false;depthTexture.needsUpdate=true;
    uniforms.frontDepth.value=depthTexture;
    const width=Math.min(1024,renderer.capabilities.maxTextureSize);
    const maxHeight=Math.ceil(sourceCount*4/width);
    const packed=new Float32Array(width*maxHeight*4);
    let state=27691842;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<sourceCount;i++){
      const j=i*3;
      const a=random(),b=random(),c=random(),selection=random();
      const prominence=data.prominence?.[i]??.3;
      const localLuma=Math.sqrt(Math.max(0,.2126*data.colors[j]+.7152*data.colors[j+1]+.0722*data.colors[j+2]));
      const keep=.45+.33*prominence+.36*localLuma;
      if(selection>keep)continue;
      const k=count*16;
      const ox=data.centers[j]-origin.x,oy=data.centers[j+1]-origin.y,oz=data.centers[j+2]-origin.z;
      const refDepth=Math.max(2,Math.abs(ox*normal.x+oy*normal.y+oz*normal.z));
      const nominal=refDepth*(ctx.mobile?.00475:.00321);
      let trace=0;
      for(let axis=0;axis<3;axis++){
        const u=data.axesU[j+axis],v=data.axesV[j+axis],n=data.axesN[j+axis];trace+=u*u+v*v+n*n;
      }
      const worldCell=T.MathUtils.clamp(Math.sqrt(trace*.5),nominal*.64,nominal*(data.sideOnly?.[i]>0?2.15:1.29));
      const hero=T.MathUtils.smoothstep(c,.94,.998)*(.08+.92*T.MathUtils.smoothstep(localLuma,.05,.63));
      packed[k]=data.centers[j];packed[k+1]=data.centers[j+1];packed[k+2]=data.centers[j+2];
      packed[k+3]=worldCell*(.22+.22*Math.pow(b,1.35)+.16*prominence+.22*Math.sqrt(localLuma)+.245*hero);
      packed[k+4]=a;packed[k+5]=b;packed[k+6]=c;packed[k+7]=prominence;
      packed[k+8]=hero;packed[k+9]=data.opacity[i];
      packed[k+10]=data.uv[i*2];packed[k+11]=data.uv[i*2+1];
      packed[k+12]=data.colors[j];packed[k+13]=data.colors[j+1];packed[k+14]=data.colors[j+2];
      packed[k+15]=data.sideOnly?.[i]||0;count++;
    }
    const height=Math.ceil(count*4/width);
    // Move the actual border pigments into the airborne batch. Hidden source
    // records remain available for picking the pigment of another touch.
    edgeModel=buildEdgeFlightModel(ctx);
    const edgeTags=new Int8Array(count);edgeTags.fill(-1);
    const membership=[];
    for(let i=0,k=0;i<count;i++,k+=16){
      if(packed[k+15]>=0)continue;
      const u=packed[k+10],v=packed[k+11];
      if(Math.min(1.26357*u,1.26357*(1-u),v,1-v)>.26)continue;
      const seed=packed[k+5],border=edgeModel.classify(u,v,seed);
      const density=border.strength;
      if(density<=0||packed[k+4]>=density)continue;
      edgeTags[i]=border.side;
      membership.push({side:border.side,delay:density*border.delay,seed});
    }
    bodyCount=count-membership.length;
    atlas=new Float32Array(width*height*4);edgeSources=membership;
    const selected=[];paintLut=new Int32Array(lutWidth*lutHeight);paintLut.fill(-1);
    let nextBody=0,nextBorder=0;
    for(let old=0;old<count;old++){
      const moving=edgeTags[old]>=0;
      const i=moving?bodyCount+nextBorder:nextBody++,k=i*16;
      const oldK=old*16;
      for(let c=0;c<16;c++)atlas[k+c]=packed[oldK+c];
      if(moving)edgeSources[nextBorder++].slot=i;
      if(atlas[k+15]>=0)continue;
      const u=Math.min(lutWidth-1,Math.floor(atlas[k+10]*lutWidth));
      const v=Math.min(lutHeight-1,Math.floor(atlas[k+11]*lutHeight));
      paintLut[u+v*lutWidth]=i;
      if(atlas[k+4]<.142&&atlas[k+5]>.045)selected.push(i);
    }
    migrantSources=Int32Array.from(selected);mainSeeds=ctx.mobile?1280:3000;repeatSeeds=ctx.mobile?720:1500;
    edgeAirStart=migrantSources.length+mainSeeds+repeatSeeds;
    airCount=edgeAirStart+edgeSources.length;
    const airHeight=Math.ceil(airCount*4/width);airAtlas=new Float32Array(width*airHeight*4);
    paths=new Float32Array(airCount*16);
    edgeCurves=new Float32Array(edgeSources.length*30);
    edgeRepeatSeeds=new Float32Array(edgeSources.length);edgeRepeatSeeds.fill(-1);
    prepareEdges();
    airTexture=new T.DataTexture(airAtlas,width,airHeight,T.RGBAFormat,T.FloatType);
    airTexture.minFilter=T.NearestFilter;airTexture.magFilter=T.NearestFilter;
    airTexture.generateMipmaps=false;airTexture.needsUpdate=true;
    uniforms.airData.value=airTexture;uniforms.bodyCount.value=bodyCount;
    count=bodyCount+airCount;centers=new Float32Array(3*count);
    const texture=new T.DataTexture(atlas,width,height,T.RGBAFormat,T.FloatType);
    texture.minFilter=T.NearestFilter;texture.magFilter=T.NearestFilter;
    texture.generateMipmaps=false;texture.needsUpdate=true;
    uniforms.pigmentData.value=texture;uniforms.textureWidth.value=width;
    const geometry=new T.InstancedBufferGeometry();
    geometry.setIndex([0,1,2,0,2,3]);
    geometry.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    order=new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("sampleIndex",order);geometry.instanceCount=count;
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,blending:T.NormalBlending,depthWrite:false,depthTest:true,toneMapped:false});
    const surface=new T.Mesh(geometry,material);
    surface.name="Depth-sorted luminous pigment grains";surface.renderOrder=8;
    surface.frustumCulled=false;group.add(surface);
    depthFloats=new Float32Array(count);keys=new Uint32Array(depthFloats.buffer);
    lowOrder=new Uint32Array(count);lowStarts=new Uint32Array(65536);highStarts=new Uint32Array(65536);
  }

  // The final depth key includes the persistent outward step and lift.
  // Recompute it once for each original release touch.
  function restingDepths(){
    if(touchUV.x===lastTouchX&&touchUV.y===lastTouchY)return;
    lastTouchX=touchUV.x;lastTouchY=touchUV.y;lastBack.set(Infinity,Infinity,Infinity);
    for(let i=0,j=0,k=0;i<bodyCount;i++,j+=3,k+=16){
      let x=(atlas[k+10]-touchUV.x)*1280/1013,y=atlas[k+11]-touchUV.y;
      const r=Math.hypot(x,y);
      if(r>.001){x/=r;y/=r;}
      else{const angle=6.2831853*atlas[k+5];x=Math.cos(angle);y=Math.sin(angle);}
      const lifted=T.MathUtils.smoothstep(atlas[k+4],.92,.995);
      const span=T.MathUtils.clamp(Math.abs((atlas[k]-origin.x)*normal.x+(atlas[k+1]-origin.y)*normal.y+(atlas[k+2]-origin.z)*normal.z),2,141);
      const radial=(.0042+.002*atlas[k+6]+.012*lifted)*(1.-.52*atlas[k+7])*span;
      const rise=(.0009+.0030*atlas[k+6]+.020*lifted)*span;
      centers[j]=atlas[k]+radial*(east.x*x+north.x*y)-normal.x*rise;
      centers[j+1]=atlas[k+1]+radial*(east.y*x+north.y*y)-normal.y*rise;
      centers[j+2]=atlas[k+2]+radial*(east.z*x+north.z*y)-normal.z*rise;
    }
  }

  // Airborne grains travel on curved rays through the actual village volume.
  // Each endpoint stores optical slope and axial depth. This preserves a
  // legible front silhouette even when a grain flies 80 metres toward the eye.
  function paintedSlot(u,v,fallback){
    const x=T.MathUtils.clamp(Math.floor(u*lutWidth),0,lutWidth-1);
    const y=T.MathUtils.clamp(Math.floor(v*lutHeight),0,lutHeight-1);
    for(let spread=0;spread<=3;spread++){
      for(let dy=-spread;dy<=spread;dy++)for(let dx=-spread;dx<=spread;dx++){
        const xx=x+dx,yy=y+dy;if(xx<0||xx>=lutWidth||yy<0||yy>=lutHeight)continue;
        const pick=paintLut[yy*lutWidth+xx];if(pick>=0)return pick;
      }
    }
    return fallback;
  }
  function waveArrival(distance){
    let lo=0,hi=1;
    for(let n=0;n<9;n++){
      const mid=.5*(lo+hi);
      if(relief.splatRadius(mid)<distance)lo=mid;else hi=mid;
    }
    return .5*(lo+hi);
  }
  function prepareEdges(){
    const waypoints=new Float32Array(12),names=["left","top","right","bottom"];
    for(let e=0;e<edgeSources.length;e++){
      const border=edgeSources[e],a=border.slot*16,k=(edgeAirStart+e)*16,c=e*30;
      const u=atlas[a+10],v=atlas[a+11],seed=border.seed,glint=atlas[a+6];
      const through=(seed*117.91+glint*47.23)%1<.115;
      borderTotals[names[border.side]]++;
      if(through)borderTotals.corridor++;
      edgeModel.route(u,v,border.side,seed,through,waypoints,atlas[a],atlas[a+1],atlas[a+2]);
      edgeCurves[c]=atlas[a];edgeCurves[c+1]=atlas[a+1];edgeCurves[c+2]=atlas[a+2];
      edgeCurves.set(waypoints,c+3);
      // Hermite tangents follow adjacent legs. Limit them at short sections
      // through the lane, so a distant start cannot overshoot the rooftops.
      for(let p=0;p<5;p++){
        const cur=c+p*3,pre=c+3*Math.max(0,p-1),post=c+3*Math.min(4,p+1);
        const dx=edgeCurves[post]-edgeCurves[pre],dy=edgeCurves[post+1]-edgeCurves[pre+1],dz=edgeCurves[post+2]-edgeCurves[pre+2];
        const before=p===0?Infinity:Math.hypot(edgeCurves[cur]-edgeCurves[pre],edgeCurves[cur+1]-edgeCurves[pre+1],edgeCurves[cur+2]-edgeCurves[pre+2]);
        const after=p===4?Infinity:Math.hypot(edgeCurves[cur]-edgeCurves[post],edgeCurves[cur+1]-edgeCurves[post+1],edgeCurves[cur+2]-edgeCurves[post+2]);
        const gain=(p===4?.33:p===0?.94:.79)*Math.min(before,after)/Math.max(.00001,Math.hypot(dx,dy,dz));
        edgeCurves[cur+15]=gain*dx;edgeCurves[cur+16]=gain*dy;edgeCurves[cur+17]=gain*dz;
      }
      const z=Math.max(2,(atlas[a]-origin.x)*normal.x+(atlas[a+1]-origin.y)*normal.y+(atlas[a+2]-origin.z)*normal.z);
      paths[k+9]=(through?.60:.38)+(through?.40:.29)*seed;
      paths[k+10]=atlas[a+3]/z;paths[k+11]=.00070+.00155*glint*glint;
      paths[k+12]=glint;paths[k+14]=.58+.25*atlas[a+7];
      for(let d=0;d<3;d++){
        airAtlas[k+4+d]=atlas[a+12+d]*(through?1.16:1.08)+(.002+.002*d);
        airAtlas[k+8+d]=atlas[a+d];
      }
      airAtlas[k+11]=through?5:4;airAtlas[k+12]=u;airAtlas[k+13]=v;airAtlas[k+14]=glint;
    }
  }
  function seedEdges(uv){
    edgeRepeatSeeds.fill(-1);
    for(let e=0;e<edgeSources.length;e++){
      const edge=edgeSources[e],k=(edgeAirStart+e)*16;
      const dist=Math.hypot((airAtlas[k+12]-uv.x)*1.26357354,airAtlas[k+13]-uv.y);
      const arrival=waveArrival(Math.max(0,dist+edge.delay));
      paths[k+6]=Math.max(0,arrival-.020);
      paths[k+8]=Math.max(0,arrival-.003+.012*(edge.seed-.5));
    }
  }
  function stirEdges(uv,time){
    for(let e=0;e<edgeSources.length;e++){
      const k=(edgeAirStart+e)*16;
      if(airAtlas[k+11]!==5||(airAtlas[k+14]*29.7+pulseSerial*.371)%1>.44)continue;
      const queued=edgeRepeatSeeds[e];
      if(queued>=0&&queued<=time&&time<queued+1.35)continue;
      const d=Math.hypot((airAtlas[k+12]-uv.x)*1.26357354,airAtlas[k+13]-uv.y);
      edgeRepeatSeeds[e]=time+.045+d/.84+edgeSources[e].delay;
    }
  }
  function updateEdge(e,k,j,stage,time){
    const birth=stage-paths[k+6];
    if(birth<=0){airAtlas[k+7]=0;return;}
    const f=T.MathUtils.clamp((stage-paths[k+8])/paths[k+9],0,1);
    let along=f*(1.45-.45*f);
    const retap=time-edgeRepeatSeeds[e];
    if(edgeRepeatSeeds[e]>=0&&retap>0&&retap<1.35&&f>.84){
      const loop=Math.sin(Math.PI*retap/1.35);
      along-=.56*loop*loop*T.MathUtils.smoothstep(f,.84,1);
    }
    const leg=Math.min(3,Math.floor(4*along)),t=4*along-leg,t2=t*t,t3=t2*t;
    const a=2*t3-3*t2+1,b=t3-2*t2+t,c=1-a,d=t3-t2;
    const p=e*30+leg*3;
    for(let q=0;q<3;q++){
      const h=p+q;
      airAtlas[k+q]=centers[j+q]=a*edgeCurves[h]+b*edgeCurves[h+15]+c*edgeCurves[h+3]+d*edgeCurves[h+18];
    }
    const depth=Math.max(2,(centers[j]-origin.x)*normal.x+(centers[j+1]-origin.y)*normal.y+(centers[j+2]-origin.z)*normal.z);
    const lift=Math.sin(Math.PI*along);
    const corridor=airAtlas[k+11]===5;
    airAtlas[k+3]=depth*(paths[k+10]+(paths[k+11]-paths[k+10])*along)*(1+(corridor?-.19:.15)*lift);
    airAtlas[k+7]=T.MathUtils.smoothstep(birth,0,.015)*((corridor?-.08:.16)*lift+paths[k+14]);
    airAtlas[k+15]=along;
  }
  function seedFlight(hit,uv,again){
    let state=again?(138143+7919*pulseSerial)>>>0:41097;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    const first=again?migrantSources.length+mainSeeds:0;
    const last=again?edgeAirStart:migrantSources.length+mainSeeds;
    const fx=hit.x-origin.x,fy=hit.y-origin.y,fz=hit.z-origin.z;
    const tapDepth=T.MathUtils.clamp(fx*normal.x+fy*normal.y+fz*normal.z,1.5,140);
    const hitSlopeX=(fx*east.x+fy*east.y+fz*east.z)/tapDepth;
    const hitSlopeY=(fx*north.x+fy*north.y+fz*north.z)/tapDepth;
    const inward=Math.atan2(.48-uv.y,(.49-uv.x)*1280/1013);
    if(!again){
      airLayers.near=0;airLayers.village=0;airLayers.sky=0;
      airLayers.migrants=migrantSources.length;airLayers.seeds=mainSeeds;
    }
    for(let i=first;i<last;i++){
      const k=i*16,sown=i>=migrantSources.length;
      const a=random(),b=random(),c=random(),q=random(),glint=Math.pow(random(),2.7);
      const tier=a<(sown?.34:.23)?0:a<(sown?.76:.69)?1:2;
      const z1=tier===0?7.4+6.4*b:tier===1?29.+31.*b:75.+34.*b;
      if(!again)airLayers[tier===0?"near":tier===1?"village":"sky"]++;
      let slot,u,v,sx0,sy0,z0,sx1,sy1,bend,onset,span;
      if(sown){
        const seedAngle=random()*Math.PI*2;
        const spot=(.0012+.016*Math.pow(random(),1.7))*(again?1.2:1);
        const jx=Math.cos(seedAngle)*spot,jy=Math.sin(seedAngle)*spot;
        u=uv.x+jx/(1280/1013);v=uv.y+jy;
        slot=paintedSlot(u,v,migrantSources[i%migrantSources.length]||0);
        z0=tapDepth*(1.-.0009-.0009*random());
        sx0=hitSlopeX+2*flightHeight*jx;sy0=hitSlopeY+2*flightHeight*jy;
        // A few spreading streams are visible earlier than the erosion front.
        const channel=q<.54?0:q<.76?-1.27:q<.91?1.48:3.00;
        const heading=inward+channel+(random()-.5)*(1.04+.77*c);
        const reach=(tier===0?.54:tier===1?.39:.26)*(.095+.905*Math.sqrt(random()));
        sx1=sx0+reach*Math.cos(heading);sy1=sy0+reach*Math.sin(heading);
        bend=(random()-.5)*(.12+.22*reach);
        onset=.096*Math.pow(random(),1.65);
        span=.36+.52*random()+.15*(tier===0?1:0);
      }else{
        slot=migrantSources[i];
        const j=slot*16,ox=atlas[j]-origin.x,oy=atlas[j+1]-origin.y,oz=atlas[j+2]-origin.z;
        u=atlas[j+10];v=atlas[j+11];
        z0=Math.max(2,ox*normal.x+oy*normal.y+oz*normal.z);
        sx0=(ox*east.x+oy*east.y+oz*east.z)/z0;sy0=(ox*north.x+oy*north.y+oz*north.z)/z0;
        const du=(u-uv.x)*1280/1013,dv=v-uv.y;
        const dist=Math.hypot(du,dv),heading=Math.atan2(dv,du)+(random()-.5)*1.29;
        const reach=(.03+.17*Math.pow(random(),.82))*(tier===0?1.54:tier===1?1.19:.85);
        sx1=sx0+Math.cos(heading)*reach;sy1=sy0+Math.sin(heading)*reach;
        bend=(random()-.5)*(.075+.19*reach);
        onset=Math.max(0,waveArrival(dist)-.012+.033*random());
        span=.26+.37*random()+.10*(tier===0?1:0);
      }
      const j=slot*16;
      const ang0=sown?.00053+.00075*c:atlas[j+3]/z0;
      const ang1=(tier===0?.00125:tier===1?.00089:.00067)+
        (tier===0?.00235:tier===1?.00165:.00123)*glint;
      const dx=sx1-sx0,dy=sy1-sy0,len=Math.max(.0001,Math.hypot(dx,dy));
      paths[k]=sx0;paths[k+1]=sy0;paths[k+2]=z0;
      paths[k+3]=sx1;paths[k+4]=sy1;paths[k+5]=z1;
      paths[k+6]=-dy/len*bend;paths[k+7]=dx/len*bend;
      paths[k+8]=onset;paths[k+9]=span;paths[k+10]=ang0;paths[k+11]=ang1;
      paths[k+12]=glint;paths[k+13]=random()*6.283185;paths[k+14]=.54+.28*random();paths[k+15]=again?1:0;
      const tint=sown?1.12:1.05;
      airAtlas[k+4]=atlas[j+12]*tint+.004;airAtlas[k+5]=atlas[j+13]*tint+.007;airAtlas[k+6]=atlas[j+14]*tint+.014;
      airAtlas[k+7]=0;
      airAtlas[k+8]=origin.x+z0*(normal.x+sx0*east.x+sy0*north.x);
      airAtlas[k+9]=origin.y+z0*(normal.y+sx0*east.y+sy0*north.y);
      airAtlas[k+10]=origin.z+z0*(normal.z+sx0*east.z+sy0*north.z);
      airAtlas[k+11]=again?3:sown?2:1;
      airAtlas[k+12]=u;airAtlas[k+13]=v;airAtlas[k+14]=glint;
    }
    airDirty=true;lastFlightKey=-10;
  }
  function updateFlight(time){
    if(!readyPaths)return;
    const stage=flightProgress<1?flightProgress:1+Math.max(0,time-holdTime)/2.20;
    const pulseAge=repeatTime<0?-1:Math.max(0,time-repeatTime)/1.45;
    const key=Math.min(2.05,stage)+3*Math.min(2.55,pulseAge);
    if(!airDirty&&(key===lastFlightKey||(time>=lastFlightClock&&time-lastFlightClock<.017)))return;
    lastFlightClock=time;lastFlightKey=key;airDirty=false;
    for(let i=0,k=0,j=3*bodyCount;i<airCount;i++,k+=16,j+=3){
      if(i>=edgeAirStart){updateEdge(i-edgeAirStart,k,j,stage,time);continue;}
      const repeating=i>=migrantSources.length+mainSeeds;
      if(repeating&&(pulseAge<0||pulseAge>1.62)){airAtlas[k+7]=0;continue;}
      const age=(repeating?pulseAge:stage)-paths[k+8],span=paths[k+9];
      if(age<=0){airAtlas[k+7]=0;continue;}
      const f=Math.min(1,age/span),s=f*(2-f),arc=Math.sin(Math.PI*f);
      const z=paths[k+2]+(paths[k+5]-paths[k+2])*s;
      const sx=paths[k]+(paths[k+3]-paths[k])*s+paths[k+6]*arc;
      const sy=paths[k+1]+(paths[k+4]-paths[k+1])*s+paths[k+7]*arc+.021*Math.sin(2*Math.PI*f)*paths[k+12];
      const x=origin.x+z*(normal.x+east.x*sx+north.x*sy);
      const y=origin.y+z*(normal.y+east.y*sx+north.y*sy);
      const zz=origin.z+z*(normal.z+east.z*sx+north.z*sy);
      airAtlas[k]=centers[j]=x;airAtlas[k+1]=centers[j+1]=y;airAtlas[k+2]=centers[j+2]=zz;
      const size=paths[k+10]+(paths[k+11]-paths[k+10])*s;
      airAtlas[k+3]=z*size*(1+.37*arc);
      const birth=T.MathUtils.smoothstep(age,0,.016+.015*paths[k+12]);
      const decay=repeating?1-T.MathUtils.smoothstep(pulseAge,1.12,1.62):1;
      airAtlas[k+7]=Math.min(1,paths[k+14]+.18*arc)*birth*decay;
      airAtlas[k+15]=s;
    }
    airTexture.needsUpdate=true;lastBack.set(Infinity,Infinity,Infinity);
  }

  function sort(camera){
    const e=camera.matrixWorldInverse.elements,bx=e[2],by=e[6],bz=e[10];
    // Translation adds the same signed depth to every centre. Pure zoom and
    // translation reuse the exact order, whereas every new direction re-sorts.
    if(Math.abs(lastBack.x-bx)+Math.abs(lastBack.y-by)+Math.abs(lastBack.z-bz)<.000001)return;
    lastBack.set(bx,by,bz);
    lowStarts.fill(0);highStarts.fill(0);
    for(let i=0,j=0;i<count;i++,j+=3){
      depthFloats[i]=centers[j]*bx+centers[j+1]*by+centers[j+2]*bz;
      const bits=keys[i];
      const sortable=(bits^((bits>>31)|0x80000000))>>>0;
      keys[i]=sortable;lowStarts[sortable&65535]++;highStarts[sortable>>>16]++;
    }
    let lo=0,hi=0;
    for(let i=0;i<65536;i++){
      const lowCount=lowStarts[i],highCount=highStarts[i];
      lowStarts[i]=lo;lo+=lowCount;highStarts[i]=hi;hi+=highCount;
    }
    for(let i=0;i<count;i++)lowOrder[lowStarts[keys[i]&65535]++]=i;
    for(let i=0;i<count;i++){
      const index=lowOrder[i];order.array[highStarts[keys[index]>>>16]++]=index;
    }
    order.needsUpdate=true;
  }
  function setTransition(t,hit,time=performance.now()*.001,returning=false){
    const value=T.MathUtils.clamp(t,0,1);
    if(value<=0){
      active=false;readyPaths=false;flightProgress=0;repeatTime=-1000;group.visible=false;return;
    }
    prepare();
    const hadPaths=readyPaths;
    if(hit){relief.paintUV(hit,touchUV);uniforms.worldHit.value.copy(hit);}
    if(!readyPaths||lastTouchX!==touchUV.x||lastTouchY!==touchUV.y){
      restingDepths();seedFlight(uniforms.worldHit.value,touchUV,false);seedEdges(touchUV);
      repeatTime=-1000;readyPaths=true;
    }
    if(value>=1&&(!hadPaths||flightProgress<1))holdTime=hadPaths?time:time-3.0;
    flightProgress=value;active=true;uniforms.clock.value=time;
    uniforms.wave.value=relief.splatRadius(value);
    group.visible=uniforms.fieldOpacity.value>.0001;
  }
  function update(camera,time=performance.now()*.001){
    if(!group.visible)return;
    uniforms.clock.value=time;updateFlight(time);
    renderer.getDrawingBufferSize(viewport);
    camera.updateMatrixWorld();
    if(registrationAxis){
      eyeDirection.copy(camera.position).sub(relief.frontTarget).normalize();
      uniforms.orbitAngle.value=Math.acos(T.MathUtils.clamp(eyeDirection.dot(registrationAxis),-1,1));
      const canonicalDistance=origin.distanceTo(relief.frontTarget);
      const radialChange=Math.abs(camera.position.distanceTo(relief.frontTarget)-canonicalDistance)/canonicalDistance;
      uniforms.dollyReveal.value=T.MathUtils.smoothstep(radialChange,.044,.235)*
        (1-T.MathUtils.smoothstep(uniforms.orbitAngle.value,.09,.26));
      const yaw=Math.atan2(eyeDirection.x*registrationAxis.z-eyeDirection.z*registrationAxis.x,
        eyeDirection.x*registrationAxis.x+eyeDirection.z*registrationAxis.z);
      for(let i=0;i<captureYaws.length;i++){
        const gap=Math.acos(T.MathUtils.clamp(Math.cos(yaw-captureYaws[i]),-1,1));
        uniforms.captureWeights.value.setComponent(i,1-T.MathUtils.smoothstep(gap,.70,1.48));
      }
    }
    sort(camera);
  }
  function setOpacity(value){
    uniforms.fieldOpacity.value=T.MathUtils.clamp(value,0,1);
    group.visible=active&&uniforms.fieldOpacity.value>.0001;
  }
  function setFootprintScale(s){uniforms.footprintScale.value=T.MathUtils.clamp(s,.45,1.5);}
  function pulse(hit,time=performance.now()*.001){
    if(!active||!hit)return;
    relief.paintUV(hit,uniforms.pulseUV.value);
    uniforms.pulseStart.value=time;repeatTime=time;pulseSerial++;seedFlight(hit,uniforms.pulseUV.value,true);
    stirEdges(uniforms.pulseUV.value,time);
  }
  return {group,get count(){return sourceCount;},get grainCount(){return count;},get flightLayers(){return {...airLayers};},get edgeLayers(){return {...borderTotals};},prepare,setTransition,setOpacity,setFootprintScale,update,pulse,
    hide(){active=false;readyPaths=false;repeatTime=-1000;group.visible=false;uniforms.pulseStart.value=-1000;}};
}
