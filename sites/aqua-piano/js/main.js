
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
    import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
    import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
    import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
    import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
    import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
    import { parseMidi } from '../vendor/midi-parser.js';
    import { NOTE_NAMES as noteNames, SAMPLE_PCS as samplePcs, WHITE_PCS as whitePcs, ZONE_BASES, ZONE_HIGHS } from './config.js';
    import { radialTexture } from './textures.js';
    import { createRenderer } from './renderer.js';
    import { WINTER_PRELUDE as winterPrelude } from './poem.js';
    import { computeCameraLayout } from './layout.js';
    import { BACKDROP_VERTEX, BACKDROP_FRAGMENT } from './decor.js';

    // === 基础与设备规格 ===
    const stage = document.getElementById('stage');
    const isMobile = matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = createRenderer(stage, isMobile);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x243554);
    scene.fog = new THREE.FogExp2(0x765d92, 0.012);
    const camera = new THREE.PerspectiveCamera(isMobile ? 46 : 34, innerWidth / innerHeight, 0.1, 180);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 10;
    controls.maxDistance = isMobile ? 75 : 36;
    controls.minPolarAngle = Math.PI * 0.20;
    controls.maxPolarAngle = Math.PI * 0.43;
    controls.minAzimuthAngle = -0.42;
    controls.maxAzimuthAngle = 0.42;
    controls.rotateSpeed = 0.42;
    controls.zoomSpeed = 0.65;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.22;
    room.dispose();
    pmrem.dispose();

    // === 灯光 ===
    scene.add(new THREE.HemisphereLight(0x9aa7df, 0x1b3f4a, 0.78));
    const keyLight = new THREE.DirectionalLight(0xffd6a3, 1.72);
    keyLight.position.set(-7, 9, 4);
    keyLight.castShadow = !isMobile;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.left = -13; keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 7; keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xb18cff, 1.55);
    rimLight.position.set(6, 5, -8);
    scene.add(rimLight);
    const fillLight = new THREE.PointLight(0x5db6af, 9, 22, 2);
    fillLight.position.set(0, 3.2, -3.5);
    scene.add(fillLight);
    const noteLight = new THREE.PointLight(0x8fd8d1, 0, 7, 2);
    scene.add(noteLight);

    // === 背景 ===
    const backdrop = new THREE.Mesh(
      new THREE.SphereGeometry(80, 40, 24),
      new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime: { value: 0 } }, vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT })
    );
    scene.add(backdrop);

    const haloTexture = radialTexture('rgba(232,187,127,.34)', 'rgba(118,93,146,0)');
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, transparent: true, opacity: .18, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(-7, 3.1, -11); halo.scale.set(20, 11, 1); scene.add(halo);

    const starCount = isMobile ? 110 : 240;
    const starPos = new Float32Array(starCount * 3);
    for (let i=0;i<starCount;i++) {
      starPos[i*3]=(Math.random()-.5)*42; starPos[i*3+1]=1.5+Math.random()*16; starPos[i*3+2]=-7-Math.random()*25;
    }
    const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos,3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color:0xe7d9ff, size:.027, transparent:true, opacity:.38, depthWrite:false, blending:THREE.AdditiveBlending }));
    scene.add(stars);

    // 极淡的背景光带
    for (let n=0;n<2;n++) {
      const pts=[];
      for (let i=0;i<=90;i++) {
        const t=i/90, x=(t-.5)*(n?15:12), y=1.2+Math.sin(t*Math.PI)*(n?4.5:3.4)+n*.5, z=-6.5-n*1.2+Math.sin(t*Math.PI*2)*.5;
        pts.push(new THREE.Vector3(x,y,z));
      }
      const curve=new THREE.CatmullRomCurve3(pts);
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(120)), new THREE.LineBasicMaterial({ color:n?0xb18cff:0x5db6af, transparent:true, opacity:n?.06:.10, blending:THREE.AdditiveBlending, depthWrite:false }));
      scene.add(line);
    }

    // === 琴体与 49 枚独立琴键（C3–C7）===
    const KEY_W=.72, KEY_STEP=.755, WHITE_DEPTH=2.28, KEY_Y=.55;
    const WHITE_KEY_COUNT=29, WHITE_CENTER=(WHITE_KEY_COUNT-1)/2, KEYBOARD_WIDTH=WHITE_KEY_COUNT*KEY_STEP;
    const keyboard = new THREE.Group(); scene.add(keyboard);
    const graphite = new THREE.MeshPhysicalMaterial({ color:0x1b2638, metalness:.82, roughness:.25, clearcoat:.55, clearcoatRoughness:.22 });
    const graphiteDark = new THREE.MeshStandardMaterial({ color:0x101827, metalness:.7, roughness:.32 });
    const graphiteTop = new THREE.MeshPhysicalMaterial({ color:0x2a3550, metalness:.72, roughness:.28, clearcoat:.4 });
    const warmTrim = new THREE.MeshStandardMaterial({ color:0xe8bb7f, emissive:0x6b4522, emissiveIntensity:.75, metalness:.55, roughness:.24 });

    function rounded(w,h,d,r,mat,x,y,z,parent=keyboard) {
      const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,r),mat); m.position.set(x,y,z); m.castShadow=!isMobile; m.receiveShadow=true; parent.add(m); return m;
    }
    rounded(KEYBOARD_WIDTH+.52,.38,3.28,.14,graphite,0,.24,-.02);
    rounded(KEYBOARD_WIDTH+.18,.16,3.02,.08,graphiteTop,0,.45,-.03);
    rounded(KEYBOARD_WIDTH+.26,.34,.30,.08,graphiteDark,0,.61,-1.55);
    rounded(.28,.46,3.12,.08,graphite,-KEYBOARD_WIDTH/2-.26,.58,-.02);
    rounded(.28,.46,3.12,.08,graphite,KEYBOARD_WIDTH/2+.26,.58,-.02);
    rounded(KEYBOARD_WIDTH+.15,.028,.035,.01,warmTrim,0,.405,1.56);
    rounded(.025,.025,2.7,.008,warmTrim,-KEYBOARD_WIDTH/2-.405,.60,-.02);
    rounded(.025,.025,2.7,.008,warmTrim,KEYBOARD_WIDTH/2+.405,.60,-.02);

    const whiteGeo = new RoundedBoxGeometry(KEY_W,.20,WHITE_DEPTH,3,.035);
    const blackGeo = new RoundedBoxGeometry(.44,.31,1.28,3,.035);
    const keyMeshes=[], keysByMidi=new Map(), whiteXByMidi=new Map();
    const whiteMatBase = new THREE.MeshPhysicalMaterial({ color:0xf3e7d8, metalness:.04, roughness:.27, clearcoat:.65, clearcoatRoughness:.18, emissive:0x3a2d32, emissiveIntensity:0 });
    const blackMatBase = new THREE.MeshPhysicalMaterial({ color:0x070b10, metalness:.32, roughness:.19, clearcoat:1, clearcoatRoughness:.12, emissive:0x2d2140, emissiveIntensity:0 });
    const dimKeyColor = new THREE.Color(0x4a4358);
    const noteDefs=[];
    const sampleNameForMidi=midi=>samplePcs[midi%12]+(Math.floor(midi/12)-1);

    function addKey(midi, white, index) {
      const mat=(white?whiteMatBase:blackMatBase).clone();
      const mesh=new THREE.Mesh(white?whiteGeo:blackGeo,mat);
      if (white) mesh.position.set((index-WHITE_CENTER)*KEY_STEP, KEY_Y, .12);
      else mesh.position.set((index+.5-WHITE_CENTER)*KEY_STEP, KEY_Y+.205, -.43);
      mesh.castShadow=!isMobile; mesh.receiveShadow=true;
      mesh.userData={ midi, white, baseY:mesh.position.y, press:0, target:0, sample:sampleNameForMidi(midi), glow:0, baseColor:mat.color.clone(), dim:1 };
      keyboard.add(mesh); keyMeshes.push(mesh); keysByMidi.set(midi,mesh); noteDefs.push(mesh.userData);
      if(white) whiteXByMidi.set(midi,mesh.position.x);
      return mesh;
    }
    let whiteIndex=0;
    for(let midi=48;midi<=96;midi++){
      const white=whitePcs.has(midi%12);
      if(white){ addKey(midi,true,whiteIndex); whiteIndex++; }
      else addKey(midi,false,whiteIndex-1);
    }

    // 键面上的 C 定位灯与当前音区细亮边
    const cDotMat=new THREE.MeshBasicMaterial({ color:0xffd7a3, transparent:true, opacity:.72 });
    [0,7,14,21,28].forEach(i=>{
      const dot=new THREE.Mesh(new THREE.CircleGeometry(.022,16),cDotMat);
      dot.rotation.x=-Math.PI/2; dot.position.set((i-WHITE_CENTER)*KEY_STEP,KEY_Y+.102,1.02); keyboard.add(dot);
    });
    const zoneMarker=new THREE.Mesh(new THREE.BoxGeometry(1,.035,.06),new THREE.MeshBasicMaterial({color:0xffd7a3,transparent:true,opacity:.9}));
    zoneMarker.position.set(0,.59,1.62); keyboard.add(zoneMarker);
    function updateZoneMarker(){
      const base=ZONE_BASES[activeOctave],high=Math.min(base+12,96),xa=whiteXByMidi.get(base),xb=whiteXByMidi.get(high);
      zoneMarker.scale.x=xb-xa+KEY_W; zoneMarker.position.x=(xa+xb)/2;
    }

    // === 悬浮液态玻璃五线谱 ===
    const staffCanvas=document.createElement('canvas'); staffCanvas.width=2048; staffCanvas.height=512;
    const staffCtx=staffCanvas.getContext('2d');
    const staffTexture=new THREE.CanvasTexture(staffCanvas); staffTexture.colorSpace=THREE.SRGBColorSpace; staffTexture.anisotropy=4; staffTexture.generateMipmaps=false; staffTexture.minFilter=THREE.LinearFilter; staffTexture.magFilter=THREE.LinearFilter;
    const staffGroup=new THREE.Group(); staffGroup.position.set(0,4.55,-.55); scene.add(staffGroup);
    function roundedPanelShape(w,h,r){
      const s=new THREE.Shape(),x=-w/2,y=-h/2;
      s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r);
      s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r);
      s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y); return s;
    }
    const staffGlassGeo=new THREE.ExtrudeGeometry(roundedPanelShape(KEYBOARD_WIDTH+.42,4.78,.30),{depth:.10,bevelEnabled:true,bevelSegments:4,steps:1,bevelSize:.035,bevelThickness:.025,curveSegments:16}); staffGlassGeo.center();
    const staffGlass=new THREE.Mesh(
      staffGlassGeo,
      new THREE.MeshPhysicalMaterial({color:0xbfe8f5,metalness:0,roughness:.08,transmission:.62,thickness:.16,ior:1.31,transparent:true,opacity:.42,clearcoat:1,clearcoatRoughness:.04,depthWrite:false})
    );
    staffGlass.renderOrder=8; staffGroup.add(staffGlass);
    const staffPlaneGeo=new THREE.ShapeGeometry(roundedPanelShape(KEYBOARD_WIDTH+.22,4.58,.26),24);
    const staffPos=staffPlaneGeo.attributes.position,staffUv=staffPlaneGeo.attributes.uv;
    for(let i=0;i<staffPos.count;i++) staffUv.setXY(i,(staffPos.getX(i)+(KEYBOARD_WIDTH+.22)/2)/(KEYBOARD_WIDTH+.22),(staffPos.getY(i)+4.58/2)/4.58);
    const staffPlane=new THREE.Mesh(
      staffPlaneGeo,
      new THREE.MeshBasicMaterial({map:staffTexture,transparent:true,alphaTest:.22,depthWrite:true,toneMapped:false})
    );
    staffPlane.position.z=.09; staffPlane.renderOrder=9; staffGroup.add(staffPlane);
    staffGroup.traverse(o=>o.layers.set(1)); camera.layers.enable(1);
    const staffState={rangeStart:48,rangeEnd:96,lastMidi:null,history:[],jumpStart:-100,baseY:4.55};
    const diatonicPcs=[0,0,1,1,2,3,3,4,4,5,5,6];
    function staffY(midi,clef){
      const diatonic=Math.floor(midi/12)*7+diatonicPcs[midi%12],bottom=clef==='bass'?18:30;
      return 310-(diatonic-bottom)*10;
    }
    function staffX(midi){
      const t=THREE.MathUtils.clamp((midi-staffState.rangeStart)/Math.max(1,staffState.rangeEnd-staffState.rangeStart),0,1);
      return 170+t*1708;
    }
    function drawStaffClef(clef){
      staffCtx.save(); staffCtx.fillStyle='rgba(2,3,6,.98)'; staffCtx.textAlign='center'; staffCtx.textBaseline='middle';
      staffCtx.font=`${clef==='bass'?126:156}px "Segoe UI Symbol","Noto Music",serif`;
      staffCtx.fillText(clef==='bass'?'𝄢':'𝄞',104,clef==='bass'?232:230);
      staffCtx.font='600 18px Inter, sans-serif'; staffCtx.fillStyle='rgba(10,12,20,.42)'; staffCtx.fillText(clef==='bass'?'BASS':'TREBLE',104,366);
      staffCtx.restore();
    }
    function drawLedgerLines(x,y){
      const ns=staffGroup.scale.x<.5?2.8:innerWidth<=760?2.0:1.2;
      staffCtx.strokeStyle='rgba(2,3,6,.96)'; staffCtx.lineWidth=4*ns; staffCtx.lineCap='round';
      if(y>310){ for(let ly=320;ly<=y+2;ly+=10){ staffCtx.beginPath(); staffCtx.moveTo(x-34*ns,ly); staffCtx.lineTo(x+34*ns,ly); staffCtx.stroke(); } }
      else if(y<150){ for(let ly=140;ly>=y-2;ly-=10){ staffCtx.beginPath(); staffCtx.moveTo(x-34*ns,ly); staffCtx.lineTo(x+34*ns,ly); staffCtx.stroke(); } }
    }
    function drawStaffNote(midi,x,alpha=1,current=false){
      const ns=staffGroup.scale.x<.5?2.8:innerWidth<=760?2.0:1.2;
      const clef=midi<60?'bass':'treble',y=staffY(midi,clef); drawLedgerLines(x,y);
      staffCtx.save(); staffCtx.globalAlpha=alpha; staffCtx.fillStyle='#020306'; staffCtx.strokeStyle='#020306'; staffCtx.lineWidth=6*ns; staffCtx.lineCap='round';
      staffCtx.beginPath(); staffCtx.ellipse(x,y,22*ns,13*ns,-.32,0,Math.PI*2); staffCtx.fill();
      const stemUp=y>230,sx=stemUp?x+17*ns:x-17*ns,sy=y-(stemUp?96*ns:-96*ns);
      staffCtx.beginPath(); staffCtx.moveTo(sx,y); staffCtx.lineTo(sx,sy); staffCtx.stroke();
      if(current){
        staffCtx.font=`700 ${30*ns}px Inter, sans-serif`; staffCtx.textAlign='left'; staffCtx.textBaseline='middle';
        staffCtx.fillText(`${noteNames[midi%12]}${Math.floor(midi/12)-1}`,x+34*ns,y+2);
        staffCtx.strokeStyle='rgba(232,187,127,.78)'; staffCtx.lineWidth=2*ns;
        staffCtx.beginPath(); staffCtx.arc(x,y,28*ns,0,Math.PI*2); staffCtx.stroke();
      }
      staffCtx.restore();
    }
    function drawStaff(){
      const ctx=staffCtx,w=staffCanvas.width,h=staffCanvas.height; ctx.clearRect(0,0,w,h);
      const glassGradient=ctx.createLinearGradient(0,0,0,h); glassGradient.addColorStop(0,'rgba(238,250,255,.12)'); glassGradient.addColorStop(.42,'rgba(210,240,255,.035)'); glassGradient.addColorStop(1,'rgba(150,205,240,.065)');
      ctx.fillStyle=glassGradient; ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='rgba(2,3,6,1)'; ctx.lineWidth=staffGroup.scale.x<.5?28:innerWidth<=760?14:6; ctx.lineCap='round';
      for(let i=0;i<5;i++){ const y=150+i*40; ctx.beginPath(); ctx.moveTo(150,y); ctx.lineTo(1930,y); ctx.stroke(); }
      ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(150,150); ctx.lineTo(150,310); ctx.moveTo(1922,150); ctx.lineTo(1922,310); ctx.moveTo(1930,150); ctx.lineTo(1930,310); ctx.stroke();
      drawStaffClef(staffState.lastMidi!=null&&staffState.lastMidi<60?'bass':'treble');
      staffState.history.forEach((midi,i)=>drawStaffNote(midi,staffX(midi),.12+i*.035,false));
      if(staffState.lastMidi!=null) drawStaffNote(staffState.lastMidi,staffX(staffState.lastMidi),1,true);
      staffTexture.needsUpdate=true;
    }
    function showStaffNote(midi){
      if(midi<48||midi>96) return;
      const clefChanged=staffState.lastMidi!=null&&(staffState.lastMidi<60)!==(midi<60);
      if(clefChanged) staffState.history=[];
      if(staffState.lastMidi!=null&&staffState.lastMidi!==midi) staffState.history.push(staffState.lastMidi);
      staffState.history=staffState.history.slice(-6); staffState.lastMidi=midi; staffState.jumpStart=elapsed; drawStaff();
    }
    drawStaff();

    // === 实时平面反射 ===
    const reflectionRT = new THREE.WebGLRenderTarget(isMobile?512:1024, isMobile?256:512, { type:THREE.HalfFloatType, depthBuffer:true });
    const mirrorCamera = camera.clone(); mirrorCamera.layers.disable(1);
    const textureMatrix = new THREE.Matrix4();
    const mirrorTarget = new THREE.Vector3();
    const camDirection = new THREE.Vector3();

    // === 水面：环境波 + 多源涟漪 + 反射扰动 ===
    const MAX_RIPPLES=isMobile?6:8;
    const waterUniforms={
      uTime:{value:0}, uReflection:{value:reflectionRT.texture}, uTextureMatrix:{value:textureMatrix},
      uRippleCenters:{value:Array.from({length:MAX_RIPPLES},()=>new THREE.Vector2(999,999))},
      uRippleColors:{value:Array.from({length:MAX_RIPPLES},()=>new THREE.Color(0x5db6af))},
      uRippleStart:{value:new Float32Array(MAX_RIPPLES).fill(-100)}
    };
    const waterMat=new THREE.ShaderMaterial({
      uniforms:waterUniforms, defines:{RIPPLE_COUNT:MAX_RIPPLES},
      vertexShader:`
        uniform float uTime; uniform vec2 uRippleCenters[RIPPLE_COUNT]; uniform float uRippleStart[RIPPLE_COUNT];
        uniform mat4 uTextureMatrix;
        varying vec3 vWorld; varying vec3 vNormalW; varying vec4 vMirror;
        void main(){
          vec3 p=position; vec2 grad=vec2(0.0);
          float h=sin(p.x*.52+uTime*.34)*.016+sin(p.z*.78-uTime*.27)*.012+sin((p.x+p.z)*1.65+uTime*.42)*.005;
          grad+=vec2(cos(p.x*.52+uTime*.34)*.0083,cos(p.z*.78-uTime*.27)*.0094);
          for(int i=0;i<RIPPLE_COUNT;i++){
            float age=uTime-uRippleStart[i];
            if(age>0.0 && age<5.5){
              vec2 delta=p.xz-uRippleCenters[i]; float d=length(delta)+.0001; float front=age*1.55; float q=d-front;
              float env=exp(-q*q*4.2)*exp(-age*.72);
              h+=sin(q*12.5)*env*.032;
              grad+=normalize(delta)*cos(q*12.5)*env*.40;
              float front2=age*1.55-.30; float q2=d-front2;
              h+=sin(q2*15.0)*exp(-q2*q2*6.0)*exp(-age*.95)*.012;
            }
          }
          p.y+=h; vec4 world=modelMatrix*vec4(p,1.0); vWorld=world.xyz;
          vNormalW=normalize(vec3(-grad.x,1.0,-grad.y)); vMirror=uTextureMatrix*world;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform float uTime; uniform sampler2D uReflection; uniform vec2 uRippleCenters[RIPPLE_COUNT]; uniform vec3 uRippleColors[RIPPLE_COUNT]; uniform float uRippleStart[RIPPLE_COUNT];
        varying vec3 vWorld; varying vec3 vNormalW; varying vec4 vMirror;
        void main(){
          vec3 n=normalize(vNormalW); vec3 viewDir=normalize(cameraPosition-vWorld);
          float fresnel=pow(1.0-max(dot(viewDir,n),0.0),3.0);
          vec2 uv=vMirror.xy/vMirror.w;
          float fine=sin(vWorld.x*5.2+uTime*.5)*sin(vWorld.z*4.4-uTime*.4);
          uv+=n.xz*.012+vec2(fine*.00045,-fine*.00032);
          vec3 reflected=texture2D(uReflection,clamp(uv,vec2(.002),vec2(.998))).rgb*.74;
          vec3 deep=vec3(.018,.070,.105); vec3 shallow=vec3(.060,.190,.205);
          float depthTint=smoothstep(-12.0,10.0,vWorld.z);
          vec3 base=mix(deep,shallow,depthTint*.55);
          vec3 col=mix(base,reflected,.46+fresnel*.30);
          vec3 lightDir=normalize(vec3(-.55,.85,.35)); vec3 halfV=normalize(lightDir+viewDir);
          float spec=pow(max(dot(n,halfV),0.0),150.0); col+=vec3(.95,.68,.38)*spec*.78;
          vec3 ringTint=vec3(0.0);
          for(int i=0;i<RIPPLE_COUNT;i++){
            float age=uTime-uRippleStart[i]; if(age>0.0 && age<5.0){
              float d=length(vWorld.xz-uRippleCenters[i]); float q=d-age*1.55;
              float r1=exp(-q*q*95.0)*exp(-age*.85);
              float q2=d-(age*1.55-.30); float r2=exp(-q2*q2*120.0)*exp(-age*1.1)*.45;
              ringTint+=uRippleColors[i]*(r1+r2);
            }
          }
          col+=ringTint*.34;
          float glint=pow(max(0.0,sin(vWorld.x*2.3+vWorld.z*3.1+uTime*.35)),18.0)*.025;
          col+=vec3(.45,.72,.70)*glint;
          float contact=(1.0-smoothstep(10.8,11.8,abs(vWorld.x)))*(1.0-smoothstep(1.35,2.05,abs(vWorld.z+.05)));
          col*=1.0-contact*.32;
          float dist=length(cameraPosition-vWorld); float fog=1.0-exp(-dist*dist*.00012);
          col=mix(col,vec3(.16,.12,.22),fog);
          gl_FragColor=vec4(col,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const waterGeo=new THREE.PlaneGeometry(180,180,isMobile?48:96,isMobile?48:96); waterGeo.rotateX(-Math.PI/2);
    const waterGeoLow=new THREE.PlaneGeometry(180,180,28,28); waterGeoLow.rotateX(-Math.PI/2);
    const water=new THREE.Mesh(waterGeo,waterMat); water.position.y=0; scene.add(water);

    const shadowTex=radialTexture('rgba(0,0,0,.72)','rgba(0,0,0,0)');
    const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(KEYBOARD_WIDTH+3,6),new THREE.MeshBasicMaterial({ map:shadowTex,transparent:true,opacity:.55,depthWrite:false }));
    contactShadow.rotation.x=-Math.PI/2; contactShadow.position.set(0,.012,-.05); scene.add(contactShadow);

    // === 单键流光：S 形丝绸主带 + 错峰细丝 + 路径星尘 ===
    const texLoader=new THREE.TextureLoader();
    let atlasTexture, sparkTexture, trailTexture;
    const glowPool=[];
    const GLOW_COUNT=isMobile?12:16;
    let glowCursor=0, rippleCursor=0, particleCursor=0;

    function ribbonGeometry(curve,width,segments=160){
      const positions=[],uvs=[],indices=[];
      for(let i=0;i<=segments;i++){
        const t=i/segments,p=curve.getPoint(t),tangent=curve.getTangent(t).normalize();
        const side=new THREE.Vector3(-tangent.y,tangent.x,0).normalize();
        const profile=.012+Math.pow(Math.sin(Math.PI*t),.8)*width*(.55+.45*Math.sin(Math.PI*t));
        for(const s of [-1,1]){ const v=p.clone().addScaledVector(side,profile*s); positions.push(v.x,v.y,v.z); uvs.push(s===-1?0:1,t); }
        if(i<segments){ const a=i*2; indices.push(a,a+1,a+2,a+1,a+3,a+2); }
      }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2)); g.setIndex(indices); g.computeBoundingSphere(); return g;
    }
    function ribbonMaterial(seed,opacity){
      return new THREE.ShaderMaterial({
        uniforms:{ uTime:{value:0},uProgress:{value:0},uDissolve:{value:0},uOpacity:{value:0},uSeed:{value:seed},uStyle:{value:0} },
        transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,blending:THREE.AdditiveBlending,
        vertexShader:`
          uniform float uTime; uniform float uSeed; uniform float uStyle; varying vec2 vUv;
          void main(){ vUv=uv; vec3 p=position; float amp=mix(.006,.014,step(.5,uStyle)); p.z+=sin(uv.y*9.0+uTime*2.2+uSeed)*amp*uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
        fragmentShader:`
          uniform float uTime; uniform float uProgress; uniform float uDissolve; uniform float uOpacity; uniform float uSeed; uniform float uStyle; varying vec2 vUv;
          void main(){
            float across=vUv.x, along=vUv.y;
            float edge=smoothstep(.10,.30,across)*(1.0-smoothstep(.70,.90,across));
            float core=exp(-pow((across-.5)*8.0,2.0));
            float filament=pow(.5+.5*sin(across*34.0+sin(along*13.0+uSeed)*2.4+uTime*.35),10.0);
            float reveal=1.0-smoothstep(uProgress,uProgress+.12,along);
            float dissolve=smoothstep(uDissolve-.16,uDissolve,along);
            float head=exp(-pow((along-uProgress)*32.0,2.0));
            float pulse=.92+.08*sin(along*18.0-uTime*5.0+uSeed);
            vec3 ice=vec3(.95,.55,.20),silver=vec3(1.0,.90,.70),violet=vec3(.62,.32,.10);
            if(uStyle>.5&&uStyle<1.5){ ice=vec3(.05,.58,.52); silver=vec3(.82,.96,1.0); violet=vec3(.20,.42,.78); }
            else if(uStyle>1.5&&uStyle<2.5){ ice=vec3(.48,.30,.86); silver=vec3(1.0,.86,.95); violet=vec3(.78,.52,.92); }
            else if(uStyle>2.5){ ice=vec3(.92,.82,.62); silver=vec3(1.0,.99,.92); violet=vec3(.95,.68,.32); }
            vec3 col=mix(ice,silver,core); col=mix(col,violet,smoothstep(.76,1.0,across)*.20);
            float alpha=edge*(.060+core*.23+filament*.07+head*.09)*reveal*dissolve*uOpacity*pulse;
            col*=.80+core*.70+head*.30;
            gl_FragColor=vec4(col,alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
    }

    const V=(x,y,z)=>new THREE.Vector3(x,y,z);
    function branchFrom(curve,ox,oz,phase,scale=.96){
      const pts=[]; for(let i=0;i<=8;i++){ const t=i/8*scale,p=curve.getPoint(t); p.x+=ox*Math.sin(t*Math.PI)+Math.sin(t*7+phase)*.07; p.z+=oz*Math.sin(t*Math.PI); pts.push(p); }
      return new THREE.CatmullRomCurve3(pts);
    }
    function nonCrossingCurve(curve){
      let lastY=-1;
      const points=curve.points.map(p=>{ lastY=Math.max(lastY+.06,p.y); return V(p.x,lastY,0); });
      return new THREE.CatmullRomCurve3(points);
    }
    function parallelCurve(curve,offset){
      return new THREE.CatmullRomCurve3(curve.points.map(p=>V(p.x+offset,p.y,0)));
    }
    function fitCurveToLane(curve,halfWidth){
      const maxX=Math.max(...curve.points.map(p=>Math.abs(p.x))),limit=Math.max(.02,.34-halfWidth);
      const k=Math.min(1,limit/Math.max(.01,maxX));
      return new THREE.CatmullRomCurve3(curve.points.map(p=>V(p.x*k,p.y,0)));
    }
    function makeVariant(name,a,b,offsets,widths,scale,duration,tint,rootColor){
      const main=fitCurveToLane(nonCrossingCurve(a),widths[0]*.36),secondary=parallelCurve(main,.10);
      return {name,mainCurve:main,scale,laneScale:1,duration,tint,rootColor,specs:[
        {geometry:ribbonGeometry(main,widths[0]*.72),opacity:.88,delay:0,speed:1},
        {geometry:ribbonGeometry(secondary,widths[1]*.72),opacity:.48,delay:.06,speed:.92}
      ]};
    }
    const bassA=new THREE.CatmullRomCurve3([V(0,0,0),V(-.34,.28,.04),V(-.88,.72,.14),V(-1.22,1.38,.18),V(-1.06,2.18,.10),V(-.46,2.72,.02),V(.20,2.66,0),V(.74,2.06,.06),V(.86,1.36,.12)]);
    const bassB=new THREE.CatmullRomCurve3([V(0,0,0),V(.30,.24,.02),V(.76,.66,.10),V(1.04,1.28,.16),V(.88,2.04,.08),V(.34,2.50,0),V(-.24,2.44,-.02),V(-.70,1.84,.04),V(-.78,1.20,.10)]);
    const silkA=new THREE.CatmullRomCurve3([V(0,0,0),V(-.08,.35,.02),V(.12,.85,-.02),V(.48,1.35,-.08),V(.62,1.95,-.14),V(.28,2.55,-.12),V(-.28,3.1,-.06),V(-.62,3.65,0),V(-.38,4.05,.04)]);
    const silkB=new THREE.CatmullRomCurve3([V(0,0,0),V(.10,.30,.01),V(-.12,.80,.03),V(-.50,1.30,-.02),V(-.72,1.90,-.10),V(-.45,2.50,-.12),V(.10,3.05,-.05),V(.55,3.55,0),V(.25,3.92,.05)]);
    const spiralA=new THREE.CatmullRomCurve3([V(0,0,0),V(-.35,.30,.20),V(-.75,.70,.35),V(-.55,1.10,.45),V(0,1.45,.35),V(.55,1.80,.10),V(.45,2.20,-.20),V(-.10,2.55,-.35),V(-.60,2.90,-.20),V(-.55,3.30,.10),V(-.10,3.70,.30),V(.35,4.10,.10)]);
    const spiralB=new THREE.CatmullRomCurve3([V(0,0,0),V(.32,.28,.14),V(.68,.68,.30),V(.48,1.08,.42),V(-.08,1.42,.30),V(-.58,1.78,.05),V(-.42,2.18,-.24),V(.12,2.53,-.38),V(.62,2.88,-.18),V(.50,3.28,.12),V(.08,3.68,.32),V(-.30,4.02,.12)]);
    const cometA=new THREE.CatmullRomCurve3([V(0,0,0),V(.10,.30,.02),V(.42,.72,-.02),V(.78,1.22,-.08),V(.96,1.78,-.14),V(.74,2.32,-.10),V(.26,2.78,-.02),V(-.24,3.08,.04)]);
    const cometB=new THREE.CatmullRomCurve3([V(0,0,0),V(.04,.26,.01),V(.24,.62,.02),V(.48,1.06,-.02),V(.60,1.56,-.08),V(.46,2.04,-.06),V(.14,2.46,-.02),V(-.18,2.72,.02)]);
    const waveA=new THREE.CatmullRomCurve3([V(0,0,0),V(-.55,.35,.08),V(-.95,.95,.18),V(-.45,1.55,.12),V(.35,1.95,.02),V(.95,2.55,-.08),V(.35,3.05,-.12),V(-.55,3.35,-.04)]);
    const waveB=new THREE.CatmullRomCurve3([V(0,0,0),V(.50,.30,.04),V(.88,.90,.14),V(.40,1.50,.10),V(-.38,1.90,.02),V(-.90,2.48,-.06),V(-.30,2.98,-.10),V(.52,3.28,-.02)]);
    const bloomA=new THREE.CatmullRomCurve3([V(0,0,0),V(-.38,.30,.06),V(-.92,.78,.16),V(-1.18,1.42,.12),V(-.72,2.02,.02),V(.10,2.28,0),V(.82,1.92,.04),V(1.02,1.30,.10),V(.55,.82,.14)]);
    const bloomB=new THREE.CatmullRomCurve3([V(0,0,0),V(.34,.26,.03),V(.82,.72,.12),V(1.08,1.34,.08),V(.64,1.94,0),V(-.16,2.18,-.02),V(-.86,1.84,.04),V(-1.04,1.22,.10),V(-.50,.76,.14)]);
    const fanA=new THREE.CatmullRomCurve3([V(0,0,0),V(-.22,.46,.02),V(-.78,1.10,-.04),V(-1.38,1.92,-.10),V(-1.72,2.82,-.06),V(-1.52,3.52,0),V(-.86,3.98,.04)]);
    const fanB=new THREE.CatmullRomCurve3([V(0,0,0),V(.22,.46,.02),V(.78,1.10,-.04),V(1.38,1.92,-.10),V(1.72,2.82,-.06),V(1.52,3.52,0),V(.86,3.98,.04)]);
    const shardA=new THREE.CatmullRomCurve3([V(0,0,0),V(.18,.42,.04),V(.58,.92,.12),V(.30,1.48,.18),V(.82,2.02,.08),V(.52,2.58,-.04),V(.12,2.92,-.10)]);
    const shardB=new THREE.CatmullRomCurve3([V(0,0,0),V(-.14,.36,.02),V(-.48,.84,.10),V(-.22,1.40,.16),V(-.70,1.94,.06),V(-.42,2.48,-.06),V(.06,2.80,-.12)]);
    const glowVariants=[
      makeVariant('bass-rings',bassA,bassB,[[-.28,.06],[.30,-.04],[-.12,.10],[.16,-.08]],[.62,.46],[1.06,1.0],1.80,0xe8bb7f,0xffe6bd),
      makeVariant('bass-waves',waveA,waveB,[[-.46,.08],[.42,-.06],[-.20,.12],[.24,-.10]],[.48,.34],[1.04,.96],1.62,0xd9a86f,0xffe2b8),
      makeVariant('bass-bloom',bloomA,bloomB,[[-.34,.04],[.36,-.04],[-.16,.08],[.18,-.06]],[.56,.40],[1.10,1.02],1.72,0xf0c98d,0xfff0cf),
      makeVariant('silk',silkA,silkB,[[-.85,.04],[.85,-.04],[-.42,.10],[.48,-.08]],[.36,.25],[1,1],1.25,0x5db6af,0xe8fbff),
      makeVariant('silk-wide',silkA,silkB,[[-1.02,.08],[.98,-.06],[-.55,.14],[.60,-.12]],[.48,.32],[1.12,.94],1.38,0x79d6c7,0xf0fffb),
      makeVariant('mid-fan',fanA,fanB,[[-.30,.02],[.32,-.02],[-.14,.08],[.16,-.06]],[.34,.24],[.96,1.02],1.30,0x8fd8d1,0xe8fff9),
      makeVariant('spiral',spiralA,spiralB,[[-.42,.18],[.44,-.16],[-.24,.28],[.26,-.24]],[.24,.16],[.92,1.06],1.18,0xc4a5ff,0xffe7f2),
      makeVariant('helix',spiralA,spiralB,[[-.58,.22],[.52,-.18],[-.30,.34],[.34,-.28]],[.20,.13],[.78,1.14],1.10,0xb9c8ff,0xf4f1ff),
      makeVariant('high-fan',fanA,fanB,[[-.38,.04],[.40,-.04],[-.18,.10],[.20,-.08]],[.22,.15],[.88,1.10],1.08,0xd7b5ef,0xffeaf8),
      makeVariant('comet',cometA,cometB,[[-.24,.03],[.28,-.03],[-.10,.06],[.14,-.05]],[.28,.18],[.82,1.02],1.20,0xffdca8,0xffffff),
      makeVariant('shards',shardA,shardB,[[-.20,.02],[.22,-.02],[-.08,.06],[.10,-.04]],[.18,.12],[.92,.94],.98,0xffe6b8,0xffffff),
      makeVariant('sparks',cometA,cometB,[[-.16,.02],[.18,-.02],[-.06,.04],[.08,-.03]],[.14,.09],[.70,1.12],.86,0xfff0cd,0xffffff)
    ];
    const styleForMidi=midi=>midi<60?0:midi<72?1:midi<84?2:3;
    const variantPatterns=[[0,1,2],[3,4,5],[6,7,8],[9,10,11]];
    const variantIndexForMidi=midi=>variantPatterns[styleForMidi(midi)][(midi*5+Math.floor(midi/12))%3];

    for(let i=0;i<GLOW_COUNT;i++){
      const group=new THREE.Group(); group.visible=false; scene.add(group);
      const ribbons=glowVariants[0].specs.map((spec,j)=>{
        const mat=ribbonMaterial(Math.random()*10,spec.opacity);
        const mesh=new THREE.Mesh(spec.geometry,mat); mesh.renderOrder=3; group.add(mesh);
        return {mesh,baseOpacity:spec.opacity,delay:spec.delay,speed:spec.speed};
      });
      const rootFlash=new THREE.Sprite(new THREE.SpriteMaterial({map:null,color:0xe8fbff,transparent:true,opacity:0,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending}));
      rootFlash.position.set(0,.28,0); rootFlash.scale.set(.22,.22,1); rootFlash.renderOrder=5; group.add(rootFlash);
      const haze=new THREE.Sprite(new THREE.SpriteMaterial({map:null,color:0x77cfff,transparent:true,opacity:0,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending}));
      haze.center.set(.5,.12037037037); haze.scale.set(.82,1.05,1); haze.renderOrder=2; group.add(haze);
      glowPool.push({group,ribbons,rootFlash,haze,active:false,start:-100,midi:60,style:0,variant:glowVariants[0],worldCurve:null});
    }

    const particleCount=isMobile?100:180;
    const particles=[];
    for(let i=0;i<particleCount;i++){
      const mat=new THREE.SpriteMaterial({map:sparkTexture||null,color:0x9fe8ff,transparent:true,opacity:0,depthTest:true,depthWrite:false,blending:THREE.AdditiveBlending});
      const s=new THREE.Sprite(mat); s.visible=false; s.renderOrder=4; scene.add(s);
      particles.push({sprite:s,active:false,life:0,maxLife:1,delay:0,vel:new THREE.Vector3(),spin:0,seed:0,kind:0,path:null,pathT:0,pathSpeed:0});
    }

    function setAtlasFrame(sprite,frame){
      const col=frame%6,row=Math.floor(frame/6);
      sprite.material.map.repeat.set(1/6,1/4); sprite.material.map.offset.set(col/6,1-(row+1)/4);
    }
    function spawnGlow(midi,time){
      const key=keysByMidi.get(midi),fx=glowPool[glowCursor++%glowPool.length],style=styleForMidi(midi),variantIndex=variantIndexForMidi(midi),variant=glowVariants[variantIndex];
      fx.active=true; fx.start=time; fx.midi=midi; fx.style=style; fx.variantIndex=variantIndex; fx.variant=variant; fx.group.visible=true;
      const edge=THREE.MathUtils.clamp(key.position.x/(KEYBOARD_WIDTH/2),-1,1);
      fx.baseX=key.position.x; fx.driftSeed=Math.random()*Math.PI*2; fx.drift=0;
      fx.group.position.set(key.position.x,.47,-2.25);
      fx.group.rotation.set(0,0,edge*.02+(Math.random()-.5)*.01);
      const s=.92+Math.random()*.16,vs=variant.scale;
      fx.group.scale.set(s*Math.min(1,vs[0]),(isMobile?1.0+s*.10:s)*vs[1]*1.45,1); fx.group.updateMatrixWorld(true);
      fx.worldCurve=new THREE.CatmullRomCurve3(variant.mainCurve.points.map(p=>p.clone().applyMatrix4(fx.group.matrixWorld)));
      fx.ribbons.forEach((r,i)=>{
        const spec=variant.specs[i]; r.mesh.geometry=spec.geometry; r.baseOpacity=spec.opacity*(style===0?1.9:style===1?1.25:style===3?2.3:1); r.delay=spec.delay; r.speed=spec.speed;
        const u=r.mesh.material.uniforms; u.uSeed.value=Math.random()*10; u.uStyle.value=style; u.uProgress.value=0; u.uDissolve.value=0; u.uOpacity.value=0;
      });
      fx.rootFlash.material.color.set(variant.rootColor); fx.rootFlash.material.opacity=1; fx.rootFlash.scale.set(.06,.06,1);
      fx.haze.material.color.set(variant.tint); fx.haze.material.opacity=.06; if(fx.haze.material.map) setAtlasFrame(fx.haze,0);
      noteLight.position.set(key.position.x,1.15,-1.5); noteLight.color.set(variant.tint); noteLight.intensity=4;
      return fx;
    }
    function spawnParticles(midi,time,fx){
      const key=keysByMidi.get(midi),style=fx?.style||0,variant=fx?.variant||glowVariants[variantIndexForMidi(midi)];
      const base=[26,20,20,60][style],amount=Math.round((isMobile?base*.55:base)*(reducedMotion?.55:1)*(qualityLevel===2?.7:1));
      for(let i=0;i<amount;i++){
        const p=particles[particleCursor++%particles.length],kind=i%5===0?1:0;
        p.active=true; p.life=0; p.maxLife=style===3?.75+Math.random()*.55:1.05+Math.random()*.70; p.kind=kind; p.path=null; p.delay=0;
        p.spin=(Math.random()-.5)*3.2; p.seed=Math.random()*100;
        p.sprite.material.map=kind?trailTexture:sparkTexture;
        p.sprite.material.color.set(kind?variant.tint:(i%3===0?0xffffff:variant.tint));
        p.sprite.material.rotation=(Math.random()-.5)*.65;
        if(fx&&fx.worldCurve&&i<amount*(style===3?.72:.60)){
          p.path=fx.worldCurve; p.fx=fx; p.pathT=Math.random()*.06; p.pathSpeed=.72+Math.random()*.58; p.delay=.04+Math.random()*.36;
          p.sprite.position.copy(p.path.getPoint(p.pathT)); if(p.fx) p.sprite.position.y+=p.fx.drift||0; p.sprite.visible=false;
        }else{
          const angle=Math.random()*Math.PI*2,radial=.10+Math.random()*.26;
          p.sprite.visible=true; p.sprite.position.set(key.position.x+(Math.random()-.5)*.14,.56+Math.random()*.10,-2.36+(Math.random()-.5)*.10);
          const spread=style===0?.48:style===3?.30:.38,lift=style===0?.72:style===3?2.25:1;
          p.vel.set(Math.cos(angle)*radial*spread,(1.2+Math.random()*1.8)*lift,Math.sin(angle)*radial*.50);
        }
        const size=(kind?.065+Math.random()*.045:.022+Math.random()*.042)*(style===3?2.35:style===0?1.25:1);
        p.sprite.scale.set(size,kind?size*4.6:size,1); p.sprite.material.opacity=1;
      }
    }
    function addRipple(midi,time){
      const key=keysByMidi.get(midi); const i=rippleCursor++%MAX_RIPPLES;
      waterUniforms.uRippleCenters.value[i].set(key.position.x,1.27);
      waterUniforms.uRippleColors.value[i].set(glowVariants[variantIndexForMidi(midi)].tint);
      waterUniforms.uRippleStart.value[i]=time;
    }

    // === Web Audio 钢琴 ===
    class PianoAudio {
      constructor(){
        this.ctx=new (window.AudioContext||window.webkitAudioContext)({ latencyHint:'interactive' });
        this.master=this.ctx.createGain(); this.master.gain.value=.68;
        this.comp=this.ctx.createDynamicsCompressor(); this.comp.threshold.value=-18; this.comp.knee.value=18; this.comp.ratio.value=3; this.comp.attack.value=.004; this.comp.release.value=.25;
        this.master.connect(this.comp); this.comp.connect(this.ctx.destination);
        this.mediaDest=this.ctx.createMediaStreamDestination(); this.comp.connect(this.mediaDest);
        this.buffers=new Map(); this.voices=new Map(); this.loaded=0; this.failed=0; this.muted=false;
      }
      async preload(){
        await Promise.all(noteDefs.map(async d=>{
          try {
            const r=await fetch(`assets/audio/${d.sample}.mp3`); if(!r.ok) throw new Error(r.status);
            const b=await this.ctx.decodeAudioData(await r.arrayBuffer()); this.buffers.set(d.midi,b); this.loaded++;
          } catch(e) { this.failed++; console.warn('sample load failed',d.sample,e); }
          const pct=Math.round((this.loaded+this.failed)/noteDefs.length*100);
          document.getElementById('loaderBar').style.width=`${Math.max(8,pct)}%`;
        }));
        const el=document.getElementById('audioStatus'); el.classList.add('ready');
        document.getElementById('audioStatusText').textContent=this.failed?`音色 ${this.loaded}/${noteDefs.length} 就绪`:'声音已就绪';
      }
      async ensure(){ if(this.ctx.state!=='running') await this.ctx.resume(); }
      setVolume(v){ this.master.gain.setTargetAtTime(this.muted?0:v,this.ctx.currentTime,.03); }
      setMuted(m){ this.muted=m; this.setVolume(Number(document.getElementById('volume').value)/100); }
      noteOn(midi,velocity=.85){
        const now=this.ctx.currentTime; const old=this.voices.get(midi); if(old) this.releaseVoice(old,true);
        const buffer=this.buffers.get(midi);
        if(!buffer){ this.fallback(midi,velocity); return; }
        const src=this.ctx.createBufferSource(); src.buffer=buffer;
        const gain=this.ctx.createGain(); const level=velocity*.62;
        gain.gain.setValueAtTime(.0001,now); gain.gain.exponentialRampToValueAtTime(level,now+.008);
        gain.gain.exponentialRampToValueAtTime(level*.48,now+.28); gain.gain.exponentialRampToValueAtTime(level*.22,now+2.2);
        src.connect(gain); gain.connect(this.master); src.start(now); src.stop(now+7);
        this.voices.set(midi,{src,gain,released:false});
      }
      noteOff(midi){ const v=this.voices.get(midi); if(v) this.releaseVoice(v,false); }
      releaseVoice(v,fast){
        if(!v||v.released) return; v.released=true; const now=this.ctx.currentTime;
        v.gain.gain.cancelAndHoldAtTime(now); v.gain.gain.setTargetAtTime(.0001,now,fast?.012:.16);
        try{ v.src.stop(now+(fast?.08:.9)); }catch(e){}
      }
      fallback(midi,velocity){
        const now=this.ctx.currentTime,f=440*Math.pow(2,(midi-69)/12);
        const o1=this.ctx.createOscillator(),o2=this.ctx.createOscillator(),g=this.ctx.createGain();
        o1.type='triangle';o2.type='sine';o1.frequency.value=f;o2.frequency.value=f*2.003;
        g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(velocity*.18,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+1.8);
        o1.connect(g);o2.connect(g);g.connect(this.master);o1.start();o2.start();o1.stop(now+1.9);o2.stop(now+1.9);
      }
    }
    const audio=new PianoAudio();
    const audioReady=audio.preload();

    // === 输入、按键状态与反馈 ===
    const holders=new Map();
    const pointerNotes=new Map();
    const keyboardNotes=new Map();
    const raycaster=new THREE.Raycaster();
    const pointer=new THREE.Vector2();
    const recordState={recording:false,starting:false,events:[],start:0,nextId:1,active:new Map()};
    const playbackState={playing:false,run:0,timers:[],held:new Map()};
    const importedScore={name:'',events:[]};
    const midiState={access:null,held:new Map(),devices:[]};
    const videoState={recorder:null,stream:null,videoTrack:null,sourceCanvas:null,sourceCtx:null,chunks:[],blobUrl:null,filename:'',mime:'',session:0,frames:0,supported:typeof MediaRecorder!=='undefined'&&typeof renderer.domElement.captureStream==='function'};
    const recordBtn=document.getElementById('recordBtn'),playbackBtn=document.getElementById('playbackBtn'),downloadBtn=document.getElementById('downloadBtn'),recordLabel=document.getElementById('recordLabel');
    const midiBtn=document.getElementById('midiBtn'),midiLabel=document.getElementById('midiLabel'),importBtn=document.getElementById('importBtn'),scoreInput=document.getElementById('scoreInput');
    let elapsed=0, activeOctave=1, hasPlayed=false, lastNote=60;
    const noteReadout=document.getElementById('noteReadout');
    const gestureHint=document.getElementById('gestureHint');
    const landscapeHint=document.getElementById('landscapeHint');
    let landscapeHintDismissed=false,landscapeHintTimer=0;
    function dismissLandscapeHint(){
      landscapeHintDismissed=true; clearTimeout(landscapeHintTimer);
      landscapeHint.classList.remove('show'); landscapeHint.classList.add('is-hidden'); landscapeHint.setAttribute('aria-hidden','true');
    }
    document.getElementById('closeLandscapeHint').addEventListener('click',dismissLandscapeHint);
    addEventListener('pointerdown',e=>{ if(!e.target.closest('#landscapeHint')) dismissLandscapeHint(); },{capture:true,once:true});

    function pickKey(e){
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
      raycaster.setFromCamera(pointer,camera);
      const hits=raycaster.intersectObjects(keyMeshes,false);
      return hits.length?hits[0].object.userData.midi:null;
    }
    function noteOn(midi,source,velocity=.85,withAudio=true){
      if(midi==null) return;
      if(!holders.has(midi)) holders.set(midi,new Set());
      if(holders.get(midi).has(source)) return;
      holders.get(midi).add(source);
      if(!source.startsWith('auto-')) autoState.userInteracted=true;
      if(recordState.recording&&!source.startsWith('auto-')&&!source.startsWith('play-')){
        const id=recordState.nextId++; recordState.active.set(source,{midi,id});
        recordState.events.push({type:'on',midi,time:performance.now()-recordState.start,velocity,id});
      }
      const key=keysByMidi.get(midi); key.userData.target=1; key.userData.glow=1; renderer.shadowMap.needsUpdate=true;
      if(withAudio) audio.ensure().then(()=>audio.noteOn(midi,velocity));
      const fx=spawnGlow(midi,elapsed); spawnParticles(midi,elapsed,fx); addRipple(midi,elapsed);
      lastNote=midi; updateReadout(midi); showStaffNote(midi);
      if(!hasPlayed){ hasPlayed=true; if(!autoState.playing) gestureHint.classList.add('hidden'); }
    }
    function noteOff(midi,source,withAudio=true){
      if(midi==null||!holders.has(midi)) return;
      holders.get(midi).delete(source);
      if(recordState.recording&&!source.startsWith('auto-')&&!source.startsWith('play-')){
        const active=recordState.active.get(source);
        if(active){ recordState.events.push({type:'off',midi,time:performance.now()-recordState.start,id:active.id}); recordState.active.delete(source); }
      }
      if(holders.get(midi).size===0){ holders.delete(midi); keysByMidi.get(midi).userData.target=0; renderer.shadowMap.needsUpdate=true; if(withAudio) audio.noteOff(midi); }
    }
    function updateReadout(midi){
      const name=`${noteNames[midi%12]}${Math.floor(midi/12)-1}`;
      document.getElementById('noteName').textContent=name;
      document.getElementById('noteFreq').textContent=`${(440*Math.pow(2,(midi-69)/12)).toFixed(2)} Hz`;
      noteReadout.classList.remove('idle');
      document.getElementById('wavePath').setAttribute('d',`M0 8 Q7 ${8-(midi%5)*1.2} 14 8 T28 8 T42 8 T56 8 T70 8 T84 8 T98 8 T112 8`);
    }
    const autoState={playing:false,pending:false,userInteracted:false,run:0,held:new Map(),timers:[]};
    const autoPrompt=document.getElementById('autoPrompt');
    function showAutoPrompt(){ autoState.pending=true; autoPrompt.classList.add('show'); }
    function hideAutoPrompt(){ autoState.pending=false; autoPrompt.classList.remove('show'); }
    function stopTwinkle(){
      autoState.run++; autoState.playing=false;
      for(const t of autoState.timers) clearTimeout(t); autoState.timers=[];
      for(const [source,midi] of autoState.held) noteOff(midi,source);
      autoState.held.clear();
    }
    async function startWinterPrelude(){
      if(autoState.playing) return;
      stopTwinkle(); hideAutoPrompt(); autoState.playing=true; const run=++autoState.run;
      if(activeOctave!==1) setOctave(1);
      gestureHint.textContent='自动演奏 · 冬夜钟声'; gestureHint.classList.remove('hidden');
      winterPrelude.forEach((event,i)=>{
        const source='auto-'+i;
        autoState.timers.push(setTimeout(()=>{
          if(run!==autoState.run) return;
          autoState.held.set(source,event.midi); noteOn(event.midi,source,event.velocity,true);
        },event.time*1000));
        autoState.timers.push(setTimeout(()=>{
          if(run!==autoState.run) return;
          noteOff(event.midi,source,true); autoState.held.delete(source);
        },(event.time+event.duration)*1000));
      });
      const end=winterPrelude[winterPrelude.length-1];
      autoState.timers.push(setTimeout(()=>{
        if(run!==autoState.run) return;
        autoState.playing=false; autoState.timers=[]; gestureHint.textContent='演奏完毕 · 现在轮到你啦';
        setTimeout(()=>{ if(!autoState.playing) gestureHint.classList.add('hidden'); },2600);
      },(end.time+end.duration+.45)*1000));
    }
    function armAuto(e){
      if(!autoState.pending||e.target.closest('button,input,a')) return;
      if(e.type==='keydown'){ autoState.userInteracted=true; hideAutoPrompt(); audio.ensure(); return; }
      hideAutoPrompt(); audio.ensure().then(startWinterPrelude).catch(showAutoPrompt);
      e.preventDefault(); e.stopImmediatePropagation();
    }
    document.addEventListener('pointerdown',armAuto,true);
    document.addEventListener('keydown',armAuto,true);

    function updateRecordUI(){
      recordBtn.disabled=recordState.starting;
      recordBtn.classList.toggle('recording',recordState.recording);
      recordLabel.textContent=recordState.recording?'停止':'录制';
      recordBtn.setAttribute('aria-label',recordState.recording?'停止录制':'开始录制');
      playbackBtn.disabled=recordState.recording||recordState.starting||(recordState.events.length===0&&importedScore.events.length===0);
      downloadBtn.disabled=recordState.recording||recordState.starting||!videoState.blobUrl;
    }
    function pickVideoMime(){
      const list=['video/mp4','video/webm'];
      return list.find(m=>typeof MediaRecorder.isTypeSupported==='function'&&MediaRecorder.isTypeSupported(m))||'';
    }
    function startVideoCapture(){
      if(!videoState.supported) return false;
      try{
        if(videoState.blobUrl){ URL.revokeObjectURL(videoState.blobUrl); videoState.blobUrl=null; }
        const sourceCanvas=document.createElement('canvas'),sw=renderer.domElement.width,sh=renderer.domElement.height;
        const scale=Math.min(1,(isMobile?640:960)/sw); sourceCanvas.width=Math.round(sw*scale); sourceCanvas.height=Math.round(sh*scale);
        sourceCanvas.style.cssText='position:fixed;left:-9999px;top:0;pointer-events:none;'; document.body.appendChild(sourceCanvas);
        const sourceCtx=sourceCanvas.getContext('2d',{alpha:false});
        const canvasStream=sourceCanvas.captureStream(isMobile?24:30),videoTrack=canvasStream.getVideoTracks()[0];
        const stream=new MediaStream([videoTrack,...audio.mediaDest.stream.getAudioTracks()]);
        const mime=pickVideoMime(),options={videoBitsPerSecond:isMobile?2500000:4500000};
        if(mime) options.mimeType=mime;
        const recorder=new MediaRecorder(stream,options),session=++videoState.session;
        videoState.recorder=recorder; videoState.stream=stream; videoState.videoTrack=videoTrack; videoState.sourceCanvas=sourceCanvas; videoState.sourceCtx=sourceCtx; videoState.chunks=[]; videoState.mime=mime||recorder.mimeType||'video/webm';
        recorder.ondataavailable=e=>{ if(e.data&&e.data.size) videoState.chunks.push(e.data); };
        recorder.onstop=()=>{
          stream.getVideoTracks().forEach(t=>t.stop());
          if(session!==videoState.session) return;
          const blob=new Blob(videoState.chunks,{type:videoState.mime});
          if(videoState.blobUrl) URL.revokeObjectURL(videoState.blobUrl);
          videoState.blobUrl=URL.createObjectURL(blob);
          const ext=videoState.mime.includes('mp4')?'mp4':'webm';
          videoState.filename=`Aqua-Piano-${new Date().toISOString().replace(/[:.]/g,'-')}.${ext}`;
          if(videoState.sourceCanvas) videoState.sourceCanvas.remove();
          videoState.recorder=null; videoState.stream=null; videoState.videoTrack=null; videoState.sourceCanvas=null; videoState.sourceCtx=null;
          updateRecordUI(); gestureHint.textContent='视频已生成 · 点击右上角“下载”保存'; gestureHint.classList.remove('hidden');
        };
        recorder.start(250); return true;
      }catch(e){ console.warn('video capture failed',e); return false; }
    }
    function stopVideoCapture(){
      const recorder=videoState.recorder;
      if(recorder&&recorder.state!=='inactive') recorder.stop();
    }
    async function startRecording(){
      if(recordState.recording||recordState.starting) return;
      recordState.starting=true; updateRecordUI(); stopTwinkle(); stopPlayback(); releaseAll(); hideAutoPrompt();
      try{ await audio.ensure(); }catch(e){}
      recordState.events=[]; recordState.active.clear(); recordState.nextId=1; importedScore.name=''; importedScore.events=[];
      const videoOk=startVideoCapture();
      recordState.start=performance.now(); recordState.recording=true; recordState.starting=false; updateRecordUI();
      gestureHint.textContent=videoOk?'正在录制画面与声音 · 点击“停止”结束':'正在录制按键 · 当前浏览器不支持视频下载';
      gestureHint.classList.remove('hidden');
    }
    function stopRecording(){
      if(!recordState.recording) return;
      const now=performance.now()-recordState.start;
      for(const [source,active] of recordState.active) recordState.events.push({type:'off',midi:active.midi,time:now,id:active.id});
      recordState.active.clear(); recordState.recording=false; stopVideoCapture(); updateRecordUI();
      gestureHint.textContent=recordState.events.length?`已录制 ${recordState.events.filter(e=>e.type==='on').length} 个音符 · 视频生成中…`:'未录制到音符';
      gestureHint.classList.remove('hidden');
    }
    function stopPlayback(){
      playbackState.run++; playbackState.playing=false;
      for(const t of playbackState.timers) clearTimeout(t); playbackState.timers=[];
      for(const [source,midi] of playbackState.held) noteOff(midi,source);
      playbackState.held.clear(); updateRecordUI();
    }
    async function startPlayback(events=null,kind='回放'){
      const list=events||(importedScore.events.length?importedScore.events:recordState.events);
      if(recordState.recording||!list.length||playbackState.playing) return;
      stopTwinkle(); releaseAll(); playbackState.playing=true; const run=++playbackState.run; playbackState.timers=[]; playbackState.held.clear();
      gestureHint.textContent=`正在播放${kind} · 点击“回放”可停止`; gestureHint.classList.remove('hidden'); updateRecordUI();
      for(let i=0;i<list.length;i++){
        const event=list[i],source='play-'+event.id;
        playbackState.timers.push(setTimeout(()=>{
          if(run!==playbackState.run) return;
          if(event.type==='on'){ playbackState.held.set(source,event.midi); noteOn(event.midi,source,event.velocity||.8,true); }
          else { playbackState.held.delete(source); noteOff(event.midi,source,true); }
        },event.time));
      }
      const last=list[list.length-1];
      playbackState.timers.push(setTimeout(()=>{
        if(run!==playbackState.run) return;
        playbackState.playing=false; playbackState.timers=[]; playbackState.held.clear(); updateRecordUI();
        gestureHint.textContent=`${kind}完毕 · 再来一遍吧`;
      },last.time+250));
    }
    recordBtn.addEventListener('click',()=>recordState.recording?stopRecording():startRecording());
    playbackBtn.addEventListener('click',()=>playbackState.playing?stopPlayback():startPlayback());
    downloadBtn.addEventListener('click',()=>{
      if(!videoState.blobUrl) return;
      const a=document.createElement('a'); a.href=videoState.blobUrl; a.download=videoState.filename;
      document.body.appendChild(a); a.click(); a.remove();
    });

    function setMidiStatus(text,active=false){
      midiLabel.textContent=text; midiBtn.classList.toggle('active',active);
      midiBtn.title=active?`Web MIDI 已连接：${text}`:'连接真实电子琴（Web MIDI）';
    }
    function releaseMidiAll(){
      for(const [source,midi] of midiState.held) noteOff(midi,source);
      midiState.held.clear();
    }
    function handleMidiMessage(input,event){
      const [status,note,velocity]=event.data,kind=status&0xf0,channel=status&0x0f;
      const source=`midi-${input.id}-${channel}-${note}`;
      if(kind===0x90&&velocity>0){
        if(note<48||note>96){ gestureHint.textContent=`电子琴音符 ${note} 超出 C3–C7 范围`; gestureHint.classList.remove('hidden'); return; }
        midiState.held.set(source,note); noteOn(note,source,Math.max(.1,velocity/127));
      }else if(kind===0x80||(kind===0x90&&velocity===0)){
        if(midiState.held.has(source)){ const midi=midiState.held.get(source); midiState.held.delete(source); noteOff(midi,source); }
      }
    }
    function refreshMidiDevices(){
      if(!midiState.access) return;
      midiState.devices=[]; midiState.access.inputs.forEach(input=>{
        input.onmidimessage=e=>handleMidiMessage(input,e); midiState.devices.push(input);
      });
      if(midiState.devices.length){
        const name=midiState.devices[0].name||'电子琴'; setMidiStatus(name,true);
        gestureHint.textContent=`电子琴已连接 · ${midiState.devices.length} 个输入设备`; gestureHint.classList.remove('hidden');
      }else setMidiStatus('未检测到',false);
    }
    async function connectMidi(){
      if(!navigator.requestMIDIAccess){ setMidiStatus('不支持',false); gestureHint.textContent='当前浏览器不支持 Web MIDI，请使用桌面版 Chrome 或 Edge'; gestureHint.classList.remove('hidden'); return; }
      try{
        midiState.access=await navigator.requestMIDIAccess({sysex:false}); refreshMidiDevices();
        midiState.access.onstatechange=refreshMidiDevices;
        if(!midiState.devices.length){ gestureHint.textContent='未检测到电子琴，请连接设备后刷新页面'; gestureHint.classList.remove('hidden'); }
      }catch(e){ console.warn('MIDI access failed',e); setMidiStatus('连接失败',false); gestureHint.textContent='MIDI 授权失败，请检查设备连接与浏览器权限'; gestureHint.classList.remove('hidden'); }
    }
    midiBtn.addEventListener('click',connectMidi);

    function normaliseScore(data,filename){
      let events=[],skipped=0,nextId=1;
      if(Array.isArray(data)) data={notes:data};
      if(Array.isArray(data.notes)){
        for(const note of data.notes){
          const midi=Number(note.midi),time=Math.max(0,Number(note.time)||0),duration=Math.max(.08,Number(note.duration)||.4),velocity=THREE.MathUtils.clamp(Number(note.velocity)||.8,.1,1);
          if(!Number.isInteger(midi)||midi<48||midi>96){ skipped++; continue; }
          const id=nextId++; events.push({type:'on',midi,time,velocity,id},{type:'off',midi,time:time+duration,velocity:0,id});
        }
      }else if(Array.isArray(data.events)){
        for(const event of data.events){
          const midi=Number(event.midi),time=Math.max(0,Number(event.time)||0);
          if(!Number.isInteger(midi)||midi<48||midi>96){ skipped++; continue; }
          const id=Number(event.id)||nextId++;
          events.push({type:event.type==='off'?'off':'on',midi,time,velocity:THREE.MathUtils.clamp(Number(event.velocity)||.8,.1,1),id});
        }
      }else if(Array.isArray(data)){ /* handled above */ }
      events.sort((a,b)=>a.time-b.time||(a.type==='off'?-1:1));
      if(!events.length) throw new Error('曲谱中没有可用的 C3–C7 音符');
      return {name:filename,events,skipped};
    }
    async function importScore(file){
      if(!file) return;
      try{
        if(file.size>8*1024*1024) throw new Error('曲谱文件不能超过 8MB');
        let parsed;
        if(/\.json$/i.test(file.name)) parsed=normaliseScore(JSON.parse(await file.text()),file.name);
        else parsed=normaliseScore(parseMidi(await file.arrayBuffer()),file.name);
        importedScore.name=parsed.name; importedScore.events=parsed.events;
        if(recordState.recording) stopRecording(); stopPlayback(); updateRecordUI();
        gestureHint.textContent=`已导入 ${file.name} · ${parsed.events.filter(e=>e.type==='on').length} 个音符${parsed.skipped?` · 跳过 ${parsed.skipped} 个超范围音符`:''}`;
        gestureHint.classList.remove('hidden'); await startPlayback(parsed.events,'曲谱');
      }catch(e){ console.warn('score import failed',e); gestureHint.textContent=`曲谱导入失败：${e.message}`; gestureHint.classList.remove('hidden'); }
      finally{ scoreInput.value=''; }
    }
    importBtn.addEventListener('click',()=>scoreInput.click());
    scoreInput.addEventListener('change',()=>importScore(scoreInput.files[0]));

    function releaseAll(){
      for(const [id,midi] of pointerNotes){ noteOff(midi,'p'+id); }
      for(const [code,midi] of keyboardNotes){ noteOff(midi,'k'+code); }
      releaseMidiAll(); pointerNotes.clear(); keyboardNotes.clear(); controls.enabled=true;
    }

    renderer.domElement.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'&&e.button!==0) return;
      if(autoState.playing){ stopTwinkle(); gestureHint.textContent='已切换为手动演奏'; gestureHint.classList.remove('hidden'); }
      if(playbackState.playing){ stopPlayback(); gestureHint.textContent='已停止回放'; gestureHint.classList.remove('hidden'); }
      const midi=pickKey(e); if(midi==null) return;
      e.preventDefault(); e.stopImmediatePropagation();
      renderer.domElement.setPointerCapture(e.pointerId); pointerNotes.set(e.pointerId,midi); controls.enabled=false;
      noteOn(midi,'p'+e.pointerId);
    },{capture:true});
    renderer.domElement.addEventListener('pointermove',e=>{
      if(pointerNotes.has(e.pointerId)){
        e.preventDefault(); e.stopImmediatePropagation();
        const old=pointerNotes.get(e.pointerId),next=pickKey(e);
        if(next!==old){ noteOff(old,'p'+e.pointerId); if(next!=null){ pointerNotes.set(e.pointerId,next); noteOn(next,'p'+e.pointerId,.78); } }
      } else if(e.pointerType==='mouse') renderer.domElement.style.cursor=pickKey(e)!=null?'pointer':'grab';
    },{capture:true});
    function pointerEnd(e){
      if(!pointerNotes.has(e.pointerId)) return;
      e.stopImmediatePropagation(); const midi=pointerNotes.get(e.pointerId); pointerNotes.delete(e.pointerId); noteOff(midi,'p'+e.pointerId);
      if(pointerNotes.size===0) controls.enabled=true;
    }
    renderer.domElement.addEventListener('pointerup',pointerEnd,{capture:true});
    renderer.domElement.addEventListener('pointercancel',pointerEnd,{capture:true});
    renderer.domElement.addEventListener('lostpointercapture',pointerEnd,{capture:true});
    renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());

    const whiteCodes=['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK'];
    const blackCodes=['KeyW','KeyE','KeyT','KeyY','KeyU'];
    const whiteOffsets=[0,2,4,5,7,9,11,12];
    const blackOffsets=[1,3,6,8,10];
    addEventListener('keydown',e=>{
      if(e.target.matches('input,textarea,select')) return;
      if(autoState.playing){ stopTwinkle(); gestureHint.textContent='已切换为手动演奏'; gestureHint.classList.remove('hidden'); }
      if(playbackState.playing){ stopPlayback(); gestureHint.textContent='已停止回放'; gestureHint.classList.remove('hidden'); }
      if(/^Digit[1-4]$/.test(e.code)){ if(!e.repeat) setOctave(Number(e.code.slice(-1))-1); return; }
      if(e.code==='Escape'){ closeInfo(); releaseAll(); return; }
      if(e.repeat||keyboardNotes.has(e.code)) return;
      let offset=whiteCodes.indexOf(e.code); if(offset>=0) offset=whiteOffsets[offset];
      else { offset=blackCodes.indexOf(e.code); if(offset>=0) offset=blackOffsets[offset]; }
      if(offset<0) return;
      e.preventDefault(); const midi=ZONE_BASES[activeOctave]+offset; keyboardNotes.set(e.code,midi); noteOn(midi,'k'+e.code);
    });
    addEventListener('keyup',e=>{
      if(!keyboardNotes.has(e.code)) return;
      const midi=keyboardNotes.get(e.code); keyboardNotes.delete(e.code); noteOff(midi,'k'+e.code);
    });
    addEventListener('blur',()=>{ stopRecording(); stopPlayback(); stopTwinkle(); releaseAll(); });
    document.addEventListener('visibilitychange',()=>{ if(document.hidden){ stopRecording(); stopPlayback(); stopTwinkle(); releaseAll(); } });

    // === 音区与镜头 ===
    let cameraGoal=new THREE.Vector3(), targetGoal=new THREE.Vector3(), cameraTween=0;
    function layoutGoal(instant=false){
      const portrait=innerWidth<=760,compactLandscape=isMobile&&!portrait&&innerHeight<=520;
      const layout=computeCameraLayout({portrait,compactLandscape,activeOctave,whiteXByMidi,KEYBOARD_WIDTH,KEY_W,camera,ZONE_BASES});
      const {centerX,viewWidth,distance,rangeStart,rangeEnd}=layout;
      targetGoal.set(centerX,.42,-.05);
      cameraGoal.set(centerX,distance*(portrait?.42:compactLandscape?.30:.31),distance);
      staffState.rangeStart=rangeStart; staffState.rangeEnd=rangeEnd; staffState.baseY=compactLandscape?3.55:portrait?4.70:4.55;
      staffGroup.position.set(centerX,staffState.baseY,-.55); staffGroup.scale.set(viewWidth/KEYBOARD_WIDTH,compactLandscape?.82:1,1); drawStaff();
      updateZoneMarker();
      if(instant){ camera.position.copy(cameraGoal); controls.target.copy(targetGoal); controls.update(); cameraTween=0; }
      else cameraTween=1;
    }
    function setOctave(oct){
      activeOctave=THREE.MathUtils.clamp(oct,0,3); releaseAll();
      document.querySelectorAll('.octave-btn').forEach(b=>b.classList.toggle('active',Number(b.dataset.octave)===activeOctave));
      updateReadout(ZONE_BASES[activeOctave]); noteReadout.classList.add('idle');
      const labels=['C3–B3 低音区','C4–B4 中音区','C5–B5 中高音区','C6–C7 高音区'];
      gestureHint.textContent=`当前音区 ${labels[activeOctave]} · A–K 演奏`;
      layoutGoal();
    }
    document.querySelectorAll('.octave-btn').forEach(b=>b.addEventListener('click',()=>setOctave(Number(b.dataset.octave))));
    document.getElementById('replayBtn').addEventListener('click',()=>{ hideAutoPrompt(); stopTwinkle(); audio.ensure().then(startWinterPrelude); });
    layoutGoal(true);

    // === 后处理 ===
    const composerTarget=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{ type:THREE.HalfFloatType, samples:0 });
    const composer=new EffectComposer(renderer,composerTarget);
    composer.addPass(new RenderPass(scene,camera));
    const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),isMobile?.26:.34,.56,1.18);
    composer.addPass(bloom);
    const mood=new ShaderPass({
      uniforms:{ tDiffuse:{value:null}, uTime:{value:0} },
      vertexShader:`varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`
        uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){
          vec2 uv=vUv; vec2 c=uv-.5; float r2=dot(c,c);
          vec2 shift=c*r2*.0012; vec3 col;
          col.r=texture2D(tDiffuse,uv+shift).r; col.g=texture2D(tDiffuse,uv).g; col.b=texture2D(tDiffuse,uv-shift).b;
          col*=1.0-smoothstep(.12,.52,r2)*.18;
          col+=vec3(-.002,.001,.004)*(1.0-smoothstep(0.0,.35,uv.y));
          col+=(hash(uv*vec2(1920.0,1080.0)+uTime)-.5)*.006;
          gl_FragColor=vec4(max(col,0.0),1.0);
        }`
    });
    composer.addPass(mood);
    composer.addPass(new OutputPass());

    let qualityLevel=isMobile?1:0,reflectionInterval=isMobile?4:3;
    const qualityCaps=[[1.5,1.35],[1.25,1.1],[1.0,1.0]];
    function applyQuality(level){
      qualityLevel=Math.max(0,Math.min(2,level));
      const cap=qualityCaps[qualityLevel][isMobile?1:0],dpr=Math.min(devicePixelRatio,cap);
      renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr);
      renderer.setSize(innerWidth,innerHeight); composer.setSize(innerWidth,innerHeight);
      reflectionInterval=[3,4,10][qualityLevel]; bloom.enabled=qualityLevel<2; mood.enabled=qualityLevel<2;
      reflectionRT.setSize(isMobile?(qualityLevel===2?256:qualityLevel===1?384:512):(qualityLevel===2?512:qualityLevel===1?768:1024),isMobile?(qualityLevel===2?128:qualityLevel===1?192:256):(qualityLevel===2?256:qualityLevel===1?384:512));
      water.geometry=qualityLevel===2?waterGeoLow:waterGeo;
      renderer.shadowMap.enabled=!isMobile&&qualityLevel===0;
      if(renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate=true;
      glowPool.forEach(fx=>{ fx.ribbons.forEach((r,i)=>{r.mesh.visible=(!isMobile||i<4)&&(qualityLevel<2||i<4)}); fx.haze.visible=qualityLevel<2; });
    }
    applyQuality(qualityLevel);

    // === UI ===
    const infoModal=document.getElementById('infoModal');
    function openInfo(){ infoModal.classList.add('open'); releaseAll(); }
    function closeInfo(){ infoModal.classList.remove('open'); }
    document.getElementById('infoBtn').addEventListener('click',openInfo);
    document.getElementById('closeInfo').addEventListener('click',closeInfo);
    infoModal.addEventListener('click',e=>{ if(e.target===infoModal) closeInfo(); });
    const volume=document.getElementById('volume');
    volume.addEventListener('input',()=>{
      const v=Number(volume.value)/100; audio.setVolume(v);
      volume.style.background=`linear-gradient(to right,var(--cyan) 0%,var(--cyan) ${volume.value}%,rgba(255,255,255,.15) ${volume.value}%,rgba(255,255,255,.15) 100%)`;
    });
    let muted=false;
    document.getElementById('soundBtn').addEventListener('click',()=>{
      muted=!muted; audio.ensure().then(()=>audio.setMuted(muted));
      document.getElementById('soundBtn').setAttribute('aria-label',muted?'取消静音':'静音');
      document.getElementById('soundIcon').innerHTML=muted?'<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6M21 9l-5 6"/>':'<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 9a5 5 0 0 1 0 6M18 6a9 9 0 0 1 0 12"/>';
    });

    // === 加载素材 ===
    const assetsReady=Promise.all([
      texLoader.loadAsync('textures/key-glow-atlas.png').then(t=>{atlasTexture=t;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;}),
      texLoader.loadAsync('textures/spark.png').then(t=>{sparkTexture=t;t.colorSpace=THREE.SRGBColorSpace;}),
      texLoader.loadAsync('textures/trail.png').then(t=>{trailTexture=t;t.colorSpace=THREE.SRGBColorSpace;})
    ]).then(()=>{
      glowPool.forEach(fx=>{
        fx.rootFlash.material.map=sparkTexture; fx.rootFlash.material.needsUpdate=true;
        fx.haze.material.map=atlasTexture.clone(); fx.haze.material.map.needsUpdate=true; fx.haze.material.needsUpdate=true;
      });
      document.getElementById('loaderBar').style.width='100%';
    });

    // === 尺寸与动画 ===
    function resize(){
      camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
      if(innerWidth>innerHeight) dismissLandscapeHint();
      applyQuality(qualityLevel); layoutGoal();
    }
    addEventListener('resize',resize);

    const startTime=performance.now();
    let lastTime=startTime, frame=0, firstFrame=true,perfLast=0,perfAccum=0,perfFrames=0,perfStart=startTime;
    function animate(now){
      const realDt=Math.min((now-lastTime)/1000,.25),dt=Math.min(realDt,.05); lastTime=now; elapsed=(now-startTime)/1000; frame++;
      const jumpAge=elapsed-staffState.jumpStart,jump=!reducedMotion&&jumpAge>=0&&jumpAge<.55?Math.sin(jumpAge/.55*Math.PI)*.22:0;
      staffGroup.position.y=staffState.baseY+jump; staffGroup.rotation.z=jump*.018;
      if(perfLast){ perfAccum+=now-perfLast; perfFrames++; }
      perfLast=now;
      if(now-perfStart>3500&&perfAccum>2200){
        const fps=perfFrames/(perfAccum/1000);
        if(fps<28&&qualityLevel<2) applyQuality(qualityLevel+1);
        perfAccum=0; perfFrames=0;
      }
      waterUniforms.uTime.value=elapsed; backdrop.material.uniforms.uTime.value=elapsed; mood.uniforms.uTime.value=elapsed;
      stars.rotation.y=Math.sin(elapsed*.025)*.018;
      halo.position.x=-7+Math.sin(elapsed*.055)*1.1; halo.position.y=3.1+Math.sin(elapsed*.043)*.18; halo.material.opacity=.17+Math.sin(elapsed*.07)*.025;
      if(cameraTween>0){
        const a=1-Math.exp(-dt*6.0); camera.position.lerp(cameraGoal,a); controls.target.lerp(targetGoal,a);
        if(camera.position.distanceTo(cameraGoal)<.01) cameraTween=0;
      }
      controls.update(dt);

      for(const mesh of keyMeshes){
        const d=mesh.userData; d.press=THREE.MathUtils.damp(d.press,d.target,d.target?24:13,dt);
        mesh.position.y=d.baseY-d.press*(d.white?.045:.035); mesh.rotation.x=d.press*.006;
        d.glow=THREE.MathUtils.damp(d.glow,0,3.8,dt);
        mesh.material.emissiveIntensity=d.press*(d.white?.34:.8)+d.glow*.12;
        const low=ZONE_BASES[activeOctave],high=ZONE_HIGHS[activeOctave],inOctave=d.midi>=low&&d.midi<=high;
        d.dim=THREE.MathUtils.damp(d.dim,inOctave?1:(innerWidth<=760?.90:.82),7,dt);
        mesh.material.color.copy(d.baseColor).lerp(dimKeyColor,1-d.dim);
      }
      const activeFx=glowPool.filter(f=>f.active),chordScale=activeFx.length>3?.48:1;
      for(const fx of activeFx){
        const rawAge=elapsed-fx.start,duration=fx.variant.duration,timeScale=[.82,1,1.05,1.35][fx.style],age=rawAge*timeScale;
        if(rawAge>=duration){fx.active=false;fx.group.visible=false;continue;}
        const grow=THREE.MathUtils.smoothstep(age,.06,.52),open=THREE.MathUtils.smoothstep(age,.50,.86);
        const dissolve=THREE.MathUtils.smoothstep(age,.85,duration),envelope=1-THREE.MathUtils.smoothstep(age,duration*.76,duration);
        const drift=THREE.MathUtils.smoothstep(age,.18,.95)*.48;
        fx.drift=drift; fx.group.position.y=.47+drift; fx.group.position.x=fx.baseX+Math.sin(age*1.7+fx.driftSeed)*.025;
        for(const r of fx.ribbons){
          const local=Math.max(0,age-r.delay)*r.speed;
          const progress=Math.min(1,THREE.MathUtils.smoothstep(local,.04,.50)*.72+THREE.MathUtils.smoothstep(local,.48,.84)*.28);
          const u=r.mesh.material.uniforms; u.uTime.value=elapsed; u.uProgress.value=progress;
          u.uDissolve.value=THREE.MathUtils.smoothstep(age,.86+r.delay,duration);
          u.uOpacity.value=age<r.delay?0:r.baseOpacity*envelope*chordScale*.95;
        }
        const flash=Math.max(0,1-age/.22); fx.rootFlash.material.opacity=flash*flash*flash;
        const fs=(fx.style===3?.08:.045)+age*(fx.style===3?.22:.12); fx.rootFlash.scale.set(fs,fs,1);
        const hf=Math.min(23,Math.floor(age*24)); if(fx.haze.material.map) setAtlasFrame(fx.haze,hf);
        fx.haze.material.opacity=.035*(1-THREE.MathUtils.smoothstep(age,.12,.50))*envelope;
        fx.haze.scale.set(.58+age*.26,.82+age*.34,1);
      }
      for(const p of particles){
        if(!p.active) continue;
        p.life+=realDt; if(p.life>=p.maxLife){p.active=false;p.sprite.visible=false;p.path=null;continue;}
        if(p.life<p.delay) continue;
        if(!p.sprite.visible) p.sprite.visible=true;
        if(p.path){
          p.pathT+=realDt*p.pathSpeed*(.7+p.pathT*.8);
          if(p.pathT<1){
            const pos=p.path.getPoint(Math.min(p.pathT,.9999));
            pos.x+=Math.sin(elapsed*5+p.seed)*.018; pos.z+=Math.cos(elapsed*4+p.seed)*.015;
            p.sprite.position.copy(pos);
            if(p.kind){const tan=p.path.getTangent(Math.min(p.pathT,.9999));p.sprite.material.rotation=Math.atan2(tan.x,tan.y)*.42;}
          }else{
            const tan=p.path.getTangent(1); p.path=null;
            p.vel.set(tan.x*.45+(Math.random()-.5)*.35,1.0+Math.random()*.9,tan.z*.4);
          }
        }
        if(!p.path){
          p.vel.x+=Math.sin(elapsed*4.5+p.seed)*realDt*.42;
          p.vel.z+=Math.cos(elapsed*3.7+p.seed)*realDt*.26;
          p.vel.y+=realDt*.12; p.vel.multiplyScalar(Math.exp(-realDt*.30));
          p.sprite.position.addScaledVector(p.vel,realDt);
        }
        const t=p.life/p.maxLife;
        p.sprite.material.opacity=Math.sin(Math.min(1,t*5)*Math.PI/2)*Math.pow(1-t,1.25)*.82;
        if(p.kind&&!p.path) p.sprite.material.rotation=Math.atan2(p.vel.x,p.vel.y)*.42;
        else if(!p.kind) p.sprite.scale.multiplyScalar(1+dt*.12);
      }
      noteLight.intensity=THREE.MathUtils.damp(noteLight.intensity,0,5,dt);
      if(!holders.size&&hasPlayed&&noteReadout.classList.contains('idle')===false&&elapsed%4<dt) noteReadout.classList.add('idle');

      // 镜像相机与水面投影矩阵
      camera.getWorldDirection(camDirection); mirrorTarget.copy(camera.position).add(camDirection);
      mirrorCamera.position.set(camera.position.x,-camera.position.y,camera.position.z);
      mirrorCamera.up.set(camera.up.x,-camera.up.y,camera.up.z);
      mirrorCamera.lookAt(mirrorTarget.x,-mirrorTarget.y,mirrorTarget.z);
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix); mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      mirrorCamera.updateMatrixWorld(); mirrorCamera.matrixWorldInverse.copy(mirrorCamera.matrixWorld).invert();
      textureMatrix.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
      textureMatrix.multiply(mirrorCamera.projectionMatrix); textureMatrix.multiply(mirrorCamera.matrixWorldInverse);
      if(frame%reflectionInterval===0||cameraTween>0){
        water.visible=false; contactShadow.visible=false;
        renderer.setRenderTarget(reflectionRT); renderer.render(scene,mirrorCamera); renderer.setRenderTarget(null);
        water.visible=true; contactShadow.visible=true;
      }
      if(qualityLevel>=2) renderer.render(scene,camera); else composer.render();
      if(videoState.recorder&&videoState.sourceCtx&&videoState.videoTrack&&videoState.videoTrack.readyState==='live'){
        try{
          videoState.sourceCtx.drawImage(renderer.domElement,0,0,videoState.sourceCanvas.width,videoState.sourceCanvas.height);
          videoState.frames++;
        }catch(e){}
      }
      if(firstFrame){ firstFrame=false; setTimeout(()=>{
        document.getElementById('loader').classList.add('done');
        if(innerWidth<=760&&innerHeight>innerWidth&&!landscapeHintDismissed){
          landscapeHint.classList.add('show'); landscapeHintTimer=setTimeout(dismissLandscapeHint,8000);
        }
      },450); }
    }
    renderer.setAnimationLoop(animate);
    Promise.all([assetsReady,audioReady]).then(()=>{
      setTimeout(()=>{
        if(autoState.userInteracted) return;
        if(audio.ctx.state==='running') startWinterPrelude(); else showAutoPrompt();
      },900);
    }).catch(e=>{ console.error(e); document.getElementById('loaderBar').style.width='100%'; });
  