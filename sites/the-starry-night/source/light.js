/* The light field stays in the village coordinate system. Moving the camera
   changes the modelling of relief and the view into a jamb, never its paint. */
function illuminateVillage(ctx, world) {
  const {T, scene, renderer, mobile} = ctx;
  const fill = new T.HemisphereLight(0xacbff4,0x7d80a0,1.98);
  const moon = new T.DirectionalLight(0xd6e4ff,2.15);
  moon.position.set(31,46,19);
  moon.target.position.set(0,0,-3);
  scene.add(fill,moon,moon.target);
  scene.fog = new T.FogExp2(0x24344f,.0068);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  moon.castShadow=true;
  const span=36;
  Object.assign(moon.shadow.camera,{left:-span,right:span,top:35,bottom:-34,near:1,far:108});
  moon.shadow.camera.updateProjectionMatrix();
  moon.shadow.mapSize.setScalar(mobile?1024:2048);
  moon.shadow.bias=-.00015;
  moon.shadow.normalBias=.022;

  const lights=[...windowLights(T,world.group)];
  // At the two street windows the actual sill and protruding stones interrupt
  // the light. The small local shadow maps are rendered once with the moon.
  for(const side of [-1,1]){
    const glass=lights.filter(l=>l.normal.x*(-side)>.45 && Math.abs(l.point.x-side*4)<2.7 && Math.abs(l.point.z-8.4)<3.2);
    if(!glass.length)continue;
    const score=l=>l.area/(1+.18*Math.abs(l.point.z-8.4)+.27*Math.abs(l.point.x-side*4));
    const lamp=glass.reduce((a,b)=>score(a)>score(b)?a:b);
    const grazing=new T.SpotLight(0xffc378,9.0,4.4,1.15,.8,2);
    grazing.position.copy(lamp.point).addScaledVector(lamp.normal,.55);grazing.position.y+=.27;
    grazing.target.position.copy(lamp.point).addScaledVector(lamp.normal,-.09);
    grazing.target.position.y-=.72;grazing.target.position.z+=1.03;
    grazing.castShadow=true;grazing.shadow.mapSize.setScalar(mobile?256:512);
    grazing.shadow.camera.near=.08;grazing.shadow.camera.far=4.5;grazing.shadow.bias=-.0005;grazing.shadow.normalBias=.012;
    scene.add(grazing,grazing.target);
  }
  const field=bakeWindowLight(T,lights,mobile);
  const ridges=makePigmentRidges(T);
  const baseColor=new T.Color();
  world.group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const source=mesh.material;
    if(!source.isMeshBasicMaterial)return;
    const name=mesh.name.toLowerCase();
    const landscape=/valley brushwork|lane brushwork|field strokes|mountain/.test(name);
    const foliage=/olive|bough|foliage|needle|canopy|cypress/.test(name);
    const isPane=name==="hand-painted details";
    const relief=/limestone|limewash|masonry|slate|plaster|stone|oak/.test(name)&&!landscape;
    const mineral=/limestone|limewash|masonry|plaster/.test(name);
    if(!mesh.geometry.getAttribute("normal"))mesh.geometry.computeVertexNormals();
    mesh.castShadow=!landscape;
    mesh.receiveShadow=true;
    const material=new T.MeshPhongMaterial({
      color:baseColor.copy(source.color),map:source.map,vertexColors:source.vertexColors,
      side:source.side,bumpMap:relief?source.map:null,
      bumpScale:/slate/.test(name)?.025:.016,
      specular:new T.Color(/slate/.test(name)?0x424455:foliage?0x282b29:0x23242a),
      shininess:/slate/.test(name)?19:8,
      fog:source.fog,transparent:source.transparent,opacity:source.opacity,
      alphaTest:source.alphaTest,alphaMap:source.alphaMap,alphaToCoverage:source.alphaToCoverage,
      depthWrite:source.depthWrite,polygonOffset:source.polygonOffset,
      polygonOffsetFactor:source.polygonOffsetFactor,polygonOffsetUnits:source.polygonOffsetUnits
    });
    material.userData.villagePaint=true;
    material.onBeforeCompile=shader=>{
      shader.uniforms.windowField={value:field};
      if(mineral)shader.uniforms.oilRidges={value:ridges};
      shader.vertexShader="varying highp vec3 litPosition;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>", `#include <begin_vertex>
         vec4 pigmentPosition=vec4(transformed,1.0);
         #ifdef USE_INSTANCING
           pigmentPosition=instanceMatrix*pigmentPosition;
         #endif
         litPosition=(modelMatrix*pigmentPosition).xyz;`
      );
      if(relief && source.map) {
        // Recover the authored short strokes from their local average. At a
        // distance the two filter widths converge, keeping roof ridges stable.
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",
          `#include <map_fragment>
           float pigmentLod=max(0.0,log2(max(length(dFdx(vMapUv)*vec2(textureSize(map,0))),
                                            length(dFdy(vMapUv)*vec2(textureSize(map,0))))+.001));
           vec3 dryBrush=textureLod(map,vMapUv,min(8.0,pigmentLod+2.3)).rgb;
           float bristle=clamp(dot(sampledDiffuseColor.rgb-dryBrush,vec3(.28,.51,.21)),-.22,.22);
           diffuseColor.rgb*=1.0+bristle*1.1;`);
      }
      shader.fragmentShader=(mineral?"uniform sampler2D oilRidges;\n":"")+"uniform highp sampler3D windowField;\nvarying highp vec3 litPosition;\n"+shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `vec3 fieldUV=(litPosition-vec3(-32.0,-2.0,-36.0))/vec3(64.0,24.0,74.0);
         vec4 incident=texture(windowField,clamp(fieldUV,vec3(0.0),vec3(1.0)));
         vec3 localLight=incident.rgb*2.0-1.0;
         vec3 pigmentNormal=inverseTransformDirection(normal,viewMatrix);
         float facing=max(0.0,dot(pigmentNormal,localLight/(length(localLight)+.0001)));
         float warm=incident.a*(.12+1.20*facing);
         vec3 pigment=diffuseColor.rgb;
         outgoingLight += warm*(vec3(.052,.020,.005)+pigment*vec3(1.97,1.02,.35));
         ${mineral?`vec3 wn=abs(normalize(cross(dFdx(litPosition),dFdy(litPosition))));
           vec3 weight=pow(wn,vec3(3.0));weight/=max(dot(weight,vec3(1.0)),.0001);
           vec3 q=litPosition*.44;
           float winding=.16*sin(q.y*5.4+q.x*2.0+q.z*1.7)+.061*sin(q.y*9.0-q.x*3.5)+warm*.40;
           vec2 az=texture(oilRidges,vec2(q.x+winding,q.y+q.z*.23)).rg;
           vec2 ax=texture(oilRidges,vec2(q.z+.86*winding,q.y+q.x*.23)).rg;
           vec2 ay=texture(oilRidges,vec2(q.x+.17*sin(q.z*5.7),q.z)).rg;
           vec2 dab=az*weight.z+ax*weight.x+ay*weight.y-vec2(.51,.5);
           float ridge=dab.x*(1.05+.30*wn.y);
           outgoingLight*=1.0+ridge;
           outgoingLight+=max(0.0,dab.y+.34*dab.x)*mix(vec3(.012,.020,.040),vec3(.085,.048,.014),warm);
          `:''}
         ${isPane?`float lamp=smoothstep(.29,.56,pigment.r)*smoothstep(.14,.38,pigment.r-pigment.b)*smoothstep(.015,.09,pigment.r-pigment.g);
           if(lamp>.001) {
             float u=litPosition.x*.83+litPosition.z*.95, v=litPosition.y;
             float glass=sin(u*18.0+1.8*sin(v*5.0+u))+0.46*sin(u*36.3+v*2.72);
             float fold=smoothstep(-.76,.37,sin(6.4*u+.94*sin(v*1.78+u)));
             float wick=.5+.5*sin(u*3.11-v*2.27);
             vec3 glow=pigment*vec3(1.31,1.07,.77)*(.78+.22*fold+.048*glass);
             glow+=vec3(.105,.046,.009)*wick*wick;
             outgoingLight=mix(outgoingLight,glow,lamp);
           }`:''}
         #include <opaque_fragment>`
      );
    };
    material.customProgramCacheKey=()=>isPane?"lamp pigment":mineral?"mineral pigment":relief&&source.map?"relief pigment":"diffuse pigment";
    mesh.material=material;source.dispose();
  });
}

// The painters mark illuminated glass in ochre. Accumulate its triangles
// into spatially distinct panes; even two windows on one facade light locally.
function windowLights(T,root){
  const panes=new Map();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),centroid=new T.Vector3(),normal=new T.Vector3();
  root.traverse(mesh=>{
    if(!mesh.isMesh||mesh.name!=="hand-painted details")return;
    const geo=mesh.geometry, p=geo.attributes.position, colors=geo.attributes.color;
    if(!p||!colors)return;
    for(let i=0;i<p.count;i+=3){
      const r=colors.getX(i),g=colors.getY(i),blue=colors.getZ(i);
      if(r<.36||g<.17||r<g*1.10||blue>r*.40)continue;
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
      centroid.copy(a).add(b).add(c).multiplyScalar(1/3);
      if(centroid.y<.1||centroid.y>15)continue;
      normal.crossVectors(b.sub(a),c.sub(a));const area=normal.length()*.5;
      if(area<.002)continue;
      normal.normalize();if(Math.abs(normal.y)>.64)continue;
      const key=[centroid.x,centroid.y,centroid.z].map(v=>Math.round(v*1.8)).join("/");
      if(!panes.has(key))panes.set(key,{point:new T.Vector3(),normal:new T.Vector3(),area:0});
      const pane=panes.get(key);pane.area+=area;pane.point.addScaledVector(centroid,area);pane.normal.addScaledVector(normal,area);
    }
  });
  for(const pane of panes.values()){pane.point.multiplyScalar(1/pane.area);pane.normal.normalize();}
  return panes.values();
}

