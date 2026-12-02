/* Every glowing mote has a world-space birthplace and a painted home. */
function buildBurst(ctx, world, sky) {
  const T = ctx.THREE || THREE;
  const group = new T.Group();
  group.name = 'Suspended luminous particles';
  group.visible = false;
  ctx.scene.add(group);

  let state = 91765;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const compact = ctx.mobile ?? (innerWidth < 750 || navigator.hardwareConcurrency <= 4);
  const origin = { value: new T.Vector3() };
  const wave = { value: -20 };
  const progress = { value: 0 };
  const clock = { value: 0 };
  const pixelCone = { value: .0016 };
  const layerOpacity={value:1};
  const gathering = {value:0}, fromPainting={value:0};
  const sourceCut={value:1}, entry={value:0};
  const cloudOrigin={value:new T.Vector3().copy(sky.moonCenter)};
  let travel = 205;

  // Materials keep their lighting, vertex colours, texture UVs and fog. This
  // cut lives on their actual geometry, including per-instance transforms.
  const visited = new Set();
  const surfaces = [];
  let surfacesHidden = false;
  function hideSurfaces(hidden) {
    if (surfacesHidden === hidden) return;
    for (const surface of surfaces) surface.visible = !hidden;
    surfacesHidden = hidden;
  }
  function registerArt(node) {
    if (!node || node.userData.noBurst) return;
    if (node.isMesh && node.material && node.visible) {
      surfaces.push(node);
      [].concat(node.material).forEach(mat => {
        if (visited.has(mat) || mat.isShaderMaterial) return;
        visited.add(mat);
        const previous = mat.onBeforeCompile;
        const originalKey = mat.customProgramCacheKey();
        mat.onBeforeCompile = function(shader, renderer) {
          previous.call(this, shader, renderer);
          Object.assign(shader.uniforms, { burstOrigin: origin, burstWave: wave, burstP: progress, burstCut:sourceCut });
          shader.vertexShader = 'varying highp vec3 burstWorldPos;\n' + shader.vertexShader.replace(
            '#include <project_vertex>',
            `#include <project_vertex>
              vec4 brushWorld = vec4(transformed, 1.0);
              #ifdef USE_BATCHING
                brushWorld = batchingMatrix * brushWorld;
              #endif
              #ifdef USE_INSTANCING
                brushWorld = instanceMatrix * brushWorld;
              #endif
              burstWorldPos = (modelMatrix * brushWorld).xyz;
            `
          );
          shader.fragmentShader = `
            varying highp vec3 burstWorldPos;
            uniform highp vec3 burstOrigin;
            uniform highp float burstWave;
            uniform highp float burstP;
            uniform highp float burstCut;
          ` + shader.fragmentShader.replace('#include <clipping_planes_fragment>',
            `#include <clipping_planes_fragment>
             if (burstCut>.5 && burstP > 0.0001) {
               if (burstP > 0.9995) discard;
               float waveDistance = distance(burstWorldPos, burstOrigin);
               vec3 brushCell = floor(burstWorldPos * vec3(8.5,12.0,6.0));
               float raggedEdge = fract(sin(dot(brushCell,vec3(13.21,37.123,51.756))) * 2654.7);
               float bristle = sin(dot(burstWorldPos,vec3(1.3,3.7,8.0)) + sin(burstWorldPos.x));
               if (waveDistance + raggedEdge*1.8 + bristle*.8 - .7 < burstWave) discard;
             }`);
        };
        mat.customProgramCacheKey = () => originalKey + '/luminous-mote-wave-4';
        mat.needsUpdate = true;
      });
    }
    node.children.forEach(registerArt);
  }
  registerArt(world.group);
  registerArt(sky.group);

  function pickCumulative(table, value) {
    let low = 0, high = table.length - 1;
    while(low < high) {
      const mid = (low + high) >>> 1;
      if(table[mid] < value) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  const p0 = new T.Vector3(), p1 = new T.Vector3(), p2 = new T.Vector3();
  const edgeA = new T.Vector3(), edgeB = new T.Vector3();
  const matrix = new T.Matrix4(), instance = new T.Matrix4();
  const tColor = new T.Color();
  const texel = new T.Color(), uv = new T.Vector2(), textureCache = new Map();
  // Pigment follows the actual paint in a stone, roof or needle texture.
  // Cache canvas readback once; the sampler never runs in the animation loop.
  function texturePixels(map) {
    if(textureCache.has(map)) return textureCache.get(map);
    const img=map.image;
    let pixels=null;
    if(img?.data instanceof Uint8Array && img.data.length===img.width*img.height*4) {
      pixels={data:img.data,width:img.width,height:img.height};
    } else if(img?.width && img?.height && (img.getContext || img.tagName)) {
      const canvas=document.createElement('canvas');
      const scale=Math.min(1,192/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale)); canvas.height=Math.max(1,Math.round(img.height*scale));
      const context=canvas.getContext('2d',{willReadFrequently:true});
      context.drawImage(img,0,0,canvas.width,canvas.height);
      pixels=context.getImageData(0,0,canvas.width,canvas.height);
    }
    if(map.matrixAutoUpdate)map.updateMatrix();
    if(pixels)textureCache.set(map,pixels);
    return pixels;
  }
  function surfaceSamples(root, count) {
    root.updateWorldMatrix(true,true);
    const cache = new Map(), records = [], weights = [];
    let weightSum = 0;
    function collect(node) {
      if (!node.visible || node.userData.noBurst) return;
      const g = node.geometry, pos = g?.getAttribute('position');
      if (node.isMesh && pos?.count >= 3 && node.material && !node.material.isShaderMaterial) {
        let table = cache.get(g);
        if (!table) {
          const idx = g.index;
          const faces = Math.floor((idx?.count || pos.count) / 3);
          const areas = new Float64Array(faces);
          let total = 0;
          for(let i=0;i<faces;i++) {
            const j=i*3;
            p0.fromBufferAttribute(pos,idx ? idx.getX(j) : j);
            p1.fromBufferAttribute(pos,idx ? idx.getX(j+1) : j+1);
            p2.fromBufferAttribute(pos,idx ? idx.getX(j+2) : j+2);
            total += edgeA.subVectors(p1,p0).cross(edgeB.subVectors(p2,p0)).length()*0.5;
            areas[i] = total;
          }
          table={idx,pos,areas,total,vertexColor:g.getAttribute('color'),texcoord:g.getAttribute('uv')};
          cache.set(g,table);
        }
        if (table.total > 0 && (!node.isInstancedMesh || node.count > 0)) {
          matrix.copy(node.matrixWorld);
          if (node.isInstancedMesh) {
            node.getMatrixAt(0,instance);
            matrix.multiply(instance);
          }
          const e=matrix.elements;
          const sx=Math.hypot(e[0],e[1],e[2]), sy=Math.hypot(e[4],e[5],e[6]), sz=Math.hypot(e[8],e[9],e[10]);
          const size=table.total*(sx*sy+sy*sz+sz*sx)/3;
          // Capping the contribution of a landscape tile keeps windows, spires
          // and trees visible among fragments from the much larger ground.
          const weight = Math.min(380, Math.pow(Math.max(size,0.015),0.70))
                     * Math.min(95,Math.pow(node.isInstancedMesh?node.count:1,0.72));
          weightSum += weight;
          weights.push(weightSum);
          records.push({node,table});
        }
      }
      node.children.forEach(collect);
    }
    collect(root);
    const result=[];
    if(!records.length) return result;
    // A second chance on distant terrain concentrates detailed dabs in the village.
    for(let attempt=0;result.length<count && attempt<count*5;attempt++) {
      const {node,table} = records[pickCumulative(weights,random()*weightSum)];
      const {idx,pos,areas,total,vertexColor}=table;
      const face=pickCumulative(areas,random()*total);
      const j=face*3, a=idx?idx.getX(j):j,b=idx?idx.getX(j+1):j+1,c=idx?idx.getX(j+2):j+2;
      p0.fromBufferAttribute(pos,a);p1.fromBufferAttribute(pos,b);p2.fromBufferAttribute(pos,c);
      matrix.copy(node.matrixWorld);
      let instanceId=0;
      if(node.isInstancedMesh) {
        instanceId=Math.floor(random()*node.count);
        node.getMatrixAt(instanceId,instance); matrix.multiply(instance);
      }
      p0.applyMatrix4(matrix);p1.applyMatrix4(matrix);p2.applyMatrix4(matrix);
      edgeA.subVectors(p1,p0); edgeB.subVectors(p2,p0);
      let u=random(), v=random(); if(u+v>1){u=1-u;v=1-v;}
      const point=p0.clone().addScaledVector(edgeA,u).addScaledVector(edgeB,v);
      const dist=Math.hypot(point.x,point.z);
      if(dist>105 || (dist>54 && random()>.24)) continue;
      const mat=Array.isArray(node.material)
        ? node.material[node.geometry.groups.find(h=>j>=h.start && j<h.start+h.count)?.materialIndex||0]
        : node.material;
      let color=mat.color?.clone() || new T.Color(0x6d88aa);
      let deferredTexel=null;
      if(mat.map && table.texcoord) {
        const pixels=texturePixels(mat.map), texcoord=table.texcoord;
        uv.set(texcoord.getX(a)*(1-u-v)+texcoord.getX(b)*u+texcoord.getX(c)*v,
               texcoord.getY(a)*(1-u-v)+texcoord.getY(b)*u+texcoord.getY(c)*v);
        mat.map.transformUv(uv);
        if(pixels) {
          const ix=Math.min(pixels.width-1,Math.max(0,Math.floor(uv.x*pixels.width)));
          const iy=Math.min(pixels.height-1,Math.max(0,Math.floor(uv.y*pixels.height)));
          const n=(ix+iy*pixels.width)*4, rgba=pixels.data;
          if(rgba[n+3]/255 < mat.alphaTest) continue;
          color.multiply(texel.setRGB(rgba[n]/255,rgba[n+1]/255,rgba[n+2]/255,mat.map.colorSpace||T.LinearSRGBColorSpace));
        } else deferredTexel={map:mat.map,u:uv.x,v:uv.y};
      }
      if(mat.vertexColors && vertexColor) {
        tColor.setRGB(vertexColor.getX(a)*(1-u-v)+vertexColor.getX(b)*u+vertexColor.getX(c)*v,
          vertexColor.getY(a)*(1-u-v)+vertexColor.getY(b)*u+vertexColor.getY(c)*v,
          vertexColor.getZ(a)*(1-u-v)+vertexColor.getZ(b)*u+vertexColor.getZ(c)*v);
        color.multiply(tColor);
      }
      if(node.instanceColor){node.getColorAt(instanceId,tColor);color.multiply(tColor);}
      if(mat.emissive && mat.emissiveIntensity>0) color.add(tColor.copy(mat.emissive).multiplyScalar(mat.emissiveIntensity));
      // Unlit source colour on an exposed stroke still carries the cool incident sky.
      if(color.r+color.g+color.b<.05) color.add(tColor.setRGB(.008,.012,.025));
      const tangent=(edgeA.lengthSq()>edgeB.lengthSq()?edgeA:edgeB).clone().normalize();
      result.push({position:point,tangent,color,size:0.14+random()*.42,deferredTexel});
    }
    return result;
  }

  const terrestrialCount=compact?4100:6900, celestialCount=compact?6800:11500;
  const land=typeof world.sampleBrushes==='function'
    ? world.sampleBrushes(terrestrialCount)
    : surfaceSamples(world.group,terrestrialCount);
  const skyStrokes=sky.sampleBrushes(celestialCount);
  const samples=land.concat(skyStrokes);
  // Each source carries several independent grains. The first keeps the broad
  // original trajectory; two finer layers and a partial fourth fill the air
  // between the original paths while sharing their exact sampled pigments.
  const sourceCount=samples.length;
  const count=sourceCount*3+Math.ceil(sourceCount/4);
  const centers=new Float32Array(count*3), tangents=new Float32Array(count*3);
  const colors=new Float32Array(count*3), params=new Float32Array(count*4);
  const airPositions=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    const layer=Math.floor(i/sourceCount), sourceIndex=(i%sourceCount)*(layer===3?4:1);
    const sample=samples[sourceIndex];
    const p=sample.position || sample.pos || sample.origin;
    const t=sample.tangent || sample.direction || sample.dir;
    const c=sample.color, k=i*3, j=i*4;
    centers.set([p.x,p.y,p.z],k);
    tangents.set(t?[t.x,t.y,t.z]:[1,.2,0],k);
    colors.set([c.r,c.g,c.b],k);
    const celestial=sourceIndex>=land.length;
    params[j]=random();params[j+1]=random();
    params[j+2]=Math.min(celestial?3.4:.85,Math.max(celestial?.44:.14,Number(sample.size)||.48))*(.80+random()*.38);
    params[j+3]=(celestial?1:0)+(layer?2:0);
    if(layer){
      // Flattened, interleaved orbits roll through the foreground, between the
      // stars and village. Sample a volume inside each orbit, not its shell.
      const angle=random()*Math.PI*2, distance=Math.cbrt(random());
      const height=2*random()-1, horizontal=Math.sqrt(1-height*height);
      airPositions[j]=distance*horizontal*Math.cos(angle)*48;
      airPositions[j+1]=10+distance*(height*23+Math.sin(angle*2.1)*4.8);
      airPositions[j+2]=-2+distance*horizontal*Math.sin(angle)*43;
      airPositions[j+3]=layer===2?.15+.29*random():.78+.21*random();
    }
  }
  const strokeAttributes={
    aHome:new T.InstancedBufferAttribute(centers,3),
    aTangent:new T.InstancedBufferAttribute(tangents,3),
    aPigment:new T.InstancedBufferAttribute(colors,3),
    aIdentity:new T.InstancedBufferAttribute(params,4),
    aAir:new T.InstancedBufferAttribute(airPositions,4)
  };
  const paint=ctx.relief?.targets(centers,count);
  const paintLengths=paint?.sizes || Float32Array.from({length:count},(_,i)=>params[4*i+2]);
  strokeAttributes.aPaintHome=new T.InstancedBufferAttribute(paint?.positions||centers,3);
  strokeAttributes.aPaintRGB=new T.InstancedBufferAttribute(paint?.colors||colors,3);
  strokeAttributes.aPaintLength=new T.InstancedBufferAttribute(paintLengths,1);
  const dustWeights=paint?.glow||Float32Array.from({length:count},(_,i)=>i%41===0?1:0);
  strokeAttributes.aDust=new T.InstancedBufferAttribute(dustWeights,1);
  const pendingTexels=[];
  land.forEach((sample,i)=>{if(sample.deferredTexel)pendingTexels.push([i,sample.deferredTexel]);});
  function finishLoadedAlbedo(){
    // A local ground atlas can finish decoding after the rest of the geometry.
    for(let n=pendingTexels.length-1;n>=0;n--){
      const [i,t]=pendingTexels[n],pixels=texturePixels(t.map);
      if(!pixels)continue;
      const x=Math.max(0,Math.min(pixels.width-1,Math.floor(t.u*pixels.width)));
      const y=Math.max(0,Math.min(pixels.height-1,Math.floor(t.v*pixels.height)));
      const k=(y*pixels.width+x)*4,bytes=pixels.data;
      texel.setRGB(bytes[k]/255,bytes[k+1]/255,bytes[k+2]/255,t.map.colorSpace||T.LinearSRGBColorSpace);
      const sampled=land[i].color.multiply(texel);
      for(let layer=0;layer<3;layer++)sampled.toArray(colors,(i+layer*sourceCount)*3);
      if(i%4===0)sampled.toArray(colors,(3*sourceCount+i/4)*3);
      pendingTexels.splice(n,1);
      strokeAttributes.aPigment.needsUpdate=true;
    }
  }
  // Two triangles bound each spherical impostor. The fragment shader recovers
  // its curved front face and depth; the second pass adds its circular aura.
  const sphereBounds=new T.InstancedBufferGeometry();
  sphereBounds.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  sphereBounds.setIndex([0,1,2,0,2,3]);
  for(const [key,value] of Object.entries(strokeAttributes))sphereBounds.setAttribute(key,value);
  sphereBounds.instanceCount=count;
  // Once the painting is assembled only its floating dust contributes light.
  // Reuse the same two draw calls with a compact subset of their attributes.
  const dustIds=[];
  for(let i=0;i<count;i++)if(dustWeights[i]>0)dustIds.push(i);
  const dustBounds=new T.InstancedBufferGeometry();
  dustBounds.setAttribute('position',sphereBounds.getAttribute('position'));
  dustBounds.setIndex(sphereBounds.index);
  for(const [name,attribute] of Object.entries(strokeAttributes)){
    const width=attribute.itemSize, values=new Float32Array(dustIds.length*width);
    for(let i=0;i<dustIds.length;i++){
      const offset=dustIds[i]*width;
      for(let k=0;k<width;k++)values[i*width+k]=attribute.array[offset+k];
    }
    dustBounds.setAttribute(name,new T.InstancedBufferAttribute(values,width));
  }
  dustBounds.instanceCount=dustIds.length;

  const vertexShader=`
    uniform vec3 burstOrigin,cloudOrigin,overlook;
    uniform float burstWave,burstTime,gathering,fromPainting,entry,pixelCone,halo,layerOpacity;
    attribute vec3 aHome,aTangent,aPigment,aPaintHome,aPaintRGB;
    attribute float aPaintLength,aDust;
    attribute vec4 aIdentity,aAir;
    varying vec2 uvDisc;
    varying vec3 pigment;
    varying vec4 optics,depth;
    const float pi=3.14159265;
    vec3 safeUnit(vec3 v){return v*inversesqrt(max(.000001,dot(v,v)));}
    vec3 stableUnit(vec3 v,vec3 fallback){
      float lengthSq=dot(v,v);
      return lengthSq>.000001?v*inversesqrt(lengthSq):fallback;
    }
    void main(){
      float seed=aIdentity.x, q=aIdentity.y, sky=mod(aIdentity.w,2.), fine=step(1.5,aIdentity.w);
      vec3 source=mix(aHome,aPaintHome,fromPainting);
      float wavefront=burstWave-distance(source,burstOrigin);
      float scatter=mix(smoothstep(-2.7,23.0,wavefront),smoothstep(-.65,3.5,wavefront),fromPainting);
      float appeared=mix(smoothstep(-4.0,2.4,wavefront),1.,fromPainting);
      float warm=smoothstep(.025,.25,aPigment.r-.79*aPigment.b);
      float gilded=smoothstep(.038,.28,aPigment.r-.77*aPigment.b);
      float goldSource=sky*gilded*(1.-smoothstep(8.,25.,distance(aHome,cloudOrigin)));
      vec3 tangent=stableUnit(aTangent,vec3(1.,0.,0.));
      vec3 pivot=vec3(0.,5.,0.);
      vec3 radial=aHome-pivot;
      vec3 drift=vec3(sin(6.283*seed+2.1*q),0.,cos(6.283*seed+2.1*q));
      vec3 flutter=vec3(sin(burstTime*.36+seed*33.),sin(burstTime*.38+q*44.),cos(burstTime*.29+q*23.));
      float angle=scatter*(sin(aHome.z*.059-aHome.x*.028+.7)*.25+(seed-.5)*mix(.95,.32,sky));
      float cs=cos(angle), sn=sin(angle);
      vec3 turn=vec3(radial.x*cs-radial.z*sn,radial.y,radial.x*sn+radial.z*cs);
      turn*=1.-sky*scatter*(.09+.55*q);
      vec3 release=stableUnit(aHome-cloudOrigin,vec3(0.,1.,0.))*(1.6+4.5*q)+tangent*(1.6+1.8*seed);
      release+=drift*mix(4.25,7.2,sky)*(.25+q)+vec3(0.,mix(1.3+5.8*seed,.9+4.*seed,sky),0.);
      vec3 centre=pivot+turn+scatter*(release+flutter*mix(.31,.8,sky))+drift*sin(pi*scatter)*(1.8+2.7*seed);

      // Populate the middle of the cloud as well as its distant shell. A walk
      // between these clusters has parallax even when the stars are behind us.
      float interior=smoothstep(.69,.94,seed)*sky*scatter;
      vec3 closeBand=pivot+vec3(radial.x*.22+drift.x*4.,3.+radial.y*.19+sin(6.28*q)*4.,radial.z*.20+drift.z*7.);
      centre=mix(centre,closeBand+flutter*.45,interior*.84);

      // Independent beads travel along a curling route from the halo. Their
      // separation, varying depth and size are visible all along the route.
      float peel=pow(q,.92)*scatter*.97;
      vec3 exitPoint=vec3(-2.,6.4,7.);
      vec3 envelope=mix(aHome,exitPoint,peel)+vec3(sin(peel*7.6)*14.,sin(peel*pi)*8.2+sin(peel*7.6)*2.7,sin(peel*4.8)*7.8);
      float lunar=goldSource*smoothstep(.11,.8,scatter)*smoothstep(.08,.44,seed);
      centre=mix(centre,envelope+(drift*3.6+flutter*.6)*scatter,lunar);
      centre=mix(centre,aAir.xyz+flutter*.46,aAir.w*smoothstep(.05,1.,scatter));

      float atSource=fromPainting*(1.-scatter);
      centre=mix(centre,aPaintHome,atSource);
      float stagger=.065*q;
      float settle=smoothstep(stagger,.91+stagger,gathering);
      vec3 delta=aPaintHome-centre;
      float spin=(q-.5)*mix(1.94,.62,sky)*scatter;
      vec3 dir=stableUnit(tangent*cos(spin)+drift*sin(spin)+vec3(0.,.13*scatter,0.),tangent);
      vec3 flowDir=stableUnit(exitPoint-aHome+vec3(cos(peel*7.6)*106.4,
          cos(peel*pi)*25.76+cos(peel*7.6)*20.52,cos(peel*4.8)*37.44),dir);
      dir=stableUnit(mix(dir,flowDir*sign(dot(flowDir,dir)+.0001),lunar*.92),dir);
      vec3 homeTurn=stableUnit(cross(delta,dir),drift);
      centre+=delta*settle+homeTurn*sin(pi*settle)*min(2.6,length(delta)*.055)*(seed-.5)*2.;
      float atRest=1.-(1.-atSource)*(1.-settle);
      if(atRest>.99999)centre=aPaintHome;
      appeared=max(appeared,smoothstep(.015,.14,gathering));

      // A small amount of dust remains in the cypress/village depth layers.
      // It becomes easier to see from oblique angles and lifts as we enter.
      float dust=clamp(aDust,0.,1.);
      vec3 front=safeUnit(overlook-aPaintHome);
      vec3 eye=safeUnit(cameraPosition-aPaintHome);
      float oblique=smoothstep(.002,.32,1.-dot(eye,front));
      centre+=entry*(drift*2.+vec3(0.,1.6+2.4*q,0.))*(.35+.65*dust);
      vec3 vCentre=(viewMatrix*vec4(centre,1.)).xyz;
      float z=-vCentre.z;
      float px=max(.0001,pixelCone*z);
      float visibility=smoothstep(.45,1.35,z)*appeared*(1.-smoothstep(.03,1.,entry));
      float hero=smoothstep(.86,.998,seed);
      float starSize=mix(.032+.070*pow(q,1.8),.070+.078*pow(q,1.5)+.019*aIdentity.z,sky);
      float sphereR=starSize*(.55+.38*seed+.95*hero)*mix(1.,.48+.29*q,fine);
      float airR=max(sphereR,px*(.36+.25*hero+.13*warm)*mix(1.,.86,fine));
      // Passing a mote at arm's length should feel like walking through dust:
      // its angular size opens naturally and its light feathers out at the lens.
      visibility*=mix(1.-smoothstep(.012,.04,airR/max(.01,z)),1.,atRest);
      float restR=max((.04+.12*dust+.055*dust*oblique)*aPaintLength,
                      px*(.22+dust*(.42+.24*oblique)));
      float radius=mix(airR,restR,atRest);
      // Pigment still occupies the returning particles before its matching
      // paint appears on the stone, tree or sky behind it.
      float landing=smoothstep(.37,.73,gathering)*(1.-smoothstep(.87,.996,gathering));
      radius=max(radius,aPaintLength*(.43+.10*seed)*landing);
      float luminous=(.34+.43*sqrt(clamp(dot(aPigment,vec3(.2126,.7152,.0722)),0.,1.))+.20*hero)
                       *(.62+.38*smoothstep(.12,.90,seed));
      float glimmer=1.+.065*sin(burstTime*(.46+.21*q)+seed*31.);
      float restAlpha=dust*(.16+.60*oblique);
      // Keep the pigment body legible through its arc. Its light dies first;
      // the core is absorbed only as it reaches the registered paint surface.
      float deposit=smoothstep(.66,.998,atRest);
      float alpha=visibility*mix(mix(1.,.78+.14*seed,fine),restAlpha,deposit);
      alpha=max(alpha,visibility*landing*(.78+.18*seed));
      alpha*=layerOpacity;
      float energy=luminous*glimmer*mix(1.,dust*(.28+.52*oblique),atRest);
      float aura=radius+mix(1.,.69,fine)*min(16.*px,max(px*(1.15+1.55*hero+.92*warm),radius*(1.9+2.10*hero+.75*warm)));
      float extent=mix(radius,aura,halo);
      vec3 point=vCentre+vec3(position.xy*extent,0.);
      gl_Position=projectionMatrix*vec4(point,1.);
      if(alpha<.007 || z<.01 || (halo>.5 && energy*alpha<.007))gl_Position=vec4(2.,2.,2.,1.);
      uvDisc=position.xy;
      optics=vec4(alpha,energy,atRest,seed);
      depth=vec4(vCentre.z,radius,projectionMatrix[2][2],projectionMatrix[3][2]);
      pigment=mix(aPigment,aPaintRGB,atRest);
    }`;
  const fragmentShader=`
    uniform float halo;
    varying vec2 uvDisc;
    varying vec3 pigment;
    varying vec4 optics,depth;
    void main(){
      float r2=dot(uvDisc,uvDisc);
      if(r2>1.)discard;
      float warm=smoothstep(.023,.24,pigment.r-pigment.b*.77);
      float lightness=sqrt(clamp(dot(pigment,vec3(.2126,.7152,.0722)),0.,1.));
      vec3 blue=mix(vec3(.034,.112,.48),vec3(.36,.60,.91),lightness);
      vec3 amber=mix(vec3(.96,.27,.019),vec3(1.,.68,.20),lightness);
      vec3 emission=mix(blue,amber,warm);
      float alpha=optics.x,energy=optics.y;
      if(halo>.5) {
        // Gaussian falloff is circular in both screen axes, from every camera.
        float profile=exp(-4.65*r2)*(1.-smoothstep(.62,1.,r2));
        float strength=alpha*energy*profile*(.49+.18*smoothstep(.82,.99,optics.w));
        if(strength<.002)discard;
        gl_FragColor=vec4(emission,strength);
        gl_FragDepth=gl_FragCoord.z;
      } else {
        float nz=sqrt(max(0.,1.-r2));
        vec3 normal=vec3(uvDisc,nz);
        vec3 light=normalize(mat3(viewMatrix)*vec3(-.45,.81,.37));
        float lambert=max(0.,dot(normal,light));
      float hot=exp(-8.6*dot(uvDisc-vec2(-.13,.16),uvDisc-vec2(-.13,.16)));
        float edge=1.-smoothstep(.70,1.,r2);
        vec3 pearl=mix(vec3(.48,.72,1.),vec3(1.,.86,.48),warm);
        vec3 bead=pigment*(.52+.43*lambert+.19*nz)+emission*energy*(.26+.34*nz)+pearl*energy*(.095+.74*hot);
        vec3 body=mix(bead,mix(pigment,bead,energy),optics.z);
        gl_FragColor=vec4(body,alpha*(.62+.38*edge));
        float eyeZ=depth.x+nz*depth.y;
        gl_FragDepth=clamp(.5+.5*(depth.z*eyeZ+depth.w)/(-eyeZ),0.,1.);
      }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const commonUniforms={burstOrigin:origin,cloudOrigin,burstWave:wave,burstTime:clock,
    gathering,fromPainting,entry,pixelCone,layerOpacity,overlook:{value:(ctx.relief?.frontPosition||ctx.overview).clone()}};
  for(const halo of [false,true]){
    const material=new T.ShaderMaterial({
      vertexShader,fragmentShader,uniforms:{...commonUniforms,halo:{value:halo?1:0}},
      transparent:true,depthWrite:!halo,depthTest:true,
      blending:halo?T.AdditiveBlending:T.NormalBlending,toneMapped:false
    });
    const mesh=new T.Mesh(sphereBounds,material);
    mesh.name=halo?'Particle halos':'Spherical particle cores';
    mesh.frustumCulled=false;mesh.renderOrder=halo?6:5;group.add(mesh);
  }
  function updateClock(timeSeconds) {
    clock.value=timeSeconds;
    const height=ctx.renderer?.domElement?.height || innerHeight;
    pixelCone.value=2*Math.tan((ctx.camera?.fov||56)*Math.PI/360)/Math.max(1,height);
  }
  function useDustOnly(dustOnly){
    const geometry=dustOnly?dustBounds:sphereBounds;
    if(group.children[0].geometry===geometry)return;
    for(const mesh of group.children)mesh.geometry=geometry;
  }
  function reset(){
    layerOpacity.value=1;
    progress.value=0;wave.value=-20;gathering.value=0;fromPainting.value=0;group.visible=false;
    sourceCut.value=1;entry.value=0;
    useDustOnly(false);
    hideSurfaces(false);
  }
  function start(hitPoint){
    reset();
    origin.value.copy(hitPoint);
    cloudOrigin.value.copy(hitPoint);
    finishLoadedAlbedo();
    let maxDistance=0;
    for(let i=0;i<count;i+=3) {
      const k=i*3;
      maxDistance=Math.max(maxDistance,Math.hypot(centers[k]-hitPoint.x,centers[k+1]-hitPoint.y,centers[k+2]-hitPoint.z));
    }
    travel=Math.min(330,Math.max(65,maxDistance))+28;
  }
  function startPainting(hitPoint){
    fromPainting.value=1;gathering.value=0;
    sourceCut.value=0;entry.value=0;
    origin.value.copy(hitPoint);
    progress.value=0;wave.value=-.45;group.visible=true;
    useDustOnly(true);
    hideSurfaces(false);
  }
  function setProgress(p,timeSeconds){
    const value=Math.max(0,Math.min(1,p));
    progress.value=value;
    gathering.value=0;
    entry.value=0;sourceCut.value=fromPainting.value?0:1;
    if(value<.0001 && !fromPainting.value) { reset();return; }
    useDustOnly(fromPainting.value && value<.0001);
    updateClock(timeSeconds);
    wave.value=fromPainting.value?(ctx.relief?.waveRadius?.(value)??(-.45+190*value)):(-4.1+(travel+4.1)*value);
    group.visible=true;
    hideSurfaces(!fromPainting.value && value>.9995);
  }
  function gather(amount,timeSeconds){
    group.visible=true;
    gathering.value=Math.max(0,Math.min(1,amount));
    useDustOnly(gathering.value>=.9995);
    sourceCut.value=0;entry.value=0;
    hideSurfaces(false);
    updateClock(timeSeconds);
  }
  function enter(amount,timeSeconds){
    gathering.value=1;sourceCut.value=0;
    entry.value=Math.max(0,Math.min(1,amount));
    group.visible=entry.value<.9995;
    useDustOnly(true);
    hideSurfaces(false);
    updateClock(timeSeconds);
  }
  return {start,startPainting,setProgress,gather,enter,reset,group,count,setOpacity(value){layerOpacity.value=value;},
    showPaintingSurfaces(visible){hideSurfaces(!visible);}
  };
}


