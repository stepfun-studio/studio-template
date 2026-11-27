import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildModel } from './model.js';
import { ROOMS } from './data.js';
import { H, FLOORS, ROOF_Y, GROUND_Y, VIEW, DESK_VIEW, ROOM, ATTIC } from './layout.js';
import { C } from './primitives.js';
import { batch } from './batch.js';
import { applyEnvironment } from './exterior.js';
import { createPost, inverseToneMapped, STYLES } from './post.js';
import { createWalker, extractColliders, buildInteriorShell, EYE } from './walk.js';
import { buildStreet } from './street.js';
import { STAGE, CLIP_FAR, stageGroup } from './stage.js';
import { compile } from './compile.js';
import { design } from './design301.js';
import { game, PALETTE_401 } from './game401.js';
import { music } from './music501.js';
import { director } from './director601.js';
import { arch701 } from './arch701.js';
import { writer101 } from './writer101.js';
import { science801 } from './science801.js';
import { attic } from './attic.js';
import { atticUI } from './attic-ui.js';
import { buildAtticShell } from './attic-shell.js';
import { createCapture } from './capture.js';
import { SHOTS, planTour, captureText as ct } from './capture-tour.js';
import { createVista } from './vista.js';
import { pickVisibleRoom } from './room-picking.js';
import { planBuildingTour } from './building-tour.js';
import { clearEntryView } from './entry-view.js';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.hash.slice(1));
let renderer;
// 后期开着时画面先画进带 4×MSAA 的离屏缓冲，屏幕本身只画一张全屏四边形：默认帧缓冲不必再开抗锯齿（省一份多重采样解析）
try { renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:params.get('post')==='0'}); }
catch(e) { console.error(e);window.__glError=String(e&&e.message||e); $('error').hidden=false; throw new Error('WebGL unavailable'); }
// 像素比上限：默认 1.75；连续掉帧时自动降一档（见 govern），不再升回来，避免来回抖
const Q={cap:1.75,win:[],cool:0};
const prWanted=()=>Math.min(devicePixelRatio,Q.cap);
renderer.setPixelRatio(prWanted());renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.localClippingEnabled=true;   // 601：升降布景穿过天花/台板时裁掉台外的部分
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;

// ——— 镜头 ———
// 微缩感来自长焦：14° 视角几乎没有透视变形，像在桌边俯看模型；走进房间时拉到 68°，回到人眼。
const FOV_MODEL=14, FOV_EYE=68;
const scene=new T.Scene();
const paperLinear=inverseToneMapped(C.paper,renderer.toneMappingExposure), paperDirect=new T.Color(C.paper);
const camera=new T.PerspectiveCamera(FOV_MODEL,innerWidth/innerHeight,1,1000);
const controls=new OrbitControls(camera,$('scene'));controls.enableDamping=true;controls.dampingFactor=.09;
controls.minPolarAngle=.08;controls.maxPolarAngle=Math.PI*.52;controls.enablePan=false;

scene.add(new T.HemisphereLight('#fff7e9','#adb3a8',1.65));
const sun=new T.DirectionalLight('#fff0d9',2.6);sun.position.set(-25,48,35);sun.castShadow=true;
sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?2048:4096);
// 阴影范围随舞台切换：街角要罩住邻楼与两条街，办公桌只需楼和桌面道具（精度更高）
const SHADOW={desk:{left:-35,right:35,top:40,bottom:-25,far:140},street:{left:-62,right:62,top:62,bottom:-48,far:200}};
Object.assign(sun.shadow.camera,SHADOW.desk);
sun.shadow.normalBias=.04;sun.shadow.bias=-.0001;sun.target.position.set(0,12,0);scene.add(sun,sun.target);
const rim=new T.DirectionalLight('#dce9f5',.9);rim.position.set(20,24,-20);scene.add(rim);
// 只接收阴影的地面：背景纸色从任何角度都连续，不会出现地平线色带
const floor=new T.Mesh(new T.PlaneGeometry(500,500),new T.ShadowMaterial({color:'#4a4030',opacity:.2}));
floor.rotation.x=-Math.PI/2;floor.position.y=GROUND_Y-.04;floor.receiveShadow=true;scene.add(floor);

const model=buildModel(params.has('gray'));scene.add(model.root);arch701.setEnv(applyEnvironment(model.exterior,renderer));
// 桌面道具与底座只属于"办公桌"世界：合批前换成带舞台裁切的材质副本
stageGroup(model.tabletop,'desk');stageGroup(model.plinth,'desk');
const DES=2;
design.prepare(model.rooms[DES]);                         // 301：静态物件的点选包围盒（合批后就没了）
const colliders=model.rooms.map(extractColliders);       // 合批前提取
model.architecture.remove(model.facade);
batch(model.architecture);batch(model.facade);model.architecture.add(model.facade);
model.rooms.forEach(batch);
const street=buildStreet(params.has('gray'));scene.add(street);batch(street);
STAGE.uPaper.value.copy(paperLinear);
// 窗景：走进任何一层时窗外是同一条巴黎街，每层一个时段（vista.js）；#novista 关掉
const vista=createVista({street,paper:paperLinear});scene.add(vista.group,vista.sky);
const shells=ROOMS.map((r,i)=>{const s=buildInteriorShell(r.color,i===0);s.visible=false;model.rooms[i].add(s);return s;});

const post=createPost(renderer);
post.enabled=params.get('post')!=='0';
// 201 字符构筑：光标与字符雨在合批之后单独挂上（灰模没有家具，不启用）
const ENG=1, has201=!params.has('gray');
if(has201)compile.attach(model.rooms[ENG],post.uniforms.tGlyphs.value);
design.attach(model.rooms[DES]);                           // 301：光标、评论、选框、标注
design.onGo=i=>selectRoom(i);                              // 301 的门：原型跳转到 401
const GAME=3;
game.attach(model.rooms[GAME]);                             // 401：屏幕、HUD、小地图
post.palette401(PALETTE_401);
const MUS=4;
music.attach(model.rooms[MUS]);                            // 501：声波、网格山、频谱墙
const DIR=5;
director.attach(model.rooms[DIR],scene);                    // 601：布景、大幕、聚光
const ARC=6;                                                // 701：进入单间时木构一块块落下搭起来
const WRI=0;
writer101.attach(model.rooms[WRI]);                         // 101：稿纸、笔尖、飞字、窗景、书
const SCI=7;
science801.attach(model.rooms[SCI]);                        // 801：DNA、光点、望远镜、公式星座、一镜到底
const ATT=FLOORS;
// 独立页 attic.html（构建时给 body 加 data-solo）：只有顶楼这一间，没有全景可回
const SOLO=document.body.hasAttribute('data-solo');
attic.attach(model.rooms[ATT]);                             // 顶楼：留给下一位住户——底部家具库挑家具（生活 + 七种职业），摆够六件光点飞进灯
const atticMenu=atticUI(attic,$,{onFold:()=>atticReframe()});
// 顶楼第一人称：前段斜顶 + 前山墙（法式落地门）只在走进去时出现；圆窗 / 天窗的浅色圆盘那时收掉，透出窗外的天
const atticShell=buildAtticShell();atticShell.visible=false;model.rooms[ATT].add(atticShell);
const atticPanes=[];model.rooms[ATT].traverse(o=>{if(o.isMesh&&o.material?.userData?.pane)atticPanes.push(o);});
// 斜顶内面朝下、前山墙内面背着太阳，只吃到半球光偏绿的地面色：走进去时给白墙补一层暖色自发光（和楼层天花同一配方）
const atticWhite=new Set();model.rooms[ATT].traverse(o=>{const m=o.material;if(o.isMesh&&m?.isMeshStandardMaterial&&!m.map&&m.color.getHex()===new T.Color(C.white).getHex())atticWhite.add(m);});
function atticGlow(on){for(const m of atticWhite){m.emissive.set(on?'#e9dcc4':'#000000');m.emissiveIntensity=on?.4:1;}}
// 顶楼可走范围（人体中心）：两侧走到净高约 2.5m 处为止（再往外斜顶压头），前后到山墙内面
const ATTIC_AREA={x0:ATTIC.cx-4.05,x1:ATTIC.cx+4.05,z0:ATTIC.z0+.05+walkerR(),z1:ATTIC.z1-ATTIC.t-.05-walkerR()};
function walkerR(){return .28;}
const cosmicBg=new T.Color('#02060b');
post.uniforms.uPMin.value.set(ROOM.x0-.015,-.004,ROOM.z0-.015);
post.uniforms.uPMax.value.set(ROOM.x1+.01,ROOM.wallH+.012,ROOM.z1+.055);
post.uniforms.uRMin.value.set(ROOM.x0-.015,-.004,ROOM.z0-.015);   // 楼板前沿和门牌不字符化：201 坐在真实的楼板上
post.uniforms.uRMax.value.set(ROOM.x1+.01,ROOM.wallH+.012,ROOM.z1+.055);
const walker=createWalker(camera,$('scene'));
const filming={locked:false,station:null,route:null,elapsed:0,active:false,scope:'room',floor:null,fade:0,visited:[]};
// Capture is available on all floors; station selection and tours explicitly own the camera.
let shotHidden=[],prRestore=false;
// Still capture temporarily raises DPR to 3 for the promotional attic, 2 elsewhere;
// 总像素夹在桌面 16MP、手机 8MP 以内（手机显存小，后期管线还有几张同尺寸缓冲）。
// 拍完下一帧开头再恢复（同一帧里改尺寸会清空画布，闪一下白）；期间画质调节暂停，不把这一帧的慢算成卡顿。
function shotPR(){
  const want=selected===ATT?3:2,px=innerWidth*innerHeight,cap=Math.sqrt((mobile()?8e6:16e6)/px);
  const pr=Math.max(renderer.getPixelRatio(),Math.min(want,cap,mobile()?2.5:3));
  if(pr<=renderer.getPixelRatio())return;
  renderer.setPixelRatio(pr);renderer.setSize(innerWidth,innerHeight);post.resize();
}
const capture=createCapture({canvas:renderer.domElement,$,
  label:()=>selected>=0?`${ROOMS[selected].no} ${ROOMS[selected].name}`:'全景',
  stations:()=>[ct(...SHOTS[selected].hero),ct(...SHOTS[selected].detail),selected===ATT?ct('晚霞窗景','Sunset window'):ct('窗边风景','Window view')],
  stationHint:i=>i===0?ct(...SHOTS[selected].why):i===1?ct('人眼高度对准创作主体，机位会避开家具。','Eye-level framing of the creative subject, clear of furniture.'):ct('从室内看向窗外，留下这一层独有的光线。','Look out from inside and capture this floor’s distinctive light.'),
  selectFreeView, selectStation, releaseStation, prepareTour,canBuilding:!SOLO,canRoom:()=>selected>=0,
  beginTour:()=>{
    filming.active=true;filming.elapsed=0;filming.floor=null;filming.visited=[];
    if(filming.scope==='building'){
      clearEntryURL();
      compile.reset(true);design.reset(true);game.reset(true);music.reset(true);director.reset(true);writer101.reset(true);science801.reset(true);arch701.finish();
      home(true,true);controls.enabled=false;filming.introEye=camera.position.clone();filming.introTarget=controls.target.clone();
    }
    else setFilmingInterior();
    applyTourPose(0);
  },
  endTour:()=>{if(!filming.active)return;filming.active=false;filming.fade=0;$('tour-transition').style.opacity=0;
    if(mode==='walk'){const look=camera.position.clone().add(camera.getWorldDirection(new T.Vector3()));walker.place(camera.position,look);resumeCaptureWalk();}else controls.enabled=true;},
  overlay:()=>({fade:filming.fade,caption:filming.active&&filming.scope==='building'?(selected<0?ct('开发者公寓 · 街角启程','Developer Apartments · Arrival'):`${ROOMS[selected].no} · ${ROOMS[selected].name}`):''}),
  onRecording:on=>{document.body.toggleAttribute('data-recording',on);for(const el of document.querySelectorAll('header,aside,footer,#attic-cta'))el.inert=on;},
  crop:()=>filming.active?null:mode==='room'&&selected>=0?(camHold?{x:0,y:0,w:innerWidth,h:innerHeight}:shotCrop(selected===ATT?ATTIC_PTS:ROOM_PTS)):null,
  beforeShot:photo=>{shotHidden=[...attic.spots.flatMap(s=>[s.mk,s.cap]),attic.pill,attic.ghost].filter(o=>o.visible);shotHidden.forEach(o=>o.visible=false);if(photo)shotPR();},
  afterShot:photo=>{shotHidden.forEach(o=>o.visible=true);shotHidden=[];if(photo)prRestore=true;},
  onOpen:()=>{controls.enabled=false;if(mode==='walk')walker.setEnabled(false);},
  onClose:()=>{controls.enabled=(mode==='room'||mode==='overview')&&!filming.locked;resumeCaptureWalk();}});

function resumeCaptureWalk(){
  if(mode!=='walk'||filming.locked||filming.active||capture.open)return;
  if(selected===GAME&&game.built){if(!game.live?.walk)game.enterWalk();walker.setColliders(colliders[GAME]);walker.setPhysics(game.physics());}
  walker.setEnabled(true);
}

function quietCaptureScene(){
  glide=null;freezeT=null;trans=null;releaseCam();settle();
  compile.reset(compile.compiled);game.finish();music.finish();director.finish();arch701.finish();writer101.finish();science801.finish();design.reset(design.done||design.t!=null);design.clearPick();
}
function roomObstacles(index){
  let obstacles=index===ATT?attic.colliders():colliders[index];
  if(index===GAME&&game.built)obstacles=[...obstacles,...game.physics().solids().filter(s=>s[1]<1.75&&s[4]>.2).map(s=>[s[0],s[2],s[3],s[5],s[1],s[4]])];
  return obstacles;
}
function prepareTour(scope='room'){
  if(scope==='building'&&!SOLO){
    quietCaptureScene();attic.settle();
    const routes=ROOMS.map((_,i)=>planTour(i,roomObstacles(i),new T.Vector3(i===ATT?ATTIC.cx:ROOM.cx,EYE,2.55)));
    filming.scope='building';filming.route=planBuildingTour(routes);return filming.route;
  }
  if(selected<0)throw new Error('NO_ROOM');
  quietCaptureScene();walker.setPhysics(null);walker.setArea(selected===ATT?ATTIC_AREA:null);
  if(selected===ATT)attic.settle();
  let obstacles=roomObstacles(selected);
  // Generated 401 platforms are dynamic and not present in the pre-batch furniture list.
  walker.setColliders(obstacles);
  const entry=selected===ATT?new T.Vector3(ATTIC.cx,EYE,2.55):walker.entryPose().eye;
  filming.scope='room';filming.route=planTour(selected,obstacles,entry);return filming.route;
}
function setFilmingInterior(){
  quietCaptureScene();mode='walk';controls.enabled=false;walker.setEnabled(false);walker.setPhysics(null);
  if(selected===ATT)attic.setWalk(true);
  camera.fov=FOV_EYE;camera.updateProjectionMatrix();updateUI();
}
function selectStation(index){
  if(selected<0)return;
  quietCaptureScene();filming.locked=true;filming.station=index;
  if(index===0&&selected!==ATT){
    leaveWalk();mode='room';
    const dir=new T.Vector3(...SHOTS[selected].dir).normalize();
    const panel=$('cap-options').getBoundingClientRect();
    const bounds=mobile()&&panel.height?{l:innerWidth*.06,r:innerWidth*.94,t:100,b:Math.max(180,panel.top-16)}:compact()?freeRect(selected===ATT?'attic':'room'):{l:innerWidth*.2,r:innerWidth*.77,t:innerHeight*.14,b:innerHeight*.78};
    const pose=fitPose(selected===ATT?ATTIC_PTS:ROOM_PTS,selected===ATT?ATTIC_TARGET:ROOM_TARGET,dir,bounds);
    frame(pose.target,pose.dir,pose.half);setDollyRange();updateUI();
  }else{
    const route=prepareTour(),s=route.stops[index===0?0:index===1?1:3];setFilmingInterior();walker.place(s.eye,s.target);
  }
  if(index===0&&selected!==ATT)settle();controls.enabled=false;walker.setEnabled(false);
}
function selectFreeView(){
  // A cinematic must relinquish the camera without snapping back to its opening pose.
  if(camHold){
    const owner=holder();if(owner?.t!=null)owner.freeze(owner.t);
    const distance=Math.max(1,camera.position.distanceTo(controls.target));
    controls.target.copy(camera.position).addScaledVector(camera.getWorldDirection(new T.Vector3()),distance);
    camHold=null;setDollyRange();
  }
  glide=null;releaseStation();
}
function releaseStation(){filming.locked=false;filming.station=null;controls.enabled=(mode==='room'||mode==='overview')&&!capture.open;resumeCaptureWalk();}
function applyTourPose(seconds){
  const p=filming.route.sample(seconds);
  if(filming.scope==='building'){
    filming.fade=p.fade;$('tour-transition').style.opacity=p.fade;
    if(p.floor<0){const d=filming.introEye.clone().sub(filming.introTarget);d.applyAxisAngle(new T.Vector3(0,1,0),p.introProgress*.06);camera.position.copy(filming.introTarget).add(d);camera.lookAt(filming.introTarget);return p;}
    if(filming.floor!==p.floor){selectRoom(p.floor,true);setFilmingInterior();walker.setArea(p.floor===ATT?ATTIC_AREA:null);walker.setColliders(roomObstacles(p.floor));filming.floor=p.floor;filming.visited.push(p.floor);}
  }
  camera.position.copy(p.eye);camera.quaternion.copy(p.quaternion);return p;
}

