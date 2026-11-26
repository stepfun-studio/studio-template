import * as T from 'three';
import { addRoundWindow } from './window-detail.js';
import { loftFinishes, wainscot } from './loft-finishes.js';
import { ROOMS } from './data.js';
import { H, FLOORS, ROOF_Y, BLD, ROOM, CORE, STAIR, FACADE, BASE, GROUND_Y, ENV, levelY, ATTIC, DOOR } from './layout.js';
import { buildExterior } from './exterior.js';
import { atticTextures, exteriorTextures } from './textures.js';
import { C,box,cylinder,sphere,torus,rod,line,text,material,panel,texture } from './primitives.js';
import { furnish } from './rooms.js';
import { buildDesk } from './desk.js';

// 桌面道具：交代"模型立在一张工位办公桌上"（参考用户工位照片，只取气质不照搬；不出现电脑）
// 一次性纸杯 + 一支中性笔，都按模型 1:100 的尺度放大
function props(p) {
  const y0=GROUND_Y, cx=15, cz=-5, top=7.6, rB=2.05, rT=2.85;
  const rAt=y=>rB+(rT-rB)*y/top;
  // 纸杯：锥形杯壁（回转体）+ 卷边 + 内凹杯底
  const wall=new T.Mesh(new T.LatheGeometry([new T.Vector2(rB,0),new T.Vector2(rT,top)],64),material('#f2f0ea',{side:T.DoubleSide,roughness:.93}));
  wall.position.set(cx,y0,cz);wall.castShadow=wall.receiveShadow=true;p.add(wall);
  const lip=torus(p,cx,y0+top,cz,rT,.1,'#f6f4ee');lip.rotation.x=Math.PI/2;
  cylinder(p,cx,y0+.3,cz,rAt(.3)-.02,.08,'#e6e3db',48);
  // 杯身一道素色纸套（不带任何标识）
  const band=new T.Mesh(new T.LatheGeometry([new T.Vector2(rAt(2.2)+.012,2.2),new T.Vector2(rAt(5.2)+.012,5.2)],64,0,Math.PI*2),material('#c9b79a',{roughness:.95}));
  band.position.set(cx,y0,cz);band.castShadow=true;p.add(band);
  const coffee=new T.Mesh(new T.CircleGeometry(rAt(6.5)-.03,48),material('#4a3527',{roughness:.35}));
  coffee.rotation.x=-Math.PI/2;coffee.position.set(cx,y0+6.5,cz);p.add(coffee);
  // 中性笔：黑色笔杆、灰色握胶、金属笔尖、笔夹，平躺在桌面
  const r=.2, pen=new T.Group();pen.position.set(-1.5,y0+r,9.4);pen.rotation.set(0,-.18,Math.PI/2);p.add(pen);
  cylinder(pen,0,1.2,0,r,10.4,'#24272b',16);
  cylinder(pen,0,-5.2,0,r+.02,2.6,'#43474d',16);
  cylinder(pen,0,-6.85,0,.05,.7,'#b8bbbf',12,r);
  cylinder(pen,0,6.55,0,r*.9,.3,'#24272b',16);
  box(pen,r+.06,4.9,0,.08,3.4,.16,'#9ea2a6');
}
// 底座分两部分：楼体投影范围内的石板（两个世界都在，是首层的地坪），
// 以及投影之外的木座、石板边与铭牌（plinth：只属于"办公桌"世界，街景收拢时才露出来）
function base(arch) {
  box(arch,0,-.2,0,ENV.x*2,.21,ENV.z*2,C.stone);
  const a=new T.Group();arch.add(a);
  box(a,0,(BASE.top+BASE.bottom)/2,0,BASE.w,BASE.top-BASE.bottom,BASE.d,C.wood);
  box(a,0,-.16,0,BASE.w-.3,.13,BASE.d-.3,C.stone);
  box(a,0,-.46,BASE.d/2+.06,4.7,.38,.03,C.brass);
  // 黄铜铭牌：画布与牌面同比例（4.3:.3），字距拉开，刻字有一道下沿高光
  panel(a,0,-.455,BASE.d/2+.08,4.3,.3,texture((c,W,H)=>{
    c.textAlign='center';c.textBaseline='middle';c.font=`600 ${H*.7}px "Songti SC","STSong",serif`;
    if('letterSpacing' in c)c.letterSpacing=`${H*.32}px`;
    c.fillStyle='rgba(255,236,190,.55)';c.fillText('开发者公寓',W/2+H*.16,H/2+3);
    c.fillStyle='#3a2c18';c.fillText('开发者公寓',W/2+H*.16,H/2);
    c.fillStyle='#3a2c18';c.fillRect(W*.06,H*.47,W*.12,H*.05);c.fillRect(W*.82,H*.47,W*.12,H*.05);
  },2064,144));
  return a;
}
function roomShell(room,k,gray) {
  const wall=gray?'#ccc9c1':ROOMS[k].inWall||ROOMS[k].wall, T2=ROOM.wallT, WH=ROOM.wallH, px=ROOM.partitionX;
  const back=ROOM.z0+.1, doorFront=DOOR.z-DOOR.w/2, solidLen=doorFront-back;
  box(room,ROOM.cx,-.11,0,ROOM.w,.22,ROOM.d,gray?C.stone:ROOMS[k].inFloor||ROOMS[k].floor);  // inWall/inFloor：只换室内，不动窗光与外立面
  box(room,ROOM.cx,WH/2,back,ROOM.w,WH,T2,wall);
  box(room,ROOM.x0+.1,WH/2,0,T2,WH,ROOM.d,wall);
  box(room,px,WH/2,back+solidLen/2,T2,WH,solidLen,wall);
  box(room,px,(DOOR.h+WH)/2,DOOR.z,T2,WH-DOOR.h,DOOR.w,wall);
  box(room,px,DOOR.leafH/2,DOOR.z,.1,DOOR.leafH,DOOR.leafW,gray?C.wood:ROOMS[k].accent);
  // 剖切边缘有真实厚度
  box(room,ROOM.cx,-.05,ROOM.z1-.02,ROOM.w,.18,.14,C.trim);
  box(room,ROOM.cx,.13,ROOM.z0+.28,ROOM.w-.3,.11,.09,gray?C.stone:ROOMS[k].accent);
}
function stairLevel(a,k,gray) {
  const y=levelY(k), S=STAIR;
  const outerX=S.outerX, tread=S.treadW;
  const outerRail=outerX-.74, innerRail=S.innerX+.74;
  box(a,CORE.cx,y-.11,BLD.z1-1,CORE.w,.22,2,C.stone);           // 楼层平台
  box(a,CORE.cx,y+1.6,ROOM.z0+.1,CORE.w,3.2,.25,C.stone);         // 核心筒后墙
  box(a,CORE.cx,y+1.59,BLD.z0+1,CORE.w-.2,.22,1.7,C.stone);       // 休息平台
  for(let j=0;j<S.steps;j++) {
    const a1=y+(j+1)*S.rise, b1=y+H/2+(j+1)*S.rise;
    const zo=S.frontZ-j*S.run, zi=S.backZ+j*S.run;
    box(a,outerX,a1-.075,zo,tread,.15,.44,C.stone);
    box(a,S.innerX,b1-.075,zi,S.treadW,.15,.44,C.stone);
    if(gray)continue;
    box(a,outerX,a1+.005,zo,.9,.025,.41,C.red);
    box(a,S.innerX,b1+.005,zi,.9,.025,.41,C.red);
    box(a,outerX,a1+.03,zo+.2,.94,.022,.025,C.brass);
    box(a,S.innerX,b1+.03,zi+.2,.94,.022,.025,C.brass);
    rod(a,[outerRail,a1,zo],[outerRail,a1+.9,zo],.022,C.iron);
    rod(a,[innerRail,b1,zi],[innerRail,b1+.9,zi],.022,C.iron);
  }
  if(gray)return;
  rod(a,[outerRail,y+1.07,S.frontZ],[outerRail,y+2.6,S.backZ+.03],.045,C.wood);
  rod(a,[innerRail,y+2.77,S.backZ],[innerRail,y+4.3,S.frontZ-.03],.045,C.wood);
  // 窄小的鸟笼电梯，紧贴楼梯
  for(const x of [5.25,5.8])rod(a,[x,y,-2],[x,y+H,-2],.028,C.iron);
  for(let j=0;j<9;j++)line(a,[[5.25,y+j*.38,-2],[5.8,y+j*.38+.35,-2],[5.25,y+j*.38+.7,-2]],C.iron);
  text(a,`${k+1}`,CORE.cx-.06,y+1.9,BLD.z1-1.86,.5,.65,C.wood,null,74);
}
// 顶楼阁楼：矩形木地板，两侧孟莎式折线斜顶（矮墙 → 陡坡 → 缓坡），中间平顶开圆洞升起穹顶，
// 后山墙开圆窗；正面敞开对着镜头。尺寸见 layout.js 的 ATTIC。光点、光标与可布置的家具见 attic.js。
const LOFT={wall:C.white,slate:C.slate,section:C.trim,beam:'#b48d62',floor:'#d6bf98',stone:'#e2d7c3'};
function attic(root) {
  const finish=loftFinishes();
  const A=ATTIC,g=new T.Group();g.position.y=ROOF_Y;g.userData.room=FLOORS;root.add(g);g.visible=false;
  const r=new T.Group();r.position.x=A.cx;g.add(r);          // 以阁楼中线为原点
  const D=A.z1-A.z0,zc=(A.z0+A.z1)/2,t=A.t,Dr=A.zR-A.z0,zr=(A.z0+A.zR)/2;   // 斜顶只盖到 zR（剖切模型：前段揭开，镜头看得进去）
  // 合批按材质合并、按材质决定投不投影：屋顶这些头顶上的面用 noShadow 材质，太阳照得进屋（和其他楼层没有天花板一致）
  const mat=(c,o={})=>material(c,{...o,userData:{noShadow:true}});
  const shade=m=>{m.receiveShadow=true;return m;};
  // 贴图材质：UV 由 batch.js 盒投影按"米"生成（boxUV），所以木地板和石板瓦在所有构件上密度一致
  const tx=(c,set,o={})=>{const m=new T.MeshStandardMaterial({color:c,roughness:.8,...set,...o});m.normalScale=new T.Vector2(.8,.8);m.userData={...(o.userData||{}),boxUV:true};return m;};
  const floorM=tx('#dac4a2',atticTextures().floor,{roughness:.59});
  const slateM=tx(LOFT.slate,exteriorTextures().slate,{roughness:.7,userData:{noShadow:true}});slateM.color.offsetHSL(0,0,.03);
  // 地板 + 前沿剖切边
  box(r,0,-.11,zc-t/2,2*A.hw+2*t,.22,D+t,floorM);
  box(r,0,-.05,A.z1-.02,2*A.hw+2*t,.18,.14,C.trim);
  // 踢脚线：后墙 + 两侧矮墙，白色木线压住墙地交接
  const kick=finish.trim,kh=.09,kd=.025;
  box(r,0,kh/2,A.z0+kd/2,2*A.hw,kh,kd,kick);
  for(const s of [1,-1])box(r,s*(A.hw-kd/2),kh/2,zc,kd,kh,D,kick);
  // 斜顶：每段一块厚板（内面刷白），外面贴一层石板瓦。左右两侧各自显式建（不用负缩放：合批会把镜像面翻成背面）
  const prof=[[A.flat[0],A.flat[1]],A.brk,[A.hw,A.knee],[A.hw,0]];   // 从平顶边往外、往下
  const basis=new T.Matrix4(),Z=new T.Vector3(0,0,1);
  // 沿剖面线段 p→q 放一块板：宽 L（沿线段）× 深 d（沿 z）× 厚 th；off>0 往屋外偏、<0 往屋里偏
  const slab=(p,q,th,d,z,m,off,extra=0)=>{
    const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy),mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2;
    let nx=dy/L,ny=-dx/L;if(nx*mx+ny*(my-1.4)<0){nx=-nx;ny=-ny;}                // 法线朝屋外
    const o=shade(new T.Mesh(new T.BoxGeometry(L+extra,d,th),m));
    basis.makeBasis(new T.Vector3(-ny,nx,0),Z,new T.Vector3(nx,ny,0));o.quaternion.setFromRotationMatrix(basis);
    o.position.set(mx+nx*off,my+ny*off,z);r.add(o);return o;
  };
  const skin=(p,q,d,z,m)=>{const o=slab(p,q,.001,d,z,m,t+.004,t*1.2);return o;};
  for(const s of [1,-1]){
    const P=prof.map(([x,y])=>[s*x,y]);
    for(let i=0;i<P.length-1;i++){
      const knee=i===P.length-2;
      if(knee){slab(P[i],P[i+1],t,D,zc,finish.panel,t/2,t*1.2);continue;}   // 矮墙通长
      slab(P[i],P[i+1],t,Dr,zr,finish.ceiling,t/2,t*1.2);
      skin(P[i],P[i+1],Dr,zr,slateM);
    }
  }
  // 木构：一榀榀椽子沿剖面走一圈（避开穹顶圆洞），转折处纵向檩条通长
  const beam=finish.beam,bw=.12,bd=.13;
  const frame=(z,from=0)=>{for(const s of [1,-1]){const P=prof.map(([x,y])=>[s*x,y]);for(let i=from;i<P.length-1;i++)slab(P[i],P[i+1],bd,bw,z,beam,-bd/2,i===0?0:bd);}};
  for(const z of [A.z0+.12,A.zR-.07]){frame(z);slab([-A.flat[0],A.flat[1]],[A.flat[0],A.flat[1]],bd,bw,z,beam,-bd/2);}   // 整榀：后墙一榀、剖切口一榀
  const n=4;for(let k=1;k<n;k++)frame(A.z0+.12+(A.zR-A.z0-.19)*k/n,1);                                                // 中间只走斜面（避开穹顶圆洞）
  for(const z of [2.35,A.z1-.07])frame(z,2);                                                                           // 揭开的前段：矮墙上的立柱
  for(const s of [1,-1]){
    for(const [x,y] of [A.flat,A.brk])box(r,s*(x-bd*.6),y-bd*.7,zr,bw,bw,Dr,beam);
    box(r,s*(A.hw-bd*.6),A.knee-bd*.7,zc,bw,bw,D,beam);                                                               // 矮墙压顶木通长
  }
  // 平顶：中间开圆洞（上面一层石板瓦，从高处看是屋面）
  const [fx,fy]=A.flat;
  const ceil=new T.Shape([new T.Vector2(-fx,-A.z0),new T.Vector2(fx,-A.z0),new T.Vector2(fx,-A.zR),new T.Vector2(-fx,-A.zR)]);
  ceil.holes.push(new T.Path().absarc(0,-A.dome.z,A.dome.r,0,Math.PI*2,true));
  const cg=new T.ExtrudeGeometry(ceil,{depth:t,bevelEnabled:false,curveSegments:48});cg.rotateX(-Math.PI/2);
  const cm=shade(new T.Mesh(cg,finish.ceiling));cm.position.y=fy;r.add(cm);
  const top=shade(new T.Mesh(new T.ShapeGeometry(ceil,48).rotateX(-Math.PI/2),slateM));top.position.y=fy+t+.003;r.add(top);
  // 穹顶：鼓座 + 半球（顶上留天窗），内外分两片：内壁 BackSide 白，外壁石材 / 石板
  const dm=A.dome,dy0=fy+t,cap=.22;
  const drum=new T.CylinderGeometry(dm.r,dm.r,dm.drum,64,1,true),sph=new T.SphereGeometry(dm.r,64,20,0,Math.PI*2,cap,Math.PI/2-cap);
  for(const [geo,y,out] of [[drum,dy0+dm.drum/2,LOFT.stone],[sph,dy0+dm.drum,LOFT.slate]])
    for(const [side,c] of [[T.FrontSide,out],[T.BackSide,LOFT.wall]]){const paint=side===T.BackSide?finish.ceiling.clone():mat(c,{side});paint.side=side;const m=shade(new T.Mesh(geo,paint));m.position.set(0,y,dm.z);r.add(m);}
  const ring=new T.Mesh(new T.TorusGeometry(dm.r+.04,.07,8,64),mat(C.trim));ring.rotation.x=Math.PI/2;ring.position.set(0,fy-.02,dm.z);r.add(ring);
  const lantY=dy0+dm.drum+dm.r*Math.cos(cap),lantR=dm.r*Math.sin(cap);
  const sky=new T.Mesh(new T.CircleGeometry(lantR,32),new T.MeshBasicMaterial({color:'#dfe9e4',side:T.DoubleSide,userData:{noShadow:true,pane:'sky'}}));sky.rotation.x=Math.PI/2;sky.position.set(0,lantY,dm.z);r.add(sky);
  const lr=new T.Mesh(new T.TorusGeometry(lantR,.05,8,32),mat(C.brass));lr.rotation.x=Math.PI/2;lr.position.set(0,lantY,dm.z);r.add(lr);
  // 后山墙：折线轮廓，开圆窗
  const gp=[[-A.hw,0],[-A.hw,A.knee],[-A.brk[0],A.brk[1]],[-fx,fy],[fx,fy],[A.brk[0],A.brk[1]],[A.hw,A.knee],[A.hw,0]];
  const gable=new T.Shape(gp.map(([x,y])=>new T.Vector2(x,y)));
  gable.holes.push(new T.Path().absarc(0,A.win.y,A.win.r+.02,0,Math.PI*2,true));
  const gm=shade(new T.Mesh(new T.ExtrudeGeometry(gable,{depth:t,bevelEnabled:false,curveSegments:96}),finish.wallpaper));gm.position.z=A.z0-t;r.add(gm);
  const panel=wainscot(r,2*A.hw);panel.position.z=A.z0+.002;
  for(const side of [-1,1]){const p=wainscot(r,D-.04);p.position.set(side*(A.hw-.006),0,zc);p.rotation.y=-side*Math.PI/2;}
   addRoundWindow(r,{y:A.win.y,z:A.z0,r:A.win.r,depth:t});
  return g;
}
export function buildModel(gray=false) {
  const root=new T.Group(), architecture=new T.Group(),rooms=[];
  root.add(architecture);
  const plinth=base(architecture);
  const facade=new T.Group();facade.position.set(...FACADE.hinge);architecture.add(facade);
  for(let k=0;k<FLOORS;k++) {
    const room=new T.Group();room.position.y=levelY(k);room.userData.room=k;root.add(room);rooms.push(room);
    roomShell(room,k,gray);
    stairLevel(architecture,k,gray);
    if(!gray) {
      text(room,`${ROOMS[k].no}  ${ROOMS[k].name}`,ROOM.x0+1.2,.27,ROOM.z1+.07,1.9,.23,C.ink,C.trim,35);
      furnish(room,k);
    } else {
      box(room,-3,.77,-1.7,3,.16,1.2,C.white);
      box(room,-4,1.6,-3.4,1.5,1.8,.45,C.white);
    }
  }
  const {dome,M:exterior}=buildExterior(architecture,facade,gray);
  rooms.push(attic(root));
  const tabletop=new T.Group();architecture.add(tabletop);props(tabletop);buildDesk(tabletop,gray);
  const model={root,architecture,facade,rooms,dome,tabletop,plinth,exterior};
  // 剖开：正立面板绕左前角转开，同时整体外移，檐口与阳台不会扫进左侧转角
  model.setOpen=(open)=>{
    facade.rotation.y=open?FACADE.openAngle:0;
    facade.position.set(...FACADE.hinge);
    if(open)facade.position.add(new T.Vector3(...FACADE.openShift));
  };
  model.setOpen(true);
  return model;
}