function bakeWindowLight(T,lights,mobile){
  const W=mobile?112:160,H=mobile?42:60,D=mobile?130:185;
  const buffer=new Float32Array(W*H*D*4);
  const dx=64/W,dy=24/H,dz=74/D;
  for(const lamp of lights){
    const {x,y,z}=lamp.point, n=lamp.normal;
    const radius=2.8;
    const x0=Math.max(0,Math.floor((x-radius+32)/dx)),x1=Math.min(W-1,Math.ceil((x+radius+32)/dx));
    const y0=Math.max(0,Math.floor((y-radius+2)/dy)),y1=Math.min(H-1,Math.ceil((y+radius+2)/dy));
    const z0=Math.max(0,Math.floor((z-radius+36)/dz)),z1=Math.min(D-1,Math.ceil((z+radius+36)/dz));
    for(let k=z0;k<=z1;k++)for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
      const px=(i+.5)*dx-32-x,py=(j+.5)*dy-2-y,pz=(k+.5)*dz-36-z;
      const forward=px*n.x+py*n.y+pz*n.z;
      const d2=px*px+py*py+pz*pz;
      if(forward<-.5||d2>radius*radius)continue;
      const falloff=Math.max(0,1-d2/(radius*radius));
      const tangentDistance=Math.max(0,d2-forward*forward);
      const alongWall=1/(1+.61*tangentDistance);
      const intensity=lamp.area*2.35*falloff*falloff*alongWall/(.35+d2)*(1+Math.max(-.7,forward/(Math.sqrt(d2)+.15)));
      const lx=.36*n.x-px,ly=.36*n.y-py,lz=.36*n.z-pz;
      const inv=intensity/(.001+Math.hypot(lx,ly,lz)),idx=4*(i+W*(j+H*k));
      buffer[idx]+=lx*inv;buffer[idx+1]+=ly*inv;buffer[idx+2]+=lz*inv;buffer[idx+3]+=intensity;
    }
  }
  const values=new Uint8Array(buffer.length);
  for(let i=0;i<buffer.length;i+=4){
    const energy=buffer[i+3];
    if(!energy){values[i]=values[i+1]=values[i+2]=128;continue;}
    const scale=127/energy;
    values[i]=128+buffer[i]*scale;values[i+1]=128+buffer[i+1]*scale;values[i+2]=128+buffer[i+2]*scale;
    values[i+3]=Math.round(255*(1-Math.exp(-energy)));
  }
  const texture=new T.Data3DTexture(values,W,H,D);
  texture.format=T.RGBAFormat;texture.type=T.UnsignedByteType;
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.unpackAlignment=1;
  texture.needsUpdate=true;return texture;
}