// ——— 取景 ———
const tmp=new T.Vector3();
const halfTan=fov=>Math.tan(T.MathUtils.degToRad(fov)/2);
const mobile=()=>innerWidth<600;
// 多端布局（与 template.html 的媒体查询同源）：
// stack 竖屏堆叠（手机竖屏 / 平板竖屏：住户条在底部）· short 横屏矮屏（手机横屏：索引收成右侧窄列）
const Q_STACK=matchMedia('(max-width:600px),(orientation:portrait) and (max-width:1100px)'),Q_SHORT=matchMedia('(orientation:landscape) and (max-height:500px)');
const stackL=()=>Q_STACK.matches,shortL=()=>!Q_STACK.matches&&Q_SHORT.matches,compact=()=>Q_STACK.matches||Q_SHORT.matches;
// 全景时画面半高（世界单位）：街角留出楼前的人行道与路口
const span=()=>{const a=innerWidth/innerHeight;return mobile()?24/a:22.6;};
// 由"看向哪里、从哪个方向、画面半高多少"求相机位置
function frame(target,dir,halfH,fov=FOV_MODEL){
  camera.fov=fov;camera.updateProjectionMatrix();
  controls.target.copy(target);
  camera.position.copy(target).addScaledVector(dir.clone().normalize(),halfH/halfTan(fov));
  camera.lookAt(target);
}
const DIRS={
  home:new T.Vector3(28.4,13.9,69), front:new T.Vector3(0,0,1), top:new T.Vector3(0,1,.0001),
  back:new T.Vector3(1.4,5.9,-90), left:new T.Vector3(-88.6,7.9,0), right:new T.Vector3(91.4,7.9,0),
  room:new T.Vector3(7.2,10,23),
  attic:new T.Vector3(5,6.2,23),
  // 办公桌：比街角抬高、略退后，像坐在工位前低头看——桌面、前沿与右手边的鼠标都要进画面
  desk:new T.Vector3(28.4,24,69),
};
// 两个世界各自的全景取景：{看向哪里, 从哪个方向, 画面半高}
const HOME={
  street:()=>({target:new T.Vector3(...VIEW.target),dir:DIRS.home.clone().normalize(),half:span()}),
  desk:()=>{const v=mobile()?DESK_VIEW.mobile:DESK_VIEW;return{target:new T.Vector3(...v.target),dir:DIRS.desk.clone().normalize(),half:span()*v.zoom};},
};
// 平板竖屏：底部住户条 + 页脚占掉约 1/5 高，整栋楼略缩小并上移到标题与住户条之间（手机 / 桌面取景不变）
const homeView=()=>{
  const v=HOME[stage.world](),st=stackL()&&!mobile(),sh=shortL();
  if(!st&&!sh)return v;
  const F=freeRect('home'),W=innerWidth,Ht=innerHeight;
  if(st)v.half*=T.MathUtils.clamp(Ht/(F.b-F.t+80),1,1.2);
  fitCam.copy(camera);fitCam.position.copy(v.target).addScaledVector(v.dir,v.half/halfTan(FOV_MODEL));fitCam.lookAt(v.target);fitCam.updateMatrixWorld();
  const right=new T.Vector3().setFromMatrixColumn(fitCam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(fitCam.matrixWorld,1),k=2*v.half/Ht;
  if(st)v.target.addScaledVector(up,((F.t+F.b)/2-Ht/2)*k);
  else v.target.addScaledVector(right,(W/2-(F.l+F.r)/2)*k);   // 横屏手机：楼移到右侧索引左边那块的中间
  return v;
};
const homeSpan=()=>homeView().half;
const ROOM_TARGET=new T.Vector3(-2.2,1,0);
// 顶楼取景：不靠手调系数，而是把阁楼轮廓（地板四角、矮墙、折线斜顶、平顶、穹顶半球）
// 真实投影一遍，缩放 + 平移到"菜单上方那块空白"里；菜单展开 / 折叠 / 手机都按同一规则算
const ATTIC_TARGET=new T.Vector3(ATTIC.cx,2.3,-.3);   // 轨道旋转的中心（只取它的深度，画面位置由拟合决定）
const ATTIC_PTS=(()=>{
  const A=ATTIC,p=[],X=d=>A.cx+d,dy=A.flat[1]+A.dome.drum,R=A.dome.r+.06;
  const o=.3;                                            // 墙厚 + 斜顶板 + 石板瓦：轮廓线往外让一圈
  for(const z of [A.z0,A.z1])for(const s of [-1,1])p.push([X(s*(A.hw+o)),-A.t,z],[X(s*(A.hw+o)),A.knee+o,z]);
  for(const z of [A.z0,A.zR])for(const s of [-1,1])p.push([X(s*(A.brk[0]+o)),A.brk[1]+o,z],[X(s*A.flat[0]),A.flat[1]+o,z]);
  for(let i=0;i<=6;i++)for(let j=0;j<12;j++){const a=Math.PI/2*i/6,b=Math.PI*2*j/12,c=Math.cos(a);
    p.push([X(R*c*Math.cos(b)),dy+R*Math.sin(a),A.dome.z+R*c*Math.sin(b)]);}
  p.push([X(0),dy+R+.12,A.dome.z]);                    // 穹顶天窗圈
  return p.map(v=>new T.Vector3(...v));
})();
// 画面里可用来放阁楼的空白（像素）：左右避开标题栏与住户索引，下沿避开家具库
function atticFree(){
  if(compact())return freeRect('attic');
  const W=innerWidth,Ht=innerHeight,el=$('attic-cta'),hid=el.hidden;
  el.hidden=false;const c=el.getBoundingClientRect();el.hidden=hid;   // 刚进顶楼时菜单还没显示：临时放出来量一下（同步，不会闪）
  const bottom=(c.height>0&&c.top>Ht*.3?c.top:Ht*.9)-(mobile()?10:16);
  return mobile()?{l:W*.05,r:W*.95,t:Ht*.2,b:bottom}:{l:W*.19,r:W*.8,t:Math.max(18,Ht*.035),b:bottom};
}
// 紧凑布局（竖屏 / 横屏手机、平板竖屏）：直接量页面上这一刻要显示的标注，画面里剩下的那块就是取景框。
// 进房间时 data-mode 还没切过去：临时切一下再量（同步完成，不会闪）。桌面仍用上面那套固定比例（布局不变）
function freeRect(kind){
  const W=innerWidth,Ht=innerHeight,b=document.body,m0=b.dataset.mode,a0=b.hasAttribute('data-attic'),cta=$('attic-cta'),cap=$('cap'),h0=cta.hidden,c0=cap.hidden;
  b.dataset.mode=kind==='home'?'overview':'room';b.toggleAttribute('data-attic',kind==='attic');
  if(kind==='attic')cta.hidden=false;if(kind!=='home')cap.hidden=false;   // 单间都有拍照条
  const R=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return r.width>1&&r.height>1?r:null;};
  const hd=R('header'),as=R('aside'),nt=R('.note'),ft=R('footer'),ca=kind==='attic'?R('#attic-cta'):null,cp=kind!=='home'?R('#cap'):null;
  b.dataset.mode=m0;b.toggleAttribute('data-attic',a0);cta.hidden=h0;cap.hidden=c0;
  const lo=(...r)=>Math.min(...r.filter(v=>v!=null)),hi=(...r)=>Math.max(...r.filter(v=>v!=null));
  let F;
  if(stackL())F={l:W*.04,r:W*.96,t:hi(16,hd?.bottom,cp?.bottom)+10,b:lo(Ht-16,nt?.top,ca?.top,as?.top,ft?.top)-10};
  else{   // short：标题 + 说明在左栏，住户索引在右栏，页脚 / 家具库在下
    const left=nt?nt.right:null;
    F={l:hi(12,left)+12,r:lo(W-12,as?.left,cp?.left)-12,t:left!=null?12:hi(12,hd?.bottom)+6,b:lo(Ht-12,ca?.top,ft?.top)-8};
  }
  if(F.b-F.t<60)F.t=F.b-60;   // 兜底：再挤也留一条能看的画面
  return F;
}
const fitCam=new T.PerspectiveCamera();
// 单间（非顶楼）的外轮廓：房间盒子 + 楼板厚度 + 往右后方的投影
// 墙顶再往上、往右留一圈：301 的悬浮对话气泡、401 的问号砖会探出墙头
const ROOM_PTS=(()=>{const p=[];for(const x of [ROOM.x0-.3,ROOM.x1+.4])for(const y of [-.35,ROOM.wallH+.2])for(const z of [ROOM.z0-.1,ROOM.z1+.3])p.push(new T.Vector3(x,y,z));
  for(const z of [ROOM.z0,ROOM.z1])p.push(new T.Vector3(ROOM.x1+1.2,ROOM.wallH+.9,z),new T.Vector3(ROOM.x0,ROOM.wallH+.9,z));return p;})();
