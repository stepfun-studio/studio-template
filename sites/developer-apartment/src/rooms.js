import * as T from 'three';
import { ROOMS } from './data.js';
import { C,box,cylinder,sphere,torus,rod,line,text,texture,panel,outline,material } from './primitives.js';
import { compile } from './compile.js';
import { design } from './design301.js';
import { game as game401 } from './game401.js';
import { music as music501 } from './music501.js';
import { director as director601 } from './director601.js';
import { arch701 } from './arch701.js';
import { writer101 } from './writer101.js';
import { science801 } from './science801.js';

function desk(p,x,z,w=3,d=1.2,color=C.wood,height=.76) {
  box(p,x,height,z,w,.12,d,color);
  for(const dx of [-w/2+.12,w/2-.12])for(const dz of [-d/2+.1,d/2-.1])box(p,x+dx,height/2,z+dz,.09,height,.09,color);
}
function chair(p,x,z,color=C.wood) {
  box(p,x,.48,z,.58,.1,.58,color);box(p,x,.91,z+.25,.58,.76,.09,color);
  for(const dx of [-.22,.22])for(const dz of [-.22,.22])box(p,x+dx,.23,z+dz,.07,.46,.07,color);
}
function lamp(p,x,z,color=C.iron) {
  cylinder(p,x,.86,z,.18,.04,color);rod(p,[x,.88,z],[x,1.43,z-.08],.027,color);
  rod(p,[x,1.43,z-.08],[x+.22,1.62,z-.2],.027,color);cylinder(p,x+.22,1.61,z-.2,.21,.24,color,16,.09);
  cylinder(p,x+.22,1.48,z-.2,.17,.025,C.ivory);
}
function monitor(p,x,z,w=1.2,h=.72,color=C.iron,tex=null) {
  box(p,x,.84,z,.5,.04,.34,color);box(p,x,1.02,z,.06,.4,.08,color);
  box(p,x,1.35,z,w,h,.11,color);
  if(tex)panel(p,x,1.35,z+.065,w-.09,h-.09,tex);
}
function grid(p,color,spacing=.5,y=.018) {
  for(let x=-7.5;x<=3;x+=spacing)line(p,[[x,y,-3.5],[x,y,3.6]],color,.48);
  for(let z=-3.5;z<=3.6;z+=spacing)line(p,[[-7.5,y,z],[3,y,z]],color,.48);
}
// s：超采样倍率——按原 1024×512 坐标作画，画布放大 s 倍，近景放大时字不糊
function board(p,x,y,w,h,draw,s=1) { return panel(p,x,y,-3.665,w,h,texture((c,W,H)=>{c.scale(s,s);draw(c,W/s,H/s);},1024*s,512*s)); }
function plant(p,x,z,color='#5f8c68') {
  cylinder(p,x,.24,z,.23,.46,C.stone,16,.3);
  for(let i=0;i<7;i++) {
    const a=i*2.4,r=.28+(i%2)*.14,y=.6+i*.12;
    rod(p,[x,.4,z],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],.018,color);
    const leaf=sphere(p,x+Math.cos(a)*r,y,z+Math.sin(a)*r,.19,color);leaf.scale.set(.6,1.5,.45);leaf.rotation.z=a;
  }
}
// 101 作家：纸上春天 —— 全部在 writer101.js
function writer(p) { writer101.build(p); }
function engineer(p,R) {
  grid(p,'#4b7354',.65);
  board(p,-2.2,1.65,10.6,3,(c,w,h)=>{c.fillStyle='#15372a';c.fillRect(0,0,w,h);c.font='17px monospace';for(let j=0;j<24;j++)for(let i=0;i<65;i++){c.fillStyle=(i+j)%7===0?'#5d9266':'#28523a';c.fillText('.:+#'[Math.floor((i*7+j*3)%4)],i*16,j*22);}c.fillStyle='#c5dca2';c.font='34px monospace';c.fillText('// 周五别上线',410,88);},2);
  desk(p,-2.1,-1.9,4.2,1.15,'#233f2d');
  // 两块屏幕是活的（compile.js）：编辑器 + 终端，写 alpha=0，字符化后仍清晰
  monitor(p,-3,-2.15,1.44,.82,C.iron);monitor(p,-1.4,-2.15,.66,1.24,C.iron);
  compile.screen(p,-3,1.35,-2.085,1.35,.73,'wide');compile.screen(p,-1.4,1.35,-2.085,.57,1.15,'tall');
  for(let row=0;row<4;row++)for(let col=0;col<15;col++)box(p,-3+col*.065,.86,-1.56+row*.07,.054,.035,.055,'#a1b99a');
  chair(p,-2.2,-.5,'#17251b');cylinder(p,-.7,.99,-1.65,.095,.36,'#c2cfb0');
  text(p,'~ ~',-.69,1.39,-1.6,.5,.36,R.accent,null,60);
  // A GPU cabinet inside a recognizably classical mantelpiece.
  box(p,-6,1.24,-2.7,1.9,.2,.85,C.stone);box(p,-6,.1,-2.7,2.1,.19,1,C.stone);
  for(const x of [-6.76,-5.24])box(p,x,.66,-2.7,.22,1.15,.72,C.stone);
  box(p,-6,.69,-2.72,1.14,1.05,.7,'#101f16');
  for(let j=0;j<3;j++) {
    torus(p,-6,.33+j*.34,-2.33,.14,.025,R.accent);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;line(p,[[-6,.33+j*.34,-2.3],[-6+Math.cos(a)*.12,.33+j*.34+Math.sin(a)*.12,-2.3]],R.accent);}
  }
  text(p,'算力壁炉',-6,1.56,-2.27,1.6,.32,R.accent,null,42);
  // 右后：两台机柜（正面的指示灯面板是活的，见 compile.js），原来的清单板变成了编译后弹出的悬浮窗
  for(const x of [1.25,2.15]){
    box(p,x,1.05,-3.25,.8,2.1,.8,'#0f1d15');box(p,x,.04,-3.25,.86,.08,.86,'#1b3325');box(p,x,2.13,-3.25,.86,.06,.86,'#1b3325');
    for(const dx of [-.36,.36])box(p,x+dx,1.05,-2.84,.05,2.04,.04,'#2a4a36');
  }
  // 线缆：桌下汇成一束，沿地面走进机柜
  for(let i=0;i<4;i++){const o=i*.05;rod(p,[-.1,.05,-1.75+o],[.55,.05,-2.2+o],.02,'#2f5a3f');rod(p,[.55,.05,-2.2+o],[1.0+i*.12,.05,-2.84],.02,'#2f5a3f');}
  // 桌面：台灯、橡皮鸭（暖色会保留成琥珀，是字符房间里唯一的暖点）
  lamp(p,-.35,-2.05,'#203a2a');
  const duck=(x,y,z,s)=>{const b=sphere(p,x,y+.07*s,z,.1*s,'#e3c04a');b.scale.set(1.25,.85,1);sphere(p,x+.07*s,y+.17*s,z,.065*s,'#e3c04a');const k=box(p,x+.14*s,y+.16*s,z,.06*s,.025*s,.05*s,'#d9822f');k.castShadow=false;};
  duck(-3.95,.82,-1.6,1);
  // 地毯：工位下一块深色地毯，把房间分区
  box(p,-2.2,.012,-1.1,4.6,.02,2.6,'#1a3526');
  // 左墙：书架（书脊朝房间）
  box(p,-7.62,1.05,1.4,.06,2.1,2.5,'#1b3325');for(const z of [.17,2.63])box(p,-7.4,1.05,z,.44,2.1,.05,'#1b3325');box(p,-7.4,2.12,1.4,.44,.05,2.5,'#1b3325');
  for(let r=0;r<5;r++){
    const y=.12+r*.42;box(p,-7.38,y,1.4,.42,.04,2.42,'#2c4c38');
    if(r===4)continue;
    let z=.22;for(let i=0;;i++){const t=.06+((i*37+r*11)%5)*.018,hh=.24+((i*53+r*7)%4)*.035;if(z+t>2.58)break;if(((i+r*3)%9)!==8)box(p,-7.36,y+.02+hh/2,z+t/2,.3,hh,t,['#2f6b45','#3d7d55','#24513a','#4f8f64','#1f4431'][(i+r)%5]);z+=t+.012;}
  }
  // 右前：懒人角——豆袋、小茶几、开着的笔记本
  {const b=sphere(p,1.9,.32,1.7,.62,'#244a35');b.scale.set(1.15,.55,1.05);}
  box(p,.55,.34,2.15,1.0,.05,.62,'#203a2a');for(const dx of [-.42,.42])for(const dz of [-.24,.24])box(p,.55+dx,.16,2.15+dz,.05,.32,.05,'#203a2a');
  box(p,.45,.38,2.2,.48,.025,.34,C.iron);{const l=box(p,.45,.52,2.04,.48,.3,.02,C.iron);l.rotation.x=-.25;}
  duck(.85,.365,2.25,.7);
  plant(p,-7.1,3.1,'#4f8a5e');
  p.traverse(o=>{if(o.isMesh&&o.geometry.type==='BoxGeometry')outline(o,'#588e61');});
  // 房间中央的光标由 compile.js 在合批后单独添加（要闪烁、要飞进屏幕）
}
// 301 设计师：整间房是一个打开着的设计文件 —— 全部在 design301.js
function designer(p) { design.build(p); }

