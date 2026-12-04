import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SPEC = { width:12, height:7.5, centerY:4.5, depth:1.05, rail:.19, shelf:.14 };

class Cabinet3D {
  constructor(host, options = {}) {
    this.host = host;
    this.options = options;
    this.gray = Boolean(options.gray);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.gray ? '#777b7a' : '#191d19');
    this.camera = new THREE.PerspectiveCamera(37, 1, .1, 100);
    this.renderer = new THREE.WebGLRenderer({ antialias:true, alpha:false, powerPreference:'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-label', '三维藏品展柜；拖动旋转，滚轮缩放，点击物件寻找');
    this.renderer.domElement.tabIndex = 0;
    this.host.appendChild(this.renderer.domElement);
    this.target = new THREE.Vector3(0, 4.25, .2);
    this.angle = { yaw:-.20, pitch:.08, zoom:1 };
    this.desired = { ...this.angle };
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pickables = [];
    this.textures = new THREE.TextureLoader();
    this.generation = 0;
    this.ready = false;
    this.materials = {};
    const ambient = new THREE.HemisphereLight(0xffefd8, 0x393b31, 2.2);
    const key = new THREE.DirectionalLight(0xffecd3, 3.1);
    key.position.set(-5, 13, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048,2048);
    Object.assign(key.shadow.camera, { left:-9,right:9,top:10,bottom:-6,near:.1,far:35 });
    key.shadow.bias = -.0005;
    key.shadow.normalBias = .025;
    const fill = new THREE.DirectionalLight(0xd8e5e0, 1.1);
    fill.position.set(8, 6, 6);
    this.scene.add(ambient,key,fill);
    if(!this.gray) {
      const pmrem=new THREE.PMREMGenerator(this.renderer);
      this.environment=pmrem.fromScene(new RoomEnvironment(),.04);
      this.scene.environment=this.environment.texture;
      this.scene.environmentIntensity=.38;
      pmrem.dispose();
      this.scene.fog=new THREE.Fog('#191d19',25,65);
      const floor=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.MeshStandardMaterial({color:'#10150e',roughness:.91}));
      floor.rotation.x=-Math.PI/2;floor.position.y=-.31;floor.receiveShadow=true;this.scene.add(floor);
      this.woodTexture=this.makeWood();
    }
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.bind();
    this.resize();
    this.loop = this.loop.bind(this);
    this.renderer.setAnimationLoop(this.loop);
  }

  material(name, color, metalness=0, roughness=.6) {
    if (!this.materials[name]) this.materials[name] = new THREE.MeshStandardMaterial({color:this.gray?'#b1b3ae':color,metalness:this.gray?0:metalness,roughness:this.gray?.8:roughness,map:!this.gray&&name==='wood'?this.woodTexture:null});
    return this.materials[name];
  }

  box(w,h,d,x,y,z,mat) {
    const mesh = new THREE.Mesh(this.gray?new THREE.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.12),mat);
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }

  structure(id) {
    const wood = this.material('wood', '#563624');
    const trim = this.material('trim', '#98754a', .5, .36);
    const dark = this.material('dark', '#261b15');
    const base = this.material('base', '#383a31');
    const W=SPEC.width, H=SPEC.height, Y=SPEC.centerY;
    this.box(W+.5,H+.5,.22,0,Y,-.17,dark);
    this.box(.26,H+.65,1.25,-6.2,Y,.36,wood);
    this.box(.26,H+.65,1.25,6.2,Y,.36,wood);
    this.box(W+.8,.28,1.35,0,8.44,.38,wood);
    this.box(W+.8,.32,1.38,0,.56,.4,wood);
    this.box(W+1.05,.16,1.5,0,8.65,.4,wood);
    this.box(W+1.05,.17,1.5,0,.34,.4,wood);
    for (const x of [-6.21,6.21]) this.box(.035,H+.32,.035,x,Y,1.001,trim);
    for (const y of [.58,8.45]) this.box(W+.62,.035,.035,0,y,1.075,trim);
    this.box(13.8,.35,3,0,.06,.1,base);
    this.box(15.4,.15,4.2,0,-.19,.1,base);
    if (id === 'cabinet') {
      for (const x of [-2.955,0,2.955]) this.box(.19,H,1.0,x,Y,.43,wood);
      for (const y of [3.288,5.712]) {
        this.box(W,.17,1.16,0,y,.47,wood);
        this.box(W,.024,.035,0,y+.018,1.06,trim);
      }
    } else if (id === 'armory') {
      this.box(W,.19,1.0,0,6.62,.5,wood);
      this.box(W,.08,1.4,0,.73,.58,wood);
    } else if (id === 'banquet') {
      this.box(W,.18,1.65,0,1.22,.7,wood);
      this.box(W,.05,1.6,0,1.34,.7,this.material('cloth','#30120f'));
    }
    if (this.gray) {
      for (let r=0;r<3;r++) for(let c=0;c<4;c++) {
        const x=-4.5+c*3, y=[.77,3.38,5.81][r];
        this.box(.65,1.0,.4,x,y+.5,.6,base);
        this.box(.42,.68,.32,x+.8,y+.34,.8,trim);
      }
    } else {
      for(const x of [-6.36,6.36]) {
        this.box(.07,H+.58,.16,x,Y,.95,dark);
        this.box(.075,H+.58,.045,x,Y,1.045,trim);
        for(const y of [.83,8.18]) {
          const pin=new THREE.Mesh(new THREE.SphereGeometry(.048,12,8),trim);
          pin.position.set(x,y,1.09);this.root.add(pin);
        }
      }
      this.box(W+.52,.11,1.44,0,8.56,.4,trim);
      this.box(W+.45,.06,1.42,0,.45,.4,trim);
      const plaque=this.makeLabel(id.toUpperCase());
      const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.85,.19),new THREE.MeshBasicMaterial({map:plaque,toneMapped:false}));
      plate.position.set(0,.32,1.16);plate.userData.ownMaterial=true;this.root.add(plate);
    }
  }

  async setScene(id) {
    const generation = ++this.generation;
    this.ready = false;
    this.id = id;
    this.disposeRoot();
    this.structure(id);
    this.pickables = [];
    this.reset();
    if (!this.gray) await this.addLayers(id,generation);
    if(generation!==this.generation) return;
    this.ready = true;
    this.options.onReady?.();
  }

  makeWood() {
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#a5876c';ctx.fillRect(0,0,128,512);
    for(let i=0;i<220;i++) {
      const x=(Math.sin(i*93.13)*.5+.5)*128;
      ctx.strokeStyle=`rgba(48,20,6,${.03+(i%7)*.011})`;ctx.lineWidth=.4+(i%3)*.3;ctx.beginPath();ctx.moveTo(x,0);
      ctx.bezierCurveTo(x+Math.sin(i)*8,150,x+Math.cos(i)*6,380,x,512);ctx.stroke();
    }
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;return tex;
  }

  makeLabel(text) {
    const c=document.createElement('canvas');c.width=740;c.height=76;
    const g=c.getContext('2d');g.fillStyle='#8f7349';g.fillRect(0,0,c.width,c.height);
    g.strokeStyle='#bf9f66';g.strokeRect(4,4,732,68);g.fillStyle='#29241a';g.font='28px Baskerville, Georgia, serif';g.textAlign='center';g.fillText('—  '+text+'  —',370,47);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  }

  async loadTexture(src,generation) {
    const tex=await this.textures.loadAsync(src);
    if(generation!==this.generation) {tex.dispose();return null;}
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  async addLayers(id,generation) {
    const data=window.SCENE3D_DATA[id];
    const background=await this.loadTexture(data.background,generation);
    if(!background) return;
    const back=new THREE.Mesh(new THREE.PlaneGeometry(12,7.5),new THREE.MeshStandardMaterial({map:background,color:id==='banquet'?'#b5ab98':'#ffffff',roughness:1,side:THREE.DoubleSide}));
    back.position.set(0,4.5,-.035);back.receiveShadow=true;back.userData.ownMaterial=true;this.root.add(back);
    let loaded=0;
    await Promise.all(data.layers.map(async (layer,i)=>{
      const tex=await this.loadTexture(layer.image,generation);if(!tex)return;
      const x0=Math.max(0,layer.x),y0=Math.max(0,layer.y),x1=Math.min(2400,layer.x+layer.w),y1=Math.min(1500,layer.y+layer.h);
      const w=(x1-x0)*.005,h=(y1-y0)*.005;
      const u0=(x0-layer.x)/layer.w,u1=(x1-layer.x)/layer.w,v0=1-(y1-layer.y)/layer.h,v1=1-(y0-layer.y)/layer.h;
      const geometry=new THREE.PlaneGeometry(w,h);
      const uv=geometry.attributes.uv;
      for(let n=0;n<uv.count;n++)uv.setXY(n,THREE.MathUtils.lerp(u0,u1,uv.getX(n)),THREE.MathUtils.lerp(v0,v1,uv.getY(n)));
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:tex,alphaTest:.22,side:THREE.DoubleSide,toneMapped:false}));
      let z=.15+(i/data.layers.length)*.67;
      let y=8.25-(y0+(y1-y0)/2)*.005;
      if(id==='cabinet') {
        const row=Math.max(0,Math.min(2,Math.floor((layer.y+layer.h-470)/480)));
        y=[5.805,3.381,.78][row]+h/2;
        z=.18+(i%5)*.15;
      }
      mesh.position.set(-6+(x0+(x1-x0)/2)*.005,y,z);
      mesh.castShadow=true;
      mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:.22,side:THREE.DoubleSide});
      const maskCanvas=document.createElement('canvas');maskCanvas.width=tex.image.width;maskCanvas.height=tex.image.height;
      const ctx=maskCanvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(tex.image,0,0);
      mesh.userData={oid:layer.oid,ownMaterial:true,selectable:layer.selectable,alpha:ctx.getImageData(0,0,maskCanvas.width,maskCanvas.height),layerIndex:i,u0,u1,v0,v1};
      this.root.add(mesh);this.pickables.push(mesh);
      loaded++;this.options.onProgress?.(loaded,data.layers.length);
    }));
    this.pickables.sort((a,b)=>a.userData.layerIndex-b.userData.layerIndex);
  }

  disposeRoot() {
    this.marker=null;
    const textures = new Set();
    this.root.traverse(o => {
      o.geometry?.dispose();
      o.customDepthMaterial?.dispose();
      if(o.userData.ownMaterial) {
        if(o.material.map) textures.add(o.material.map);
        o.material.dispose();
      }
    });
    textures.forEach(t=>t.dispose());
    this.root.clear();
  }

  resize() {
    const {width,height} = this.host.getBoundingClientRect();
    if(!width||!height) return;
    this.renderer.setSize(width,height);
    this.camera.aspect=width/height;
    this.camera.updateProjectionMatrix();
    const vf=THREE.MathUtils.degToRad(this.camera.fov);
    this.baseDistance=Math.max(10.6/(2*Math.tan(vf/2)),16.6/(2*Math.tan(vf/2)*this.camera.aspect));
  }

  loop() {
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const k of ['yaw','pitch','zoom']) this.angle[k]=THREE.MathUtils.lerp(this.angle[k],this.desired[k],reduced?1:.13);
    const d=this.baseDistance/this.angle.zoom;
    this.camera.position.set(this.target.x+Math.sin(this.angle.yaw)*Math.cos(this.angle.pitch)*d,this.target.y+Math.sin(this.angle.pitch)*d,this.target.z+Math.cos(this.angle.yaw)*Math.cos(this.angle.pitch)*d);
    this.camera.lookAt(this.target);
    if(this.marker) {
      const now=performance.now();
      if(now>this.markerUntil){this.root.remove(this.marker);this.marker.geometry.dispose();this.marker.material.dispose();this.marker=null;}
      else this.marker.material.opacity=.6+Math.sin(now*.004)*.25;
    }
    this.renderer.render(this.scene,this.camera);
  }

  reset() { this.desired={yaw:-.20,pitch:.08,zoom:1}; }
  front(on=true) { this.desired.yaw=on?0:-.20;this.desired.pitch=on?0:.08; }
  zoomBy(amount) { this.desired.zoom=THREE.MathUtils.clamp(this.desired.zoom+amount,.78,1.7); }
  orbit(yaw,pitch=.1) { this.desired.yaw=yaw;this.desired.pitch=pitch; }

  bind() {
    const canvas=this.renderer.domElement;
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0) return;
      this.drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,id:e.pointerId};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!this.drag) return;
      const drag=this.drag;
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5) drag.moved=true;
      if(drag.moved) {
        this.desired.yaw=THREE.MathUtils.clamp(this.desired.yaw-(e.clientX-drag.lastX)*.003,-.45,.45);
        this.desired.pitch=THREE.MathUtils.clamp(this.desired.pitch+(e.clientY-drag.lastY)*.002,-.14,.30);
        canvas.classList.add('dragging');
      }
      drag.lastX=e.clientX;drag.lastY=e.clientY;
    });
    canvas.addEventListener('pointerup',e=>{
      const drag=this.drag;this.drag=null;canvas.classList.remove('dragging');
      if(canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      if(drag&&!drag.moved&&this.ready) this.pick(e.clientX,e.clientY);
    });
    canvas.addEventListener('pointercancel',()=>{this.drag=null;canvas.classList.remove('dragging');});
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoomBy(-e.deltaY*.0006);},{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','0'].includes(e.key)) e.preventDefault();
      if(e.key==='ArrowLeft') this.desired.yaw=Math.max(-.45,this.desired.yaw-.06);
      if(e.key==='ArrowRight') this.desired.yaw=Math.min(.45,this.desired.yaw+.06);
      if(e.key==='ArrowUp') this.desired.pitch=Math.min(.30,this.desired.pitch+.04);
      if(e.key==='ArrowDown') this.desired.pitch=Math.max(-.14,this.desired.pitch-.04);
      if(e.key==='+') this.zoomBy(.1);
      if(e.key==='-') this.zoomBy(-.1);
      if(e.key==='0') this.reset();
    });
  }
  hitAt(clientX,clientY) {
    const rect=this.renderer.domElement.getBoundingClientRect();
    this.pointer.set((clientX-rect.left)/rect.width*2-1,-(clientY-rect.top)/rect.height*2+1);
    this.raycaster.setFromCamera(this.pointer,this.camera);
    for(const hit of this.raycaster.intersectObjects(this.root.children,false)) {
      if(!hit.object.isMesh)continue;
      const alpha=hit.object.userData.alpha;
      if(!alpha)return null;
      const x=Math.min(alpha.width-1,Math.max(0,Math.floor(hit.uv.x*alpha.width)));
      const y=Math.min(alpha.height-1,Math.max(0,Math.floor((1-hit.uv.y)*alpha.height)));
      if(alpha.data[(y*alpha.width+x)*4+3]>60) return hit.object;
    }
    return null;
  }
  pick(x,y) {const mesh=this.hitAt(x,y);this.options.onPick?.(mesh?.userData.oid||null,mesh,{x,y});}

  highlight(oid,duration=2500) {
    const mesh=this.pickables.find(m=>m.userData.oid===oid&&m.userData.selectable)||this.pickables.find(m=>m.userData.oid===oid);
    if(!mesh)return;
    if(this.marker){this.root.remove(this.marker);this.marker.geometry.dispose();this.marker.material.dispose();}
    const w=mesh.geometry.parameters.width,h=mesh.geometry.parameters.height;
    const points=[];
    for(let i=0;i<=80;i++){const a=i/80*Math.PI*2;points.push(new THREE.Vector3(Math.cos(a)*(w/2+.08),Math.sin(a)*(h/2+.08),0));}
    this.marker=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#e7c781',transparent:true,opacity:.8,depthTest:false}));
    this.marker.position.copy(mesh.position);this.marker.position.z+=.03;this.marker.renderOrder=20;
    this.markerUntil=performance.now()+duration;this.root.add(this.marker);
  }

  findPoint(oid) {
    // Test support: find an actually visible opaque pixel, including occlusion by other artifacts.
    this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld(true);
    const rect=this.renderer.domElement.getBoundingClientRect();
    for(const mesh of this.pickables.filter(m=>m.userData.oid===oid).reverse()) {
      const a=mesh.userData.alpha,{width:w,height:h}=mesh.geometry.parameters;
      const {u0,u1,v0,v1}=mesh.userData;
      const candidates=[];
      for(let y=3;y<a.height-3;y+=5)for(let x=3;x<a.width-3;x+=5){
        if(a.data[(y*a.width+x)*4+3]>220)candidates.push({x,y,dist:Math.hypot(x/a.width-.5,y/a.height-.5)});
      }
      candidates.sort((a,b)=>a.dist-b.dist);
      for(const p of candidates) {
        const u=p.x/a.width,vTex=1-p.y/a.height;
        if(u<u0||u>u1||vTex<v0||vTex>v1)continue;
        const v=mesh.localToWorld(new THREE.Vector3(((u-u0)/(u1-u0)-.5)*w,((vTex-v0)/(v1-v0)-.5)*h,0)).project(this.camera);
        if(Math.abs(v.x)>.98||Math.abs(v.y)>.98)continue;
        const x=rect.left+(v.x+1)*rect.width/2,y=rect.top+(1-v.y)*rect.height/2;
        if(this.hitAt(x,y)?.userData.oid===oid)return {x,y};
      }
    }
    return null;
  }
}

window.Cabinet3D=Cabinet3D;