// 把一组轮廓点投影后缩放 + 平移进取景框 F（透视下近大远小，迭代几次收敛）
function fitPose(pts,t0,dir,F){
  const W=innerWidth,Ht=innerHeight,v=new T.Vector3();
  let t=t0.clone(),half=5;
  fitCam.copy(camera);fitCam.fov=FOV_MODEL;fitCam.aspect=W/Ht;fitCam.updateProjectionMatrix();
  for(let it=0;it<4;it++){
    fitCam.position.copy(t).addScaledVector(dir,half/halfTan(FOV_MODEL));fitCam.lookAt(t);fitCam.updateMatrixWorld();
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const p of pts){v.copy(p).project(fitCam);const x=(v.x+1)/2*W,y=(1-v.y)/2*Ht;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    const s=Math.min((F.r-F.l)/(x1-x0),(F.b-F.t)/(y1-y0)),k=Ht/(2*half);
    const right=new T.Vector3().setFromMatrixColumn(fitCam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(fitCam.matrixWorld,1);
    t.addScaledVector(right,((x0+x1)/2-(F.l+F.r)/2)/k).addScaledVector(up,((F.t+F.b)/2-(y0+y1)/2)/k);
    half/=s;
  }
  return{target:t,dir,half};
}
function atticPose(dir=DIRS.attic){
  dir=dir.clone().normalize();
  if(compact())return fitPose(ATTIC_PTS,ATTIC_TARGET,dir,atticFree());
  const F=atticFree(),W=innerWidth,Ht=innerHeight,v=new T.Vector3();
  let t=ATTIC_TARGET.clone(),half=5;
  fitCam.copy(camera);fitCam.fov=FOV_MODEL;fitCam.aspect=W/Ht;fitCam.updateProjectionMatrix();
  for(let it=0;it<4;it++){                               // 透视下近大远小，迭代几次收敛
    fitCam.position.copy(t).addScaledVector(dir,half/halfTan(FOV_MODEL));fitCam.lookAt(t);fitCam.updateMatrixWorld();
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const p of ATTIC_PTS){v.copy(p).project(fitCam);const x=(v.x+1)/2*W,y=(1-v.y)/2*Ht;
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    const s=Math.min((F.r-F.l)/(x1-x0),(F.b-F.t)/(y1-y0)),k=Ht/(2*half);   // k：每世界单位多少像素
    const right=new T.Vector3().setFromMatrixColumn(fitCam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(fitCam.matrixWorld,1);
    t.addScaledVector(right,((x0+x1)/2-(F.l+F.r)/2)/k).addScaledVector(up,((F.t+F.b)/2-(y0+y1)/2)/k);
    half/=s;
  }
  return{target:t,dir,half};
}
// 单间拍照 / 录像的取景框：房间 / 阁楼轮廓投影的外接矩形，四周留白（capture 再把它补成 3:4 竖幅）
function shotCrop(pts){
  const v=new T.Vector3();let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const p of pts){v.copy(p).project(camera);const x=(v.x+1)/2*innerWidth,y=(1-v.y)/2*innerHeight;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  const pad=.08*Math.max(x1-x0,y1-y0);x0-=pad;x1+=pad;y0-=pad;y1+=pad*1.3;
  return{x:x0,y:y0,w:x1-x0,h:y1-y0};
}
const roomPose=(i,dir=DIRS.room)=>i===ATT?atticPose(dir):compact()?fitPose(ROOM_PTS,ROOM_TARGET,dir.clone().normalize(),freeRect('room')):{target:ROOM_TARGET,dir:DIRS.room,half:roomHalf()};
// 菜单折叠 / 展开时平滑改取景（保留用户转到的角度）
let glide=null;
function atticReframe(){
  if(selected!==ATT||mode!=='room')return;
  const dir=camera.position.clone().sub(controls.target).normalize(),r=atticPose(dir);
  glide={t0:controls.target.clone(),p0:camera.position.clone(),t:r.target,p:r.target.clone().addScaledVector(dir,r.half/halfTan(camera.fov)),k:0};
}
// 单间取景：竖屏时按宽度装下整间（房间斜看约 18 个单位宽，含投影）
const roomHalf=()=>Math.max(21/2.65,9.4/(innerWidth/innerHeight));
let baseDist=1;
function setDollyRange(){const d=camera.position.distanceTo(controls.target);baseDist=d;controls.minDistance=d/3;controls.maxDistance=d/.7;}

// ——— 状态 ———
// overview 全景 · room 单间 · enter/exit 微缩↔人眼过渡 · walk 第一人称
let mode='overview',open=true,selected=-1,trans=null,freezeT=null;
const initialNote=['01—08',['推开门，','世界被重新画一遍。'],$('note-desc').textContent,'打开的立面像书的封面。\n从纸与文字出发，逐层走向宇宙。'];
// 标题 = [主标题, 副标题]：名称与画风分两行，避免中文孤字断行
function setNote([no,[title,sub],desc,moment]){
  $('note-no').textContent=no;$('note-desc').textContent=desc;$('note-moment').textContent=moment;
  const h=$('note-title');h.textContent=title;
  if(sub){const s=document.createElement('small');s.textContent=sub;h.append(s);}
}
const HELP={orbit:'拖动旋转 · 滚轮缩放 · H 隐藏标注',room:'拖动旋转 · 双击或 E 走进房间',engineer:'拖动旋转 · 点屏幕或悬浮窗重新编译 · 双击/E 走进',design:'拖动旋转 · 点选物体 · 双击/E 走进',game:'拖动旋转 · 点金币 / 问号砖 / 小怪 · 双击/E 走进去玩',music:'拖动旋转 · 点打击垫 / 琴键 / 太阳 · 双击/E 走进',director:'拖动旋转 · 点大幕重新开演 · 双击/E 走上舞台',arch:'拖动旋转 · R 重新搭建 · 双击或 E 走进房间',writer:'拖动旋转 · 点书架上的书读一本 · 点稿纸重写 · 双击/E 走进',science:'拖动 DNA 旋转 · 点望远镜看星球 · 点公式墙 · 点屏幕重播 · 双击/E 走进',attic:'底部家具库挑一件 · 点地上的 ＋ 先选位置 · 点家具可收起',walk:'WASD / 方向键 移动 · 拖动环顾 · Shift 快走 · Esc 退出',play:'WASD 移动 · 空格跳 · 拖动环顾 · 踩小怪 · 顶问号砖 · 摸旗杆过关 · Esc 退出'};
function updateUI(){
  $('cutaway').setAttribute('aria-pressed',selected===-1&&open);
  $('exterior').setAttribute('aria-pressed',selected===-1&&!open);
  // 页脚：整栋楼时给「剖开看 / 看外观」分段开关；进了房间换成「← 整栋楼」+ 主按钮「走进房间 →」（漫游中变「← 走出房间」）
  $('seg').hidden=selected>=0;$('home').hidden=selected<0;
  const inside=mode==='walk'||mode==='enter';
  $('walk').hidden=selected<0;
  $('walk').querySelector('.t').textContent=inside?'走出房间':'走进房间';
  $('walk').title=inside?'回到模型视角（Esc）':'以第一人称走进去逛（双击 / E）';
  $('walk').setAttribute('aria-pressed',mode==='walk');
  $('walk').dataset.dir=inside?'out':'in';
  // 页脚的房号与「重播」用当前房间的颜色（整栋楼剖开时是 201 的编译）
  document.querySelector('footer').style.setProperty('--room-color',ROOMS[selected>=0?selected:ENG]?.color??'');
  document.querySelectorAll('[data-room]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.room)===selected));
  const g4=selected===GAME&&game.built,m5=selected===MUS&&music.built,d6=selected===DIR&&director.built,a7=selected===ARC,w1=selected===WRI&&writer101.built,s8=selected===SCI&&science801.built;
  $('help').textContent=mode==='walk'?(g4?HELP.play:HELP.walk):selected===ATT?HELP.attic:selected===DES&&design.built?HELP.design:g4?HELP.game:m5?HELP.music:d6?HELP.director:a7?HELP.arch:w1?HELP.writer:s8?HELP.science:selected===ENG&&has201?HELP.engineer:selected>=0?HELP.room:HELP.orbit;
  document.body.dataset.mode=mode;
  document.body.toggleAttribute('data-attic',selected===ATT&&mode==='room');   // 顶楼单间：CSS 据此给家具库 / 拍照条让位
  // 探索进度：看过的房间打点；九间看完、还没揭晓时给一条提示
  $('seen').textContent=`已探索 ${seen.size}/${ROOMS.length}`;
  document.querySelectorAll('[data-room]').forEach(b=>b.toggleAttribute('data-seen',seen.has(Number(b.dataset.room))));
  $('reveal-hint').hidden=!(allSeen()&&!stage.revealed&&stage.world==='street'&&mode==='room'&&selected!==ATT);   // 顶楼底部是家具库，提示条会压住卡片
  $('world').hidden=!stage.revealed||mode==='walk'||mode==='enter'||mode==='exit';
  $('world').textContent=stage.world==='street'?'放回桌面':'回到街角';
  $('world').disabled=!!stage.anim;
  // 重新编译：201 看得见的时候才有（剖开的全景、201 单间、走进 201）
  // 301 单间里同一个按钮变成"重新对齐"（重播共创）
  const des=selected===DES&&design.built;
  $('recompile').hidden=!des&&!((g4||m5||d6||a7||w1||s8)&&mode==='room')&&(!has201||!(selected===ENG||(selected<0&&open)));
  // 文案统一成「↻ 重播」+ 房号（第一次来的人一眼知道是"再看一遍"）；每间房各自的说法留在悬停提示里
  $('recompile').querySelector('.rc-no').textContent=des?'301':s8?'801':w1?'101':a7?'701':d6?'601':m5?'501':g4?'401':'201';
  $('recompile').title=des?'301：从一张草稿，到整间房自动对齐（R）':s8?'801：蛋白质折叠，一镜到底拉远到星空（R）':w1?'101：笔尖补完半句话，春天从纸上长出来（R）':a7?'701：木构从上方一块块落下，柱、额、斗拱依次搭起（R）':d6?'601：大幕拉开，一个片场换出三个世界（R）':m5?'501：从一段节拍，长成一整个世界（R）':g4?'401：空白关卡 → AI 生成 → 溢出屏幕铺满房间（R）':'201：一行代码，编译整个房间（R）';
  document.body.dataset.world=stage.world;
  // 顶楼：引导按钮与进度
  const at=selected===ATT&&mode==='room'&&attic.built;
  $('attic-cta').hidden=!at;
  if(!at&&atticHover){atticHover=false;attic.hover(null);document.body.style.cursor='';}
  if(at)atticMenu.sync();
  // 顶楼：整栋版给「单独打开这间」，独立页给「复制分享链接」，并把布置写进地址栏（地址本身就能分享 / 收藏）
  $('attic-solo').hidden=SOLO||!at;
  $('attic-share').hidden=!SOLO||mode!=='room'||!attic.count;
  if(SOLO&&attic.built&&!attic.clearing){const c=attic.code(),h=c?'#attic='+c:'';if(location.hash!==h)history.replaceState(null,'',location.pathname+location.search+h);}
}
const atticLink=page=>page+(attic.code()?(page.includes('#')?'&':'#')+'attic='+attic.code():'');
let atticHover=false;
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  // 每次都重取像素比：拖到另一块屏、浏览器缩放（⌘+）都会改 devicePixelRatio，只在启动时取会被拉伸成糊 + 闪
  renderer.setPixelRatio(prWanted());renderer.setSize(innerWidth,innerHeight);post.resize();
}
function settle(){const d=controls.enableDamping;controls.enableDamping=false;controls.update();controls.enableDamping=d;}
function leaveWalk(){walker.setEnabled(false);walker.setPhysics(null);walker.setArea(null);game.exitWalk();controls.enabled=true;trans=null;shells.forEach(s=>s.visible=false);
  if(atticShell.visible)atticGlow(false);atticShell.visible=false;atticPanes.forEach(m=>m.visible=true);if(attic.walk)attic.setWalk(false);design.clearPick();releaseCam();}
function clearEntryURL(){
  if(SOLO)return;
  const hash=clearEntryView(location.hash);
  if(hash!==location.hash)history.replaceState(null,'',location.pathname+location.search+hash);
}
function home(shouldOpen=true,forTour=false,fromLink=false){
  if(!forTour&&!fromLink)clearEntryURL();
  if(!forTour)capture.contextChange();
  leaveWalk();settle();game.finish();music.finish();director.finish();arch701.finish();writer101.finish();science801.finish();
  mode='overview';selected=-1;open=shouldOpen;model.architecture.visible=true;
  model.setOpen(open);
  model.rooms.forEach((r,i)=>{r.visible=i<FLOORS;r.position.y=i*H;});
  stage.anim=null;controls.enabled=true;
  const v=homeView();frame(v.target,v.dir,v.half);setDollyRange();
  setNote(initialNote);updateUI();
}
function selectRoom(index,forTour=false,fromLink=false){
  if(index<0||index>FLOORS)return;
  if(!forTour&&!fromLink)clearEntryURL();
  if(!forTour)capture.contextChange();
  const prev=selected;
  leaveWalk();settle();
  mode='room';selected=index;model.architecture.visible=false;Q.cool=1.5;Q.win.length=0;
  model.rooms.forEach((r,i)=>{r.visible=i===index;r.position.y=i===index?0:i*H;});
  {const r=ROOMS[index];setNote([r.no,[r.name,r.style],r.description,`${r.view}\n${r.moment}`]);}   // 先换说明：紧凑布局按说明的实际高度取景
  {const r=roomPose(index);frame(r.target,r.dir,r.half);}setDollyRange();
  markSeen(index);
  if(index===ATT&&prev!==ATT)attic.enter();
  if(!forTour){
  // 第一次走到 201：自动编译一次（之后用"重新编译"重播）
  if(index===ENG&&has201&&!compile.compiled&&compile.t==null)playCompile(.5);
  else if(index!==ENG&&compile.t!=null&&compile.frozen)compile.reset(compile.compiled);
  // 第一次走到 301：自动共创一次（之后用"重新对齐"重播）
  if(index===DES&&design.built&&!design.done&&design.t==null)design.play(.6);
  // 第一次走到 401：自动生成一次关卡（之后用"重新生成"重播）
  if(index===GAME&&game.built&&!game.done&&game.t==null)playGame(.6);
  else if(index!==GAME&&game.t!=null)game.reset(game.done);
  // 第一次走到 501：自动演奏一次（之后用"重新演奏"重播）
  if(index===MUS&&music.built&&!music.done&&music.t==null)music.play(.6);
  else if(index!==MUS&&music.t!=null)music.reset(music.done);
  // 第一次走到 601：自动开演一次（之后点大幕或"重新开拍"重播）
  if(index===DIR&&director.built&&!director.done&&director.t==null)playDirector(.6);
  else if(index!==DIR&&director.t!=null)director.reset(director.done);
  // 第一次走到 101：自动落笔一次（之后点稿纸或"重新落笔"重播）
  if(index===WRI&&writer101.built&&!writer101.done&&writer101.t==null)playWriter(.6);
  else if(index!==WRI&&writer101.t!=null)writer101.reset(writer101.done);
  // 第一次走到 801：自动拉远一次（之后点屏幕 / 显微镜 / 光点或"重新拉远"重播）
  if(index===SCI&&science801.built&&!science801.done&&science801.t==null)playScience(.6);
  else if(index!==SCI)science801.finish();
  // 701：每次从别处进来都落一遍木（从漫游退回单间不重播）
  if(index===ARC&&prev!==ARC)arch701.play(.35);
  else if(index!==ARC)arch701.finish();
  }
  updateUI();
}

// ——— 舞台：街角 → 办公桌 ———
// 开场是一条巴黎街角。九个房间（含顶楼）都看过之后回到全景，镜头后拉，
// 街景一圈圈收进底座边缘：原来整栋楼是办公桌上的模型。揭晓之后才出现切换按钮。
const store={get(k){try{return sessionStorage.getItem(k);}catch{return null;}},set(k,v){try{sessionStorage.setItem(k,v);}catch{}}};
const seen=new Set((store.get('apt-seen')||'').split(',').filter(Boolean).map(Number).filter(i=>i>=0&&i<ROOMS.length));
const stage={world:'street',k:0,anim:null,freeze:null,revealed:store.get('apt-revealed')==='1',wide:null};
// k：0 街角 → 1 办公桌。收拢矩形比楼体外轮廓多出的距离：远处收得快（反正已淡成纸色），到底座附近放慢
const clipAt=k=>{const u=1-T.MathUtils.clamp(k,0,1);return 40*u*u+(CLIP_FAR-40)*u**8;};
// 街角世界里方位角限制在"正面—右侧"两条街之间：左面与背面贴着邻楼，转过去只会看到墙
const AZ_STREET=[-.5,1.35];
function setStage(k){
  stage.k=k;STAGE.uClip.value=clipAt(k);
  const lim=k<1&&!(stage.anim&&stage.anim.cam);
  controls.minAzimuthAngle=lim?AZ_STREET[0]:-Infinity;controls.maxAzimuthAngle=lim?AZ_STREET[1]:Infinity;
  const wide=k<1;
  if(wide!==stage.wide){stage.wide=wide;Object.assign(sun.shadow.camera,wide?SHADOW.street:SHADOW.desk);sun.shadow.camera.updateProjectionMatrix();}
}
function markSeen(index){
  if(seen.has(index))return;
  seen.add(index);store.set('apt-seen',[...seen].join(','));updateUI();
}
const allSeen=()=>seen.size>=ROOMS.length;
// 两个取景之间插值；pull：揭晓时中途再后拉一些，看清桌面后落定
function poseBetween(a,b,e,pull){
  const half=T.MathUtils.lerp(a.half,b.half,e)*(pull?1+.24*Math.sin(Math.PI*e):1);
  // 方向按球坐标插值（方位角走近路）：从背面转回来也不会穿过零向量
  const sa=new T.Spherical().setFromVector3(a.dir),sb=new T.Spherical().setFromVector3(b.dir);
  let dt=sb.theta-sa.theta;dt-=Math.round(dt/(2*Math.PI))*2*Math.PI;
  const dir=new T.Vector3().setFromSphericalCoords(1,T.MathUtils.lerp(sa.phi,sb.phi,e),sa.theta+dt*e);
  frame(a.target.clone().lerp(b.target,e),dir,half);
}
// 切换世界时镜头一起落到新世界的全景取景（揭晓时带后拉）
function startStage(world,withCamera){
  stage.world=world;
  let cam=null;
  if(mode==='overview'){
    settle();
    const dir=camera.position.clone().sub(controls.target);
    cam={from:{target:controls.target.clone(),dir:dir.clone().normalize(),half:dir.length()*halfTan(camera.fov)},to:homeView(),pull:withCamera};
  }
  stage.anim={from:stage.k,to:world==='desk'?1:0,t:0,dur:world==='desk'?2.8:2.2,cam};
  if(cam)controls.enabled=false;
  updateUI();
}
function stepStage(dt){
  const an=stage.anim;if(!an)return;
  an.t=Math.min(1,an.t+dt/an.dur);
  const e=ease(an.t);
  setStage(T.MathUtils.lerp(an.from,an.to,an.t));     // 时间线性，节奏交给 clipAt 的曲线
  const c=an.cam;
  if(c&&mode==='overview')poseBetween(c.from,c.to,e,c.pull);
  if(an.t>=1){stage.anim=null;if(c){controls.enabled=true;setDollyRange();}setStage(stage.k);updateUI();}
}
function reveal(){stage.revealed=true;store.set('apt-revealed','1');startStage('desk',true);}
// 用户主动回到全景（按钮、Esc、提示条）：九间都看过且还没揭晓过，就在这里揭晓
function goHome(shouldOpen=true){
  home(shouldOpen);
  if(stage.world==='street'&&!stage.revealed&&allSeen())reveal();
}
function toggleWorld(){
  if(!stage.revealed)return;
  const to=stage.world==='street'?'desk':'street';
  if(mode==='overview')startStage(to,false);else{stage.world=to;setStage(to==='desk'?1:0);updateUI();}
}

// ——— 微缩 → 人眼：连续的"反向希区柯克"推镜 ———
// 视角从 14° 指数拉开到 68°，同时按"目标处画面半高"插值反算距离：
// 房间在画面里的大小平滑过渡，透视感却从模型逐渐变成真实空间。两端姿态都精确命中。
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function startEnter(){
  if(selected<0||selected>FLOORS||mode==='walk'||mode==='enter')return;
  capture.contextChange();
  glide=null;
  if(selected===GAME){game.finish();releaseCam();}
  if(selected===DIR){director.finish();releaseCam();}   // 走上舞台：大幕拉起、台上是片场
  if(selected===ARC)arch701.finish();                   // 走进去之前木构先落定（碰撞体是落定后的）
  settle();
  let eye,look;
  if(selected===ATT){
    // 顶楼：家具先落定，碰撞体按摆好的家具现算；站在法式门里侧，面朝后山墙的圆窗
    attic.settle();attic.setWalk(true);walker.setArea(ATTIC_AREA);walker.setColliders(attic.colliders());
    const [x,z]=walker.freeSpot(ATTIC.cx,2.55);eye=new T.Vector3(x,EYE,z);look=new T.Vector3(ATTIC.cx,ATTIC.win.y-.35,ATTIC.z0);
  }else{walker.setArea(null);walker.setColliders(colliders[selected]);({eye,look}=walker.entryPose());}
  const fromDir=camera.position.clone().sub(controls.target).normalize();
  const fromDist=camera.position.distanceTo(controls.target);
  trans={dir:1,t:0,dur:2.4,
    from:{target:controls.target.clone(),dir:fromDir,half:fromDist*halfTan(camera.fov),fov:camera.fov},
    to:{target:look,dir:eye.clone().sub(look).normalize(),half:eye.distanceTo(look)*halfTan(FOV_EYE),fov:FOV_EYE},eye,look};
  controls.enabled=false;mode='enter';updateUI();
}
function startExit(){
  if(mode!=='walk')return;
  capture.contextChange();
  const look=new T.Vector3();camera.getWorldDirection(look);
  const eye=camera.position.clone(),target=eye.clone().addScaledVector(look,5.5);
  walker.setEnabled(false);
  trans={dir:-1,t:1,dur:1.8,
    from:selected===ATT?{...atticPose(),fov:FOV_MODEL}:compact()?{...roomPose(selected),fov:FOV_MODEL}:{target:ROOM_TARGET.clone(),dir:DIRS.room.clone().normalize(),half:roomHalf(),fov:FOV_MODEL},
    to:{target,dir:eye.clone().sub(target).normalize(),half:5.5*halfTan(FOV_EYE),fov:FOV_EYE},eye,look:target};
  mode='exit';updateUI();
}
function poseAt(t){
  const {from,to}=trans,e=ease(t);
  const fov=Math.exp(T.MathUtils.lerp(Math.log(from.fov),Math.log(to.fov),e));
  const target=from.target.clone().lerp(to.target,e);
  const dir=new T.Vector3().copy(from.dir).lerp(to.dir,e).normalize();
  const half=T.MathUtils.lerp(from.half,to.half,e);
  frame(target,dir,half,fov);
}
function stepTransition(dt){
  if(!trans)return;
  trans.t=freezeT??T.MathUtils.clamp(trans.t+trans.dir*dt/trans.dur,0,1);
  poseAt(trans.t);
  if(freezeT!=null)return;
  if(trans.dir>0&&trans.t>=1){
    mode='walk';
    if(selected===GAME&&game.built){game.enterWalk();game.colliders=colliders[GAME];walker.setPhysics(game.physics());}
    walker.place(trans.eye,trans.look);walker.setEnabled(true);trans=null;updateUI();
  } else if(trans.dir<0&&trans.t<=0){
    const keep=selected;trans=null;selectRoom(keep);
  }
}

// ——— 画风覆写线 ———
// 一条铅笔线从下往上扫过画面：线以下被重画成漫画速写。是开关——扫满后一直保持（可以拍照 / 录像 / 换房间），再点一次线退回去
// （hash 里 override=ascii|pixel 仍可用于调试旧画风）
const ALL=1e4;   // 扫满后线停在"无限高"：换房间、回整栋楼也整幅都是速写
const override={style:STYLES.none,y:0,anim:null,on:false};
function setOverride(style,y){
  override.style=style;override.y=y;
  post.uniforms.uStyle.value=style;post.uniforms.uLineY.value=y;
  const on=style!==STYLES.none&&!(override.anim&&override.anim.dir<0);
  $('override').setAttribute('aria-pressed',on);
  $('override').title=on?'再点一次，换回原来的画面':'一条铅笔线扫过画面，把整栋楼重画成漫画速写';
}
function sweepRange(){return selected>=0?[-.3,ROOM.wallH+.4]:[GROUND_Y-.5,ROOF_Y+6];}
function playOverride(){
  const [a,b]=sweepRange(),on=override.on;override.on=!on;
  override.anim={t:0,a,b,dir:on?-1:1,style:on?override.style:STYLES.sketch};
  setOverride(override.anim.style,on?b:a);
}
function stepOverride(dt){
  const an=override.anim;if(!an)return;
  an.t+=dt;
  const D=an.dir>0?2.4:1.4,k=ease(Math.min(an.t/D,1));   // 画上去慢一点，收回快一点
  const y=an.dir>0?T.MathUtils.lerp(an.a,an.b,k):T.MathUtils.lerp(an.b,an.a,k);
  if(an.t<D){setOverride(an.style,y);return;}
  override.anim=null;
  if(an.dir>0)setOverride(an.style,ALL);else setOverride(STYLES.none,0);
}

// ——— 界面与输入 ———
$('rooms').innerHTML=[...ROOMS].reverse().map((r,i)=>`<button class="room" data-room="${FLOORS-i}" style="--room-color:${r.color}"><span class="room-no">${r.no}</span><span class="room-name">${r.name}</span><span class="room-style">${r.style}</span></button>`).join('');
$('rooms').addEventListener('click',e=>{const b=e.target.closest('[data-room]');if(b)selectRoom(Number(b.dataset.room));});
$('cutaway').onclick=()=>goHome(true);$('exterior').onclick=()=>goHome(false);$('home').onclick=()=>goHome(true);
$('reveal-hint').onclick=()=>goHome(true);$('world').onclick=toggleWorld;
$('walk').onclick=()=>mode==='walk'?startExit():startEnter();
$('override').onclick=playOverride;
const replay=()=>selected===ARC?arch701.play():selected===SCI&&science801.built?playScience():selected===WRI&&writer101.built?playWriter():selected===DIR&&director.built?playDirector():selected===DES&&design.built?design.play():selected===MUS&&music.built?music.play():selected===GAME&&game.built?playGame():selected===ENG&&mode==='room'?playCompile():compile.play();
$('recompile').onclick=replay;
addEventListener('keydown',e=>{
  if(capture.open){if(e.key==='Escape'){capture.close();e.preventDefault();}return;}   // 预览开着：Esc 只关预览，其它键不穿透到场景
  if(capture.busy){if(e.key==='Escape'){capture.stop();e.preventDefault();}return;}
  if(capture.optionsOpen){if(e.key==='Escape'){capture.closeOptions();e.preventDefault();}return;}
  const k=e.key.toLowerCase();
  if(k==='h')document.body.classList.toggle('hidden-ui');
  if(k==='r'&&!$('recompile').hidden&&mode!=='walk')replay();
  if(k==='e'&&mode==='room')startEnter();
  if(e.key==='Escape'){if(mode==='walk')startExit();else if(mode!=='enter'&&mode!=='exit'&&!SOLO)goHome(true);}
});
$('scene').addEventListener('dblclick',()=>{if(!capture.busy&&!capture.optionsOpen&&mode==='room'&&selected!==ATT)startEnter();});   // 顶楼的点击是摆家具，双击不进门（用按钮或 E）
$('attic-walk').onclick=()=>startEnter();
// 链接在点下去的那一刻才带上布置（布置随时在变）
$('attic-solo').onclick=e=>{e.currentTarget.href=atticLink('attic.html');};
if($('solo-back'))$('solo-back').onclick=e=>{e.currentTarget.href=atticLink('index.html#room=9');};
// 语言切换（中文 ⇄ EN）：同一个文件里原地换成另一种语言（src/lang-boot.js 的 __aptLang），带上当前房间；顶楼带上布置
if($('lang'))$('lang').onclick=e=>{const b=e.target.closest('button[data-lang]');if(!b||b.hasAttribute('aria-current')||!window.__aptLang)return;window.__aptLang(b.dataset.lang,SOLO?location.hash:selected===ATT?atticLink('#room=9'):selected>=0?'#room='+(selected+1):'');};
$('attic-share').onclick=async()=>{
  const b=$('attic-share'),url=location.href.split('#')[0]+'#attic='+attic.code();
  const say=t=>{b.textContent=t;clearTimeout(b._t);b._t=setTimeout(()=>{b.textContent='复制分享链接';},2000);};
  if(coarse&&navigator.share){try{await navigator.share({title:'我布置的顶楼 · 开发者公寓',url});return;}catch(e){if(e?.name==='AbortError')return;}}
  try{await navigator.clipboard.writeText(url);say('链接已复制 ✓');}
  catch{const t=Object.assign(document.createElement('textarea'),{value:url});document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();say(ok?'链接已复制 ✓':'复制失败，请复制地址栏');}
};
// 触屏摇杆：只在漫游 + 触屏时出现（#stick=1 桌面上也显示，便于测试）；推得越远走得越快
{const el=$('stick'),knob=el.firstElementChild,R=42;let id=null,c=null;
  const move=e=>{let dx=e.clientX-c[0],dy=e.clientY-c[1];const l=Math.hypot(dx,dy);if(l>R){dx*=R/l;dy*=R/l;}knob.style.transform=`translate(${dx}px,${dy}px)`;walker.setStick(dx/R,-dy/R);};
  const end=e=>{if(e.pointerId!==id)return;id=null;knob.style.transform='';walker.setStick(0,0);el.removeAttribute('data-on');};
  el.addEventListener('pointerdown',e=>{if(id!=null)return;id=e.pointerId;el.setPointerCapture(id);const b=el.getBoundingClientRect();c=[b.left+b.width/2,b.top+b.height/2];el.setAttribute('data-on','');move(e);e.preventDefault();});
  el.addEventListener('pointermove',e=>{if(e.pointerId===id)move(e);});
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);}
let pointerStart;
$('scene').addEventListener('pointerdown',e=>{pointerStart=[e.clientX,e.clientY];});
$('scene').addEventListener('pointercancel',()=>{pointerStart=null;});
// 801：按在 DNA 上 → 拖动旋转（不转镜头），松手带惯性。window 捕获阶段先于 OrbitControls
addEventListener('pointerdown',e=>{
  if(capture.busy||capture.optionsOpen||e.target!==$('scene')||selected!==SCI||!science801.built||mode!=='room'||camHold||e.button!==0)return;
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  if(!science801.dragStart(ray,e.clientX))return;
  e.stopPropagation();pointerStart=null;controls.enabled=false;document.body.style.cursor='grabbing';
  const mv=ev=>science801.dragMove(ev.clientX);
  const up=()=>{science801.dragEnd();removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);if(!camHold)controls.enabled=true;document.body.style.cursor='';};
  addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
},true);
// 顶楼：悬停在 ＋ / 虚线框 / 家具上时高亮并换成手形光标
$('scene').addEventListener('pointermove',e=>{
  if(capture.optionsOpen||capture.busy)return;
  if(selected===ENG&&has201&&mode==='room'&&!e.buttons){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);const h=compile.hover(ray);if(h!==atticHover){atticHover=h;document.body.style.cursor=h?'pointer':'';}return;}
  if(selected!==ATT||mode!=='room'||e.buttons||!attic.built){if(atticHover){atticHover=false;attic.hover(null);document.body.style.cursor='';}return;}
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  const h=attic.hover(ray);if(h!==atticHover){atticHover=h;document.body.style.cursor=h?'pointer':'';}
});
$('attic-go').onclick=()=>attic.next();
attic.onChange=()=>updateUI();
$('scene').addEventListener('pointerup',e=>{
   const start=pointerStart;pointerStart=null;
   if(capture.busy||capture.optionsOpen)return;
  if(!start||e.button!==0||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
  const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera);
  // 301：单间与漫游里可以点选房间里的任何东西（Figma 式选框）
  if(selected===ENG&&has201&&mode==='room'){if(compile.pick(ray)){playCompile();atticHover=false;document.body.style.cursor='';}return;}
  if(selected===DES&&design.built&&(mode==='room'||mode==='walk')){design.pick(ray);return;}
  if(selected===GAME&&game.built&&mode==='room'){game.pick(ray);return;}
  if(selected===MUS&&music.built&&(mode==='room'||mode==='walk')){music.pick(ray);return;}
  if(selected===DIR&&director.built&&mode==='room'){if(director.pick(ray))playDirector();return;}
  if(selected===WRI&&writer101.built&&(mode==='room'||mode==='walk')){if(writer101.pick(ray)==='replay'&&mode==='room')playWriter();return;}
  if(selected===ATT&&attic.built&&mode==='room'){attic.pick(ray);return;}
  if(selected===SCI&&science801.built&&(mode==='room'||mode==='walk')){const r=science801.pick(ray);if(r==='replay'&&mode==='room')playScience();else if(r==='tele'&&mode==='room'&&!camHold)holdCam();else if(r==='tele'&&mode!=='room')science801.tele=null;return;}
  if(mode!=='overview'||!open)return;
  const hit=pickVisibleRoom(ray,model.rooms.slice(0,FLOORS));
  if(hit>=0)selectRoom(hit);
});

