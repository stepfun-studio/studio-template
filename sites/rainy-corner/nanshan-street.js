import {T,group,mesh,cyl,rod,line} from './kit.js';
import {sign} from './architecture.js';
import {M,finish,block,seeded,metricUV} from './nanshan-materials.js';
import {planeTree,shrub,flowerBox,fallenLeaves} from './nanshan-greenery.js';
import {chair,table,cup,bench,bike} from './corner-props.js';
import {PALETTE as P,SHOPS,STREET,TREE_SITES} from './corner-data.js';

function pavers(parent){
  const random=seeded(43),tiles=[];
  const min=STREET.pavingCenter-STREET.pavingSize/2,max=STREET.pavingCenter+STREET.pavingSize/2;
  for(let row=0;row<Math.floor(STREET.pavingSize/.6);row++)for(let col=0;col<Math.ceil(STREET.pavingSize/.9);col++){
    const x=min+.45+col*.9+(row%2)*.45,z=min+.3+row*.6;
    if(x+.442>max||z+.292>max)continue;
    if(SHOPS.some(s=>Math.abs(x-s.x)<3.1&&Math.abs(z-s.z)<3.1&&(s.id!=='mart'||x-s.x+z-s.z<3.93)))continue;
    tiles.push([x,z]);
  }
  const geo=metricUV(new T.BoxGeometry(.884,.035,.584),1.8),stones=new T.InstancedMesh(geo,M.pavement,tiles.length),dummy=new T.Object3D(),color=new T.Color();
  tiles.forEach(([x,z],i)=>{dummy.position.set(x,.357,z);dummy.updateMatrix();stones.setMatrixAt(i,dummy.matrix);const shade=.90+random()*.15;stones.setColorAt(i,color.setRGB(shade,shade,shade*.99));});stones.receiveShadow=true;stones.castShadow=true;parent.add(stones);
}
function grate(parent,x,z,rot=0){
  const g=group(x,.147,z,rot,parent);block(.67,.018,.32,0,0,0,M.iron,g,.01);for(let i=0;i<12;i++)block(.025,.009,.255,-.3+i*.054,.014,0,finish('#101b1a',.85),g);return g;
}
function manhole(parent,x,z){
  cyl(.32,.018,x,.143,z,M.iron,parent);const ring=mesh(new T.TorusGeometry(.33,.018,8,36),finish('#7f8782',.65,.4),x,.154,z,parent);ring.rotation.x=Math.PI/2;
  for(let i=-4;i<=4;i++){const xx=i*.059,length=2*Math.sqrt(.28*.28-xx*xx);block(.012,.006,length,x+xx,.157,z,finish('#849089',.7,.25),parent);}
  for(const a of [-.13,.13])block(.06,.008,.035,x+a,.159,z,M.rubber,parent);
}
function arrow(parent,x,z,rot){
  const s=new T.Shape();[[-.09,-.8],[.09,-.8],[.09,.2],[.34,.2],[0,.85],[-.34,.2],[-.09,.2]].forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));s.closePath();const o=mesh(new T.ShapeGeometry(s),finish('#dfdfd2',.97),x,.144,z,parent);o.rotation.set(-Math.PI/2,0,rot);o.castShadow=false;
}
function railing(parent,x,z,length,rot=0){
  const g=group(x,.37,z,rot,parent),n=Math.floor(length/.15);
  for(const y of [.19,.75])rod([-length/2,y,0],[length/2,y,0],.018,M.iron,g);
  for(let i=0;i<=n;i++)rod([-length/2+i*length/n,.18,0],[-length/2+i*length/n,.74,0],.01,M.iron,g);
  for(const xx of [-length/2,length/2]){cyl(.033,.86,xx,.43,0,M.iron,g);mesh(new T.SphereGeometry(.046,12,8),M.iron,xx,.87,0,g);}
}
function treePit(parent,x,z){
  block(1.58,.04,1.46,x,.386,z,M.limestone,parent,.025);block(1.42,.018,1.30,x,.412,z,M.soil,parent);
  for(let i=-6;i<=6;i++){const a=i*.101;if(Math.abs(a)<.28)continue;block(.025,.012,1.24,x+a,.431,z,M.iron,parent);block(1.36,.012,.025,x,.431,z+a,M.iron,parent);}
}
function parasol(parent,x,z,color,scale=1){
  const g=group(x,0,z,0,parent);g.scale.setScalar(scale);cyl(.032,2.63,0,1.31,0,M.walnut,g);cyl(.25,.065,0,.035,0,M.limestone,g);
  const material=finish(color,.95);material.side=T.DoubleSide;
  const geo=new T.ConeGeometry(1.32,.52,12,1,true);const canopy=mesh(geo,material,0,2.58,0,g);canopy.castShadow=true;
  for(let i=0;i<12;i++){const a=i*Math.PI/6;rod([0,2.85,0],[Math.cos(a)*1.32,2.32,Math.sin(a)*1.32],.007,M.cream,g);rod([Math.cos(a)*1.32,2.32,Math.sin(a)*1.32],[Math.cos(a+Math.PI/6)*1.32,2.32,Math.sin(a+Math.PI/6)*1.32],.008,material,g);}
  cyl(.07,.07,0,2.88,0,M.bronze,g);return g;
}
function streetlamp(parent,x,z,rot=0){
  const g=group(x,.38,z,rot,parent);cyl(.065,4.65,0,2.38,0,M.iron,g,.045);cyl(.13,.36,0,.19,0,M.iron,g);cyl(.22,.075,0,.045,0,M.limestone,g);
  line([[0,4.58,0],[.08,4.96,0],[.47,5.15,0],[.85,4.96,0],[.85,4.79,0]],.035,M.iron,g);
  mesh(new T.ConeGeometry(.25,.17,24,1,true),M.iron,.85,4.70,0,g);const bulb=mesh(new T.SphereGeometry(.13,16,12),M.lamp,.85,4.56,0,g);bulb.scale.y=1.25;cyl(.17,.06,.85,4.4,0,M.iron,g);
}
function compactCar(parent,x,z,rot=0){
  const g=group(x,.14,z,rot,parent),paint=finish('#d3dacd',.3,.38),window=finish('#314946',.16,.36);
  block(1.76,.47,3.98,0,.65,0,paint,g,.15);block(1.68,.15,1.15,0,.94,1.33,paint,g,.10);block(1.69,.13,.6,0,.91,-1.65,paint,g,.08);
  const profile=new T.Shape();profile.moveTo(-1.36,.91);profile.lineTo(-.88,1.47);profile.lineTo(.43,1.47);profile.lineTo(.98,.92);profile.closePath();
  const geo=new T.ExtrudeGeometry(profile,{depth:1.45,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025});geo.rotateY(-Math.PI/2);mesh(geo,window,.725,0,0,g);
  block(1.40,.055,1.31,0,1.50,.16,paint,g,.025);
  for(const side of [-1,1]){
    for(const zz of [-1.26,1.27]){
      const wheel=mesh(new T.CylinderGeometry(.295,.295,.17,32),M.rubber,side*.82,.34,zz,g);wheel.rotation.z=Math.PI/2;
      const hub=mesh(new T.CylinderGeometry(.19,.19,.176,24),M.steel,side*.825,.34,zz,g);hub.rotation.z=Math.PI/2;
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;rod([side*.92,.34,zz],[side*.92,.34+Math.cos(a)*.175,zz+Math.sin(a)*.175],.014,M.iron,g);}
    }
    for(const zz of [-.95,.17]){block(.017,.32,.012,side*.888,.65,zz,M.iron,g);block(.025,.037,.16,side*.901,.83,zz-.18,M.steel,g,.008);}
    rod([side*.735,.94,.95],[side*.67,1.47,.43],.033,paint,g);rod([side*.735,.94,-1.34],[side*.67,1.47,-.88],.033,paint,g);rod([side*.738,.94,-.15],[side*.70,1.47,-.15],.04,paint,g);
    block(.17,.10,.22,side*.955,1.01,.66,paint,g,.045);
    block(.45,.14,.075,side*.52,.76,1.98,finish('#f2edce',.2,.15),g,.025);block(.38,.12,.07,side*.55,.75,-1.99,finish('#a83d31',.2),g,.02);
  }
  block(1.2,.12,.035,0,.55,2.016,M.iron,g,.02);for(let i=0;i<8;i++)block(.028,.1,.016,-.48+i*.138,.55,2.04,M.steel,g);
  sign('浙 A · 0526',.4,.105,0,.68,2.027,{parent:g,bg:'#386980',fg:'#e8eadc',fontScale:.5});return g;
}
function scooter(parent,x,z,rot=0){
  const g=group(x,.39,z,rot,parent),paint=finish('#d2b1a9',.32,.18);
  for(const zz of [-.48,.52]){const tire=mesh(new T.CylinderGeometry(.20,.20,.11,24),M.rubber,0,.21,zz,g);tire.rotation.z=Math.PI/2;const hub=mesh(new T.CylinderGeometry(.11,.11,.12,20),M.steel,0,.21,zz,g);hub.rotation.z=Math.PI/2;}
  block(.4,.12,.81,0,.32,0,paint,g,.055);block(.44,.44,.58,0,.54,-.38,paint,g,.11);block(.44,.12,.66,0,.81,-.3,finish('#4b3b32',.86),g,.055);
  const fairing=block(.40,.62,.20,0,.63,.45,paint,g,.08);fairing.rotation.x=-.15;rod([0,.34,.52],[0,1.05,.5],.026,M.steel,g);rod([-.28,1.02,.52],[.28,1.02,.52],.023,M.iron,g);
  const lamp=mesh(new T.SphereGeometry(.1,20,12),M.cream,0,1.04,.60,g);lamp.scale.z=.55;
  for(const a of [-1,1]){rod([a*.23,1.03,.5],[a*.31,1.25,.48],.011,M.steel,g);const mirror=mesh(new T.SphereGeometry(.058,16,8),M.steel,a*.31,1.27,.48,g);mirror.scale.z=.25;}
  rod([0,.33,-.24],[.22,.01,-.36],.022,M.iron,g);return g;
}
export function createNanshanStreet(){
  const g=group();block(STREET.size,.44,STREET.size,STREET.center,-.09,STREET.center,finish('#596260',.93),g,.04);block(STREET.size,.018,STREET.size,STREET.center,.139,STREET.center,M.asphalt,g);
  block(STREET.pavingSize,.20,STREET.pavingSize,STREET.pavingCenter,.252,STREET.pavingCenter,M.limestone,g,.028);pavers(g);
  for(let i=0;i<25;i++){
    const a=-9.6+i*.81;const crossing=a>4.2&&a<7.8;
    block(.794,crossing?.06:.18,.25,a,crossing?.177:.247,10.21,M.limestone,g,.018);block(.25,crossing?.06:.18,.794,10.21,crossing?.177:.247,a,M.limestone,g,.018);
  }
  const paint=finish('#e8dbc0',.96),yellow=finish('#c9ac55',.97);
  for(const d of [-.055,.055]){
    for(const [a,b]of [[-10.4,4.1],[8.0,10.2]]){block(b-a,.005,.026,(a+b)/2,.154,13.35+d,yellow,g);block(.026,.005,b-a,13.35+d,.154,(a+b)/2,yellow,g);}
    const curve=[];for(let i=0;i<=32;i++){const t=i*Math.PI/64;curve.push([10.2+Math.cos(t)*(3.15+d),.155,10.2+Math.sin(t)*(3.15+d)]);}line(curve,.015,yellow,g);
  }
  for(let i=0;i<6;i++){block(.44,.006,5.6,4.35+i*.66,.158,13.35,paint,g);block(5.6,.006,.44,13.35,.158,4.35+i*.66,paint,g);}
  arrow(g,-1.1,15,Math.PI/2);arrow(g,15,-.7,0);arrow(g,-5.5,11.76,-Math.PI/2);
  // One curbside parking bay, one car; the rest of the road stays legible.
  for(const xx of [10.65,12.88])block(.06,.005,4.82,xx,.16,-5.3,paint,g);for(const zz of [-7.7,-2.9])block(2.29,.005,.06,11.765,.16,zz,paint,g);
  compactCar(g,11.76,-5.3);
  for(const a of [-7,-.9,8.5]){grate(g,a,10.53);grate(g,10.53,a,Math.PI/2);}manhole(g,.7,12.35);manhole(g,14.4,.6);
  // Narrow tactile guidance strips and crossing warning pads, in natural ochre.
  for(let i=0;i<64;i++){const a=-9.5+i*.30;for(let k=0;k<3;k++){block(.285,.014,.021,a,.383,9.52+k*.08,yellow,g);block(.021,.014,.285,9.52+k*.08,.383,a,yellow,g);}}
  for(const [x,z]of [[6.05,9.8],[9.8,6.05]])for(let i=0;i<7;i++)for(let j=0;j<4;j++)cyl(.019,.018,x+(i-3)*.09,.388,z+(j-1.5)*.09,yellow,g);
  for(const [x,z,seed,scale]of TREE_SITES){treePit(g,x,z);planeTree(g,x,z,seed,scale);}
  fallenLeaves(g,[[-2.1,8.7],[9.1,.2]],150);
  railing(g,-6.8,9.92,4.0);railing(g,1.1,9.92,2.5);railing(g,9.92,-6.8,4.0,Math.PI/2);railing(g,9.92,2.8,1.1,Math.PI/2);
  streetlamp(g,-5.3,9.75,Math.PI/2);streetlamp(g,9.8,3.1,Math.PI);
  // A landscaped forecourt with real-scale garden edges, not a central toy pedestal.
  const garden=group(4.5,.37,4.6,0,g);block(3.7,.44,1.48,0,.22,0,M.limestone,garden,.045);block(3.5,.035,1.26,0,.46,0,M.soil,garden);
  for(let i=0;i<5;i++)shrub(garden,-1.44+i*.72,.48,0,.95,.65,50+i);
  const pavementFurniture=group(0,.385,0,0,g);bench(pavementFurniture,4.4,6.07);bench(pavementFurniture,7.0,4.25,Math.PI/2);
  // Dining terrace, layered planters, and small shop-specific pavement furniture.
  const patio=group(1,.385,-3.25,0,g);table(patio,-.45,0,P.paper,.52);chair(patio,-1.13,.13,'#846b55',-Math.PI/2);chair(patio,.29,.13,'#846b55',Math.PI/2);cup(patio,-.5,.80,0);parasol(patio,-.47,-.05,'#845b64',.91);
  const terrace=group(1.7,.385,1.6,0,g);table(terrace,0,0,P.paper,.48);chair(terrace,-.72,0,'#8a7d59',-Math.PI/2);chair(terrace,.72,0,'#8a7d59',Math.PI/2);cup(terrace,.12,.80,.07);parasol(terrace,0,0,'#d6c6a4',.82);
  const barTable=group(-1.45,.385,1.22,Math.PI/2,g);table(barTable,0,0,P.wood,.44);chair(barTable,-.68,0,'#80606c',-Math.PI/2);chair(barTable,.68,0,'#80606c',Math.PI/2);
  for(const [x,z,rot,w]of [[-2.67,3.9,Math.PI/2,1.7],[-4.5,-2.3,Math.PI/2,1.2],[2.8,-4.3,0,1.3],[8.05,-2.3,0,1.2],[3.15,.4,Math.PI/2,1.8]]){const p=group(x,.39,z,rot,g);flowerBox(p,0,0,0,w,Math.round(x*71+z*37));}
  bike(pavementFurniture,.2,8.7,'#579a9c',-.3);bike(pavementFurniture,1.85,8.55,'#7a8e86',-.3);scooter(g,-1.05,6.15,-Math.PI/3);
  for(const [x,z,text,rot]of [[.6,-4.1,'日常咖啡  /  今日手冲',0],[7.15,-1.76,'夜半食堂  /  一碗热汤',0],[-4.5,1.6,'BLUE HOUR  /  18:00',Math.PI/2]]){
    const board=group(x,.39,z,rot,g);block(.56,.87,.055,0,.58,0,M.walnut,board,.015);sign(text,.47,.73,0,.6,.035,{parent:board,bg:'#32413b',fg:'#eee3c9',fontScale:.115});for(const a of [-.2,.2])rod([a,1.0,0],[a,0,.29],.017,M.walnut,board);
  }
  const post=group(8.68,.39,9.22,0,g);cyl(.037,2.68,0,1.34,0,M.iron,post);block(1.67,.35,.06,0,2.32,0,M.iron,post,.025);sign('南山里',1.5,.22,0,2.37,.033,{parent:post,bg:'#315447',fg:'#edf0d9'});letter(post,'NANSHAN LANE',1.39,.095,0,2.22,.035);sign('慢行  SLOW',.72,.29,0,1.82,.015,{parent:post,bg:'#e9dfb9',fg:'#304037'});
  for(const [x,z]of [[-2.56,5.45],[8.9,7.9]]){block(.43,.78,.43,x,.77,z,M.iron,g,.035);block(.33,.035,.32,x,.93,z+.035,M.rubber,g);block(.40,.08,.46,x,1.18,z,M.iron,g,.025);}
  return g;
}
function letter(parent,text,w,h,x,y,z){sign(text,w,h,x,y,z,{parent,bg:'#315447',fg:'#edf0d9',fontScale:.62});}