function game(p) { game401.build(p); }
function gameOld(p,R) {
  grid(p,'#8c7c95',.7);
  const tex=texture((c,w,h)=>{c.fillStyle='#333c63';c.fillRect(0,0,w,h);c.fillStyle='#d6d4bd';for(const [x,y] of [[170,90],[530,140],[750,75]]){c.fillRect(x,y,130,35);c.fillRect(x+35,y-28,66,35);}c.fillStyle='#88a093';c.fillRect(0,h-80,w,80);c.fillStyle='#cbb976';for(let i=0;i<5;i++)c.fillRect(320+i*76,h-180,66,55);c.fillStyle='#e6c25d';c.fillRect(w-140,h-330,12,250);c.fillStyle='#d69081';c.fillRect(w-125,h-330,90,70);});
  desk(p,-3,-2.45,3.4,1.1,'#67516c');monitor(p,-3,-2.55,2.4,1.4,C.iron,tex);
  box(p,-1.7,.85,-2.22,.48,.12,.38,'#cdc2a9');box(p,-1.7,1,-2.3,.28,.3,.055,'#b38b62');
  const platforms=[[-4.7,.45,1.2,2.2],[-2.4,.95,.3,2],[-.3,1.5,-.6,1.7],[1.35,2,-1.5,1.5]];
  for(const [x,y,z,w] of platforms) {
    box(p,x,y,z,w,.32,.8,'#c89576');
    for(let xx=x-w/2;xx<x+w/2;xx+=.42)box(p,xx+.19,y+.2,z,.4,.1,.86,'#e0c89b');
    for(let j=0;j<2;j++)for(let xx=x-w/2;xx<x+w/2;xx+=.45)line(p,[[xx,y-.16+j*.16,z+.406],[xx+.4,y-.16+j*.16,z+.406]],'#8e635a');
    const coin=cylinder(p,x,y+.7,z,.16,.065,R.accent,12);coin.rotation.x=Math.PI/2;
  }
  box(p,-5.6,1,-1.4,.75,2,.8,'#b87b72');box(p,-5.6,1.28,-.94,.57,.5,.06,'#3e3550');box(p,-5.6,.78,-.81,.65,.12,.46,'#e0c495');
  box(p,.4,2.5,-1.6,.53,.53,.53,R.accent);text(p,'?',.4,2.5,-1.32,.4,.4,'#5a4563',null,86);
  text(p,'01    × 08',.5,2.82,-3.54,2.8,.35,'#e8dcb9',null,45);
  const star=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,r=i%2?.13:.3,x=Math.cos(a)*r,y=Math.sin(a)*r;i?star.lineTo(x,y):star.moveTo(x,y);}star.closePath();
  const mesh=new T.Mesh(new T.ExtrudeGeometry(star,{depth:.09,bevelEnabled:false}),material(R.accent));mesh.position.set(2.1,1.15,1);p.add(mesh);
}
// 501 音乐制作人：声波长成世界 —— 全部在 music501.js（旧静态灰模留作参考）
function music(p) { music501.build(p); }
function musicOld(p,R) {
  grid(p,'#b578b3',.55);
  for(const x of [-7.5,3])rod(p,[x,.025,-3.5],[x,.025,3.7],.025,'#d590bf');
  desk(p,-2.3,-1.6,4.2,1.2,'#4a3454');
  box(p,-2.7,.87,-1.35,1.95,.15,.62,'#191626');
  for(let i=0;i<21;i++) {
    box(p,-3.6+i*.086,.967,-1.26,.077,.04,.44,'#dad3d5');
    if(i%7!==2&&i%7!==6)box(p,-3.56+i*.086,1.02,-1.42,.041,.06,.22,'#211d2d');
  }
  for(const x of [-4.06,-.45]) {
    box(p,x,1.24,-1.86,.5,.86,.45,'#211c2e');
    for(const [y,r] of [[1.1,.15],[1.48,.07]])torus(p,x,y,-1.624,r,.026,'#c98bb6');
  }
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)box(p,-1.22+i*.135,.88,-1.22+j*.135,.11,.06,.11,(i+j)%3===0?'#8bc8c1':'#ca84ad');
  for(let i=0;i<7;i++)box(p,-6.8+i*.39,.8+Math.sin(i*.76)**2*.65,-3.48,.26,1+Math.sin(i*.76)**2*1.3,.22,'#714b79');
  const sun=new T.Mesh(new T.CircleGeometry(.87,48),new T.MeshBasicMaterial({color:'#d5949d'}));sun.position.set(.7,2,-3.57);p.add(sun);
  for(let i=0;i<5;i++)box(p,.7,1.35+i*.16,-3.54,1.7,.045,.02,R.wall);
  torus(p,.7,2,-3.51,1.09,.012,'#b48bbc');torus(p,.7,2,-3.51,1.29,.011,'#815e90');
  cylinder(p,-2.6,.4,.3,.39,.7,'#5b3b63');
  const guitar=new T.Group();guitar.position.set(1.8,.1,-.1);guitar.rotation.z=-.15;p.add(guitar);
  const b=sphere(guitar,0,.5,0,.34,'#ad8670');b.scale.set(.8,1,.3);const b2=sphere(guitar,0,.82,0,.26,'#ad8670');b2.scale.set(.8,1,.3);
  box(guitar,0,1.2,0,.09,.85,.07,C.wood);torus(guitar,0,.66,.11,.09,.012,C.iron);
  for(const dx of [-.02,0,.02])line(guitar,[[dx,.4,.12],[dx,1.68,.05]],C.ivory);
  text(p,'♪',-1.5,1.65,-.25,.65,.85,R.accent,null,95);
}
// 601 导演：舞台剧换景 —— 全部在 director601*.js（旧静态灰模留作参考）
function director(p) { director601.build(p); }
function directorOld(p,R) {
  for(let x=-7.5;x<3;x+=.24)line(p,[[x,.025,-3.4],[x,.025,3.5]],'#a88e6e',.6);
  desk(p,-5.6,-2.4,2.5,1.1,'#494d49');monitor(p,-5.6,-2.6,1.55,.84,C.iron,texture((c,w,h)=>{c.fillStyle='#262f35';c.fillRect(0,0,w,h);c.fillStyle='#c4ac83';c.fillRect(40,30,550,250);for(let i=0;i<6;i++){c.fillStyle=['#719997','#c4a77e','#a18079'][i%3];c.fillRect(30+i*150,330+(i%2)*65,130,52);}}));
  box(p,.5,1.58,-2.5,3.5,2.86,.06,'#77987b');
  for(const x of [-1.35,2.35])rod(p,[x,0,-2.5],[x,3,-2.5],.035,C.iron);
  rod(p,[-1.35,3,-2.5],[2.35,3,-2.5],.035,C.iron);
  const cx=-2.2,cz=.3;
  for(let i=0;i<3;i++){const a=i*2.094;rod(p,[cx,1.2,cz],[cx+Math.cos(a)*.5,.06,cz+Math.sin(a)*.5],.035,C.iron);}
  box(p,cx,1.45,cz,.54,.4,.38,C.iron);const lens=cylinder(p,cx,1.45,cz+.36,.16,.3,C.iron);lens.rotation.x=Math.PI/2;torus(p,cx,1.45,cz+.52,.13,.026,'#9aa7a2');
  for(const x of [-.55,2.1]) {
    rod(p,[x,0,.6],[x,2.28,.6],.03,C.iron);
    for(const dx of [-.3,.3])rod(p,[x,.24,.6],[x+dx,0,.85],.022,C.iron);
    box(p,x,2.33,.6,.69,.54,.16,C.iron);box(p,x,2.33,.7,.61,.46,.015,'#f2dfb4',{emissive:'#f2dfb4',emissiveIntensity:.4});
  }
  chair(p,-4.5,1,'#615245');
  box(p,-4.5,.62,1,.63,.38,.055,C.iron);box(p,-4.5,.84,1,.63,.08,.06,C.white);
  for(let i=0;i<5;i++){const s=box(p,-4.77+i*.12,.84,1.04,.055,.085,.015,C.iron);s.rotation.z=-.5;}
  text(p,'SCENE 06',-4.5,.64,1.04,.52,.24,C.white,null,36);
  for(let i=0;i<3;i++)board(p,-2.95+i*.87,2.17,.68,.53,(c,w,h)=>{c.fillStyle='#e9dfc9';c.fillRect(0,0,w,h);c.strokeStyle='#626257';c.lineWidth=7;c.strokeRect(45,40,w-90,h-80);c.beginPath();c.moveTo(70,390);c.lineTo(430,150);c.lineTo(880,390);c.stroke();});
  for(let i=0;i<8;i++)box(p,-5.7+i*.92,.025,2.8,.85,.035,.34,['#9bb8ac','#cbb588','#b18d7d'][i%3]);
  box(p,-1.94,.04,2.8,.045,.06,.59,C.white);
}
// 701 建筑师：营造法式图样房 —— 全部在 arch701.js
function architect(p,R) { arch701.build(p,R); }
// 801 科学家：分子之后是宇宙 —— 全部在 science801*.js
function scientist(p) { science801.build(p); }
export function furnish(parent,index) {
  const set=new T.Group();parent.add(set);set.name=`room-${index+1}-furnishing`;
  [writer,engineer,designer,game,music,director,architect,scientist][index](set,ROOMS[index]);
}