// 地址栏参数（便于分享与自动截图）：
// mode=exterior · room=1..9 · view=front|top|back|left|right · walk=1 · t=0..1 冻结过渡进度
// override=sketch|ascii|pixel & line=<世界高度，缺省 sketch 为整幅> · tilt=1（移轴，默认关）· post=0 · ui=0
function applyHash(h){
  const p=new URLSearchParams((typeof h==='string'?h:location.hash).slice(1));
  if(SOLO){p.set('room','9');['mode','view','world','reveal','seen'].forEach(k=>p.delete(k));}
  freezeT=null;
  dcam=p.get('dcam')!=='0';   // 601：dcam=0 开演时不锁镜头（便于从任意角度看换景）
  // 舞台：seen=all|1,2,…（标记看过的房间）· world=street|desk · reveal=0..1（冻结揭晓进度，用于截图）
  if(p.has('seen')){
    const v=p.get('seen');seen.clear();
    for(const i of v==='all'?ROOMS.map((_,i)=>i):v.split(',').map(n=>Number(n)-1))if(i>=0&&i<ROOMS.length)seen.add(i);
    store.set('apt-seen',[...seen].join(','));
  }
  const w=p.get('world');
  if(w==='desk'||w==='street'){stage.world=w;if(w==='desk'){stage.revealed=true;store.set('apt-revealed','1');}}
  const rv=p.has('reveal')?T.MathUtils.clamp(Number(p.get('reveal')),0,1):null;
  if(rv!=null){stage.world='street';stage.revealed=true;}
  home(p.get('mode')!=='exterior',false,true);
  setStage(stage.world==='desk'?1:0);
  if(p.has('room')){const index=Number(p.get('room'))-1;if(Number.isInteger(index)&&index>=0&&index<=FLOORS)selectRoom(index,false,true);}
  const dir=DIRS[p.get('view')];
  if(dir&&selected<0){frame(controls.target.clone(),dir,homeSpan());setDollyRange();}
  if(rv!=null&&selected<0){setStage(rv);poseBetween(HOME.street(),HOME.desk(),ease(rv),true);stage.world=rv>=.5?'desk':'street';updateUI();}
  // attic=idle|done|<件数>|key,key…（顶楼摆了哪些，用于截图）——在 walk 之前：碰撞体按摆好的家具算
  if(p.has('attic'))attic.setState(p.get('attic'));
  if(p.has('walk')&&selected>=0&&selected<=FLOORS){
    startEnter();
    if(p.has('t'))freezeT=T.MathUtils.clamp(Number(p.get('t')),0,1);
    else{trans.t=1;stepTransition(0);if(p.has('yaw'))walker.setLook(Number(p.get('yaw')),walker.pose.pitch);}
  }
  const st=STYLES[p.get('override')];
  // compile=idle（未编译待机）· done（已编译）· <秒>（冻结在时间线某一刻，用于截图）
  const cp=p.get('compile');
  if(cp==='idle'||cp==='done')compile.reset(cp==='done');
  else if(cp!=null&&isFinite(Number(cp))){if(selected===ENG&&mode==='room'&&!camHold)holdCam();compile.freeze(Number(cp));}
  // design=idle（草稿态）· done（完成态）· <秒>（冻结在 301 共创时间线某一刻）
  const dp=p.get('design');
  if(dp==='idle'||dp==='done')design.reset(dp==='done');
  else if(dp!=null&&isFinite(Number(dp)))design.freeze(Number(dp));
  // game=idle（空白关卡）· done（关卡已铺满房间）· <秒>（冻结在 401 时间线某一刻，镜头一起冻结）
  const gp=p.get('game');
  if(gp==='idle'||gp==='done'){game.reset(gp==='done');releaseCam();}
  else if(gp!=null&&isFinite(Number(gp))){if(!camHold)holdCam();game.freeze(Number(gp));}
  // music=idle（未演奏）· done（演奏过）· <秒>（冻结在 501 时间线某一刻）
  const mp=p.get('music');
  if(mp==='idle'||mp==='done')music.reset(mp==='done');
  else if(mp!=null&&isFinite(Number(mp)))music.freeze(Number(mp));
  // director=idle（未开演）· done（演过）· <秒>（冻结在 601 时间线某一刻，镜头一起冻结）
  const drp=p.get('director');
  if(drp==='idle'||drp==='done'){director.reset(drp==='done');releaseCam();}
  else if(drp!=null&&isFinite(Number(drp))){if(dcam&&!camHold&&mode==='room')holdCam();director.freeze(Number(drp));}
  // a701=done（落定）· <秒>（冻结在 701 落木时间线某一刻，用于截图）
  const ap=p.get('a701');
  if(ap==='done')arch701.finish();
  else if(ap!=null&&isFinite(Number(ap)))arch701.freeze(Number(ap));
  // w101=idle（半句话待写）· done（春天已来）· <秒>（冻结在 101 时间线某一刻，镜头一起冻结）
  const wp=p.get('w101');
  if(wp==='idle'||wp==='done'){writer101.reset(wp==='done');releaseCam();}
  else if(wp!=null&&isFinite(Number(wp))){if(!camHold&&mode==='room')holdCam();writer101.freeze(Number(wp));}
  // s801=idle（未拉远）· done（拉远过）· <秒>（冻结在 801 时间线某一刻，镜头一起冻结）· tele=<秒>（望远镜视野冻结）
  const sp=p.get('s801');
  if(sp==='idle'||sp==='done'){science801.reset(sp==='done');releaseCam();}
  else if(sp!=null&&isFinite(Number(sp))){if(!camHold&&mode==='room')holdCam();science801.freeze(Number(sp));}
  if(p.has('tele')&&selected===SCI&&mode==='room'){science801.reset(true);if(!camHold)holdCam();science801.tele={t:Number(p.get('tele')),out:null,frozen:true};}
  override.anim=null;override.on=!!st;
  if(st)setOverride(st,p.has('line')?Number(p.get('line')):p.get('override')==='sketch'?ALL:sweepRange().reduce((a,b)=>(a+b)/2));
  else setOverride(STYLES.none,0);
  tiltOn=p.get('tilt')==='1';   // 移轴默认关闭（用户要求画面上下不虚化），tilt=1 可临时打开对比
  document.body.classList.toggle('hidden-ui',p.get('ui')==='0');
}

// ——— 每帧 ———
let tiltOn=false;const coarse=matchMedia('(pointer:coarse)').matches;
const timer=new T.Timer();timer.connect(document);
function tick(){
  if(prWanted()!==renderer.getPixelRatio())resize();   // 换屏不一定触发 resize 事件
  timer.update();const raw=timer.getDelta(),dt=Math.min(raw,.1);govern(raw);
  if(glide){glide.k=Math.min(1,glide.k+dt/.55);const e=glide.k<.5?4*glide.k**3:1-(-2*glide.k+2)**3/2;controls.target.lerpVectors(glide.t0,glide.t,e);camera.position.lerpVectors(glide.p0,glide.p,e);camera.lookAt(controls.target);if(glide.k>=1){glide=null;setDollyRange();}}
  stepTransition(dt);stepOverride(dt);stepStage(dt);
  street.visible=model.architecture.visible&&stage.k<1;
  stepHold(dt);
  if((mode==='overview'||mode==='room')&&!camHold&&!filming.locked&&!filming.active&&!capture.open)controls.update();
  walker.update(dt);
  if(filming.active&&capture.recording){filming.elapsed+=dt;const p=applyTourPose(filming.elapsed);capture.tourProgress(p.progress,p.stop,p.floor===-1?ct('街角启程','Arrival'):p.localStop!=null?ct(...filming.route.chapters[p.floor].route.stops[p.localStop].name):'');}
  // 进入房间后才出现正立面内侧与天花（相机穿过立面那一刻在身后出现，看不到跳变）
  if(selected>=0&&selected<FLOORS){
    const p=camera.position,inside=p.z<ROOM.z1-.02&&p.y<ROOM.wallH&&p.x>ROOM.x0&&p.x<ROOM.x1;
    shells[selected].visible=inside;
  }else if(selected===ATT){
    // 顶楼：相机进到山墙以内、斜顶以下才算在屋里（从揭开的前段降进去时也成立）
    const p=camera.position,dx=p.x-ATTIC.cx,inside=p.z<ATTIC.z1-.02&&Math.abs(dx)<ATTIC.hw&&p.y<ATTIC.headroom(dx)-.02;
    if(atticShell.visible!==inside)atticGlow(inside);atticShell.visible=inside;atticPanes.forEach(m=>m.visible=!inside);
  }
  const touchWalk=mode==='walk'&&!filming.active&&!filming.locked&&!capture.open&&(coarse||params.get('stick')==='1');
  if($('stick').hidden===touchWalk)$('stick').hidden=!touchWalk;
  // 深度精度：近平面跟随与目标的距离，避免长焦下贴面文字闪烁
  const focus=mode==='walk'?6:camera.position.distanceTo(controls.target);
  // 街角世界景深大得多：近处的树、远处的邻楼都要留在视锥里（远处已淡成纸色，far 不必再大）
  const deep=street.visible&&selected<0;
  // 首页拉近时 focus-130 会塌成负数 → near 被钳到 0.04、近远比上千，24 位深度只剩毫米级精度，贴面整片闪。
  // 实测（街角/桌面、20 个绕视角度）拉到最近时最近几何包围盒 ≥ focus*0.205，取 focus*0.15 留余量。
  camera.near=Math.max(.04,focus-(selected>=0?14:deep?130:48),selected<0&&mode!=='walk'?focus*.15:0);camera.far=focus+(selected>=0?60:deep?150:90);camera.updateProjectionMatrix();
  // 移轴只属于"模型"视角：视角越宽越弱
  const miniature=T.MathUtils.clamp((32-camera.fov)/18,0,1);
  // 放大（拉近）后不再做上下虚化：从默认距离的 85% 开始减弱，到 60% 完全清晰
  const zoomFade=mode==='walk'?1:T.MathUtils.smoothstep(focus/baseDist,.6,.85);
  post.uniforms.uTilt.value=tiltOn?miniature*zoomFade*(selected>=0?.55:1):0;
  // 后期管线在色调映射之前混合阴影，需要另一组参数才能得到与直出相同的阴影深浅（数值求解）
  scene.background=post.enabled?paperLinear:paperDirect;
  floor.material.color.set(post.enabled?'#838384':'#4a4030');floor.material.opacity=post.enabled?.75:.2;
  // 801 一镜到底 / 望远镜视野：黑底、无地面、无移轴，近远平面跟着尺度走（从 1e-4 到 1e5）
  const env=selected===SCI&&mode==='room'&&science801.built?science801.env():null;
  floor.visible=!env;
  if(env){scene.background=cosmicBg;post.uniforms.uTilt.value=0;camera.near=focus*.02;camera.far=focus*40;camera.updateProjectionMatrix();if(selected<FLOORS)shells[selected].visible=false;}
  // 窗景：相机在屋里（内壳显示）时，街道随楼层下移到窗台以下，远景一直铺到天际线
  const vOn=selected>=0&&(selected<FLOORS?shells[selected].visible:atticShell.visible)&&!params.has('novista');
  vista.set(vOn?selected:-1);
  if(vOn){street.visible=true;floor.visible=false;camera.near=.05;camera.far=1000;camera.updateProjectionMatrix();vista.update(dt,timer.getElapsed(),camera);}
  {const want=vOn||stage.wide?SHADOW.street:SHADOW.desk;if(sun.shadow.camera.left!==want.left){Object.assign(sun.shadow.camera,want);sun.shadow.camera.updateProjectionMatrix();}}
  step201(dt);
  design.update(dt,timer.getElapsed(),{camera,active:selected===DES&&model.rooms[DES].visible,mobile:mobile()});
   game.update(dt,timer.getElapsed(),{active:model.rooms[GAME].visible,walk:mode==='walk'&&selected===GAME&&!filming.active&&!filming.locked,walker,mobile:mobile()});
  music.update(dt,timer.getElapsed(),{active:model.rooms[MUS].visible,solo:selected===MUS});
  director.update(dt,timer.getElapsed(),{active:model.rooms[DIR].visible,solo:selected===DIR,walk:selected===DIR&&(mode==='walk'||mode==='enter'||mode==='exit')});
  arch701.update(dt);
  writer101.update(dt,timer.getElapsed(),{active:model.rooms[WRI].visible,solo:selected===WRI,walk:selected===WRI&&mode==='walk',camera});
  science801.update(dt,timer.getElapsed(),{active:model.rooms[SCI].visible,solo:selected===SCI,camera,pr:renderer.getPixelRatio()});science801.billboard(camera);
  attic.update(dt,timer.getElapsed(),{active:model.rooms[ATT].visible,pinScale:coarse||mobile()?1.6:1});
  if(selected===ATT&&mode==='room'&&!$('attic-cta').hidden)attic.bake(renderer,2,atticMenu.thumb);
  pixel401();
   capture.show(mode==='overview'||mode==='room'&&selected>=0&&(selected!==ATT||attic.built)||mode==='walk');
  if(prRestore){prRestore=false;resize();Q.cool=1.5;Q.win.length=0;}
  capture.before();
  post.render(scene,camera,focus);
  capture.after();
  if(filming.active&&filming.elapsed>=filming.route.duration)capture.stop();
}
// 自适应清晰度：取最近 90 帧的中位数（不被单帧卡顿/切房间的编译带偏），持续慢于 ~45fps 就把像素比上限降 0.25，最低 1。
// 页面在后台、刚切房间 1.5s 内不计。#pr=<上限> 可手动固定（便于对比）
const PR_FIXED=params.has('pr')?Number(params.get('pr')):null;
if(PR_FIXED)Q.cap=PR_FIXED;
function govern(raw){
   if(PR_FIXED||capture.busy||document.hidden||raw>.25){Q.win.length=0;return;}
  if(Q.cool>0){Q.cool-=raw;return;}
  Q.win.push(raw);if(Q.win.length<90)return;
  const m=[...Q.win].sort((a,b)=>a-b)[45];Q.win.length=0;
  if(m>1/45&&renderer.getPixelRatio()>1){Q.cap=Math.max(1,renderer.getPixelRatio()-.25);Q.cool=1.5;resize();}
}
// 201：字符格大小随视角变化（全景 6px · 单间 9px · 人眼 11px），遮罩跟着房间位置走
function step201(dt){
  const u=post.uniforms,room=model.rooms[ENG];
  u.uTime.value=timer.getElapsed();
  if(!has201){u.uR.value=0;return;}
  // 全景时字符雨落到 101 楼面；单间里楼下是空的，不放雨
  compile.update(dt,timer.getElapsed(),selected===ENG?{}:{rainBottom:-H+.04});
  room.updateWorldMatrix(true,false);
  u.uR.value=room.visible?1:0;
  u.uRMode.value=params.get('r201')==='ascii'?1:0;   // #r201=ascii 切回全字符版对比
  u.uROrigin.value.setFromMatrixPosition(room.matrixWorld);
  const eye=T.MathUtils.clamp((camera.fov-FOV_MODEL)/(FOV_EYE-FOV_MODEL),0,1);
  u.uRCell.value=(selected===ENG?8+3*eye:6)*renderer.getPixelRatio();
  u.uRLine.value=compile.line();u.uRGlow.value=compile.glow();
}

// ——— 401 ———
// 共创时镜头接管：先推到显示器前看关卡长出来，再退成整间房的正侧视（像一屏横版游戏），播完回到原来的取景
let camHold=null;
function holdCam(){settle();const d=camera.position.clone().sub(controls.target);camHold={target:controls.target.clone(),dir:d.clone().normalize(),half:d.length()*halfTan(camera.fov)};controls.enabled=false;}
function releaseCam(){if(!camHold)return;const h=camHold;camHold=null;if(mode==='room'||mode==='overview'){frame(h.target,h.dir,h.half);setDollyRange();}controls.enabled=true;}
function playGame(delay=0){if(mode!=='room')return;if(!camHold)holdCam();game.play(delay);}
// 601 同样接管镜头：开演推到台口正前方，落幕后退回
let dcam=true;
function playDirector(delay=0){if(mode!=='room')return;if(dcam&&!camHold)holdCam();director.play(delay);}
// 101 同样接管镜头：先推到桌上看续写，再拉回正面看春天
function playWriter(delay=0){if(mode!=='room')return;if(!camHold)holdCam();writer101.play(delay);}
// 801 接管镜头：推到屏幕看折叠 → 一镜到底拉到星空 → 飞回；望远镜也借用这套接管
// 201 接管镜头：推到屏幕前看那一行代码 → build success 拉开看整间房被编译、窗口弹出
function playCompile(delay=0){if(mode!=='room'){compile.play(delay);return;}if(!camHold)holdCam();compile.play(delay);}
function playScience(delay=0){if(mode!=='room')return;if(!camHold)holdCam();science801.play(delay);}
const holder=()=>selected===ENG?compile:selected===GAME?game:selected===DIR?director:selected===WRI?writer101:selected===SCI?science801:null;
function stepHold(){
  document.body.toggleAttribute('data-cine',!!camHold);   // 镜头接管时：桌面两栏淡出让出整幅画面（用户选 b），播完淡回；页眉页脚垫磨砂底
  if(!camHold)return;
  const h=holder();
  if(mode!=='room'||!h){camHold=null;controls.enabled=mode!=='enter'&&mode!=='exit'&&mode!=='walk';return;}
  const c=h.cam(innerWidth/innerHeight,stackL());   // 竖屏（手机 / 平板）用竖构图的近景
  if(!c){if(!h.frozen&&(h.t==null||h.t>0))releaseCam();else frame(camHold.target,camHold.dir,camHold.half);return;}
  const r=model.rooms[selected].position;
  poseBetween(camHold,{target:c.target.clone().add(r),dir:c.dir,half:c.half},c.w,false);
}
// 像素后期：格子随视角变（全景 2px · 单间 3px · 人眼 5px），遮罩跟着房间位置走；看不见 401 就关掉
function pixel401(){
  const u=post.uniforms,room=model.rooms[GAME];
  u.uP.value=room.visible&&game.built&&params.get('p401')!=='0'?1:0;
  if(!u.uP.value)return;
  room.updateWorldMatrix(true,false);u.uPOrigin.value.setFromMatrixPosition(room.matrixWorld);
  const eye=T.MathUtils.clamp((camera.fov-FOV_MODEL)/(FOV_EYE-FOV_MODEL),0,1);
  u.uPCell.value=Math.round((selected===GAME?3+2*eye:2)*renderer.getPixelRatio());
}

// 切换语言后接着停在原来的位置（lang-boot 传入，读一次即清；地址栏不变）
const resume=window.__aptResume;delete window.__aptResume;
applyHash(typeof resume==='string'?resume:location.hash);
addEventListener('hashchange',()=>applyHash());
// 尺寸变化只重新取景、保留当前朝向（不能回到 home：那会丢掉地址栏里的 view= 和用户转到的角度）
// 转屏 / 改窗口：家具库跨过小屏界线时重设折叠；手机与宽屏的全景看向点不同（办公桌世界），跨界时换看向点
let wasMobile=mobile();
addEventListener('resize',()=>{
  if(capture.busy)capture.stop();
  resize();
  const refold=atticMenu.refit(),mFlip=wasMobile!==mobile();wasMobile=mobile();
    if(filming.locked&&filming.station!=null){selectStation(filming.station);return;}
    if(mode!=='overview'&&mode!=='room')return;
  if(camHold)return;   // 共创镜头接管中：stepHold 每帧按新画幅重算，播完回到 camHold（下面会被它覆盖）
  const dir=camera.position.clone().sub(controls.target);
  if(mode==='room'&&(selected===ATT||compact())&&!trans){const r=roomPose(selected,dir);frame(r.target,r.dir,r.half);}   // 顶楼 / 紧凑布局：画面位置也随视口变
  else frame(mode==='overview'&&mFlip?homeView().target:controls.target.clone(),dir,mode==='room'?roomPose(selected).half:homeSpan());
  setDollyRange();
  if(refold)atticReframe();
});
resize();
window.sketch={vista,capture,filming,prepareTour,selectStation,atticShell,atticPanes,scene,camera,model,controls,renderer,post,walker,colliders,street,compile,design,game,music,director,arch701,writer101,science801,attic,playScience,playWriter,playGame,playDirector,playCompile,home,goHome,selectRoom,startEnter,startExit,playOverride,setOverride,toggleWorld,setStage,
  get state(){return{mode,selected,open,fov:camera.fov,facadeAngle:model.facade.rotation.y,camera:camera.position.toArray().map(v=>+v.toFixed(2)),walk:walker.pose,override:{...override,anim:!!override.anim},world:stage.world,stageK:+stage.k.toFixed(3),clip:+STAGE.uClip.value.toFixed(2),revealed:stage.revealed,seen:[...seen].sort((a,b)=>a-b).map(i=>i+1)};}};
renderer.setAnimationLoop(tick);
$('loading').hidden=true;
