import {T,box,cyl,mesh,mat,group} from './kit.js';
import {sign} from './architecture.js';
import {PALETTE as P} from './corner-data.js';
import {plant,chair,table,stool,cup,bottle,pendant} from './corner-props.js';

// Collision rectangles share the exact furniture dimensions; units are meters.
export function furnish(shop){
  const {root:g,id}=shop;shop.colliders=[];
  const solid=(w,h,d,x,y,z,color)=>{shop.colliders.push({x,z,w,d});return box(w,h,d,x,y,z,color,g);};
  const obstacle=(x,z,w,d)=>shop.colliders.push({x,z,w,d});
  for(let x=0;x<12;x++)for(let z=0;z<12;z++){
    if(id==='mart'&&x+z>17)continue;
    const color=id==='bar'?((x+z)%2?'#a587aa':'#735977'):id==='diner'?((x+z)%2?'#fff1cc':'#daaa81'):id==='room'?'#d6dacf':((x+z)%2?'#fff4da':'#f0e2c5');
    box(.494,.026,.494,-2.75+x*.5,.07,-2.75+z*.5,color,g);
  }
  if(id==='mart'){
    solid(5.35,1.05,.66,-.05,.61,-2.5,P.paper);box(5.45,.11,.77,-.05,1.18,-2.5,P.blue,g);
    for(let k=0;k<4;k++){
      const x=-2.12+k*1.36;box(1.24,2.42,.44,x,1.34,-2.55,'#bad3d1',g);box(1.13,2.27,.04,x,1.35,-2.3,'#f4ffed',g);
      for(let y=0;y<4;y++){box(1.1,.045,.36,x,.5+y*.51,-2.1,P.white,g);for(let j=0;j<7;j++)bottle(g,x-.43+j*.14,.52+y*.51,-2.06,[P.orange,P.blue,P.leaf,P.yellow][(j+y+k)%4]);}
      for(const a of [-.6,.6])box(.035,2.4,.055,x+a,1.34,-1.94,P.metal,g);box(.035,.35,.055,x+.45,1.3,-1.89,P.metal,g);
    }
    sign('冷藏好物  /  KEEP IT FRESH',4.8,.28,0,2.75,-1.98,{bg:P.blue,fg:P.white,parent:g,fontScale:.55});
    solid(.9,1.26,2.5,-1.9,.71,.15,P.paper);
    for(let level=0;level<3;level++){
      const y=.42+level*.38;box(1,.045,2.65,-1.9,y,.15,P.blue,g);
      for(let row=0;row<8;row++)for(const x of [-2.16,-1.67]){box(.24,.27,.21,x,y+.16,-.93+row*.31,[P.orange,P.yellow,P.mint,P.berry][(row+level)%4],g);box(.16,.07,.01,x,y+.18,-.815+row*.31,P.paper,g);}
    }
    solid(1.72,.94,.8,.48,.56,-.55,P.cyan);box(1.88,.09,.91,.48,1.08,-.55,P.paper,g);
    box(.4,.045,.3,.83,1.16,-.51,P.metal,g);const screen=box(.38,.28,.05,.83,1.32,-.56,P.metal,g);screen.rotation.x=-.2;sign('欢迎光临',.33,.18,.83,1.34,-.52,{bg:P.ink,fg:P.cyan,parent:g});
    box(.58,.55,.46,-.02,1.37,-.64,P.paper,g);sign('HOT',.4,.14,-.02,1.38,-.399,{bg:P.orange,fg:P.white,parent:g});
    sign('好好吃饭 · 好好生活',2.8,.55,-2.80,2.4,.2,{bg:P.paper,fg:P.blue,rot:Math.PI/2,parent:g});
    for(const x of [-1.5,1.5])box(.1,.04,4.6,x,3.48,-.1,mat(P.white,1.2),g);
    plant(g,2.25,-1.65,.75);obstacle(2.25,-1.65,.7,.7);shop.spawn=[1.25,1.65,1.3];shop.look=[0,1.35,-1.7];
  }else if(id==='coffee'){
    // A tiled wainscot, floating cup shelf and framed roast print give the room depth.
    for(let i=0;i<16;i++)box(.33,.86,.035,-2.62+i*.35,.56,-2.792,i%2?P.lightWood:P.wood,g);
    for(const y of [.18,.54,.9])box(5.55,.014,.042,0,y,-2.766,P.paper,g);
    box(.35,.08,2.4,-2.65,2.05,-.2,P.lightWood,g);
    for(let i=0;i<7;i++)cup(g,-2.57,2.1,-1.16+i*.31,P.paper);
    sign('DAILY\nROAST',1.2,1.35,-2.797,2.63,.1,{bg:P.yellow,fg:P.ink,rot:Math.PI/2,parent:g,fontScale:.22});
    solid(4.9,1.0,.88,-.15,.58,-1.6,P.lightWood);box(5.04,.09,1.02,-.15,1.12,-1.6,P.paper,g);
    box(1.08,.56,.52,-.95,1.45,-1.62,P.metal,g);box(1.02,.13,.57,-.95,1.65,-1.58,P.yellow,g);
    for(const x of [-1.25,-.7]){cyl(.06,.13,x,1.14,-1.29,P.paper,g);box(.06,.12,.16,x,1.39,-1.31,P.metal,g);cup(g,x,1.2,-1.14);}
    cyl(.14,.4,-1.87,1.37,-1.65,P.metal,g);cyl(.18,.24,-1.87,1.68,-1.65,'#997759',g);
    box(1.25,.43,.6,1.47,1.36,-1.6,new T.MeshStandardMaterial({color:'#e4f4de',transparent:true,opacity:.2,depthWrite:false}),g);
    for(let i=0;i<5;i++)cyl(.1,.11,1.05+i*.2,1.2,-1.45,P.orange,g);
    sign('日常，值得一杯。',3.2,.52,0,2.5,-2.80,{bg:P.paper,fg:P.ink,parent:g});
    sign('ESPRESSO  18     LATTE  26     FILTER  28',3.5,.25,0,2.05,-2.80,{bg:P.paper,fg:P.ink,parent:g});
    for(const [x,z]of [[-1.75,1],[.2,.45]]){table(g,x,z,P.paper,.49);obstacle(x,z,1,1);chair(g,x,z+.77,P.yellow);obstacle(x,z+.77,.55,.55);chair(g,x,z-.72,P.yellow,Math.PI);obstacle(x,z-.72,.55,.55);cup(g,x-.13,.80,z);cyl(.045,.16,x+.14,.88,z,P.mint,g);}
    for(const x of [-1.5,.3,1.8])pendant(g,x,-1.1,P.yellow);
    plant(g,-2.4,2.4,.9);obstacle(-2.4,2.4,.7,.7);plant(g,2.4,-2.3,1.1);obstacle(2.4,-2.3,.8,.8);
    shop.spawn=[1.5,1.65,1.95];shop.look=[-.5,1.35,-1.5];
  }else if(id==='diner'){
    solid(5.1,1.02,.83,0,.58,-1.35,P.orange);box(5.25,.1,.95,0,1.14,-1.35,P.lightWood,g);
    solid(5.35,.88,.58,0,.52,-2.48,P.metal);box(5.5,.075,.7,0,1.01,-2.48,P.paper,g);
    for(const x of [-1.7,-.9]){cyl(.25,.14,x,1.13,-2.42,P.metal,g);cyl(.22,.06,x,1.23,-2.42,P.paper,g);}
    box(1.9,.35,.85,-1.25,2.8,-2.35,P.metal,g);box(.5,.7,.4,-1.25,3.23,-2.55,P.metal,g);
    for(let i=0;i<5;i++){const x=-2.12+i*1.05;stool(g,x,-.1,P.orange);obstacle(x,-.1,.5,.5);cyl(.14,.07,x,1.22,-1.22,P.paper,g);cyl(.115,.016,x,1.263,-1.22,P.orange,g);cup(g,x+.27,1.2,-1.4);}
    for(const [x,t]of [[-.3,'拉面 28'],[.65,'饭团 12'],[1.6,'关东煮 18'],[2.45,'热茶 8']])sign(t,.69,.9,x,2.3,-2.80,{bg:P.paper,fg:P.ink,parent:g,fontScale:.22});
    sign('深夜，也要好好吃饭',4.6,.43,0,3.13,-2.80,{bg:P.orange,fg:P.paper,parent:g});
    for(const x of [-1.8,0,1.8]){cyl(.015,.6,x,3.22,-.8,P.metal,g);const lantern=mesh(new T.SphereGeometry(.29,16,12),mat(P.orange,.35),x,2.72,-.8,g);lantern.scale.y=1.25;for(const y of [2.37,3.07])cyl(.15,.06,x,y,-.8,P.metal,g);}
    solid(1.25,.67,.68,-1.78,.4,2,P.orange);box(1.38,.12,.72,-1.78,.79,2,P.lightWood,g);obstacle(-1.78,1.2,1.3,.45);
    plant(g,2.4,-2.15,.7);shop.spawn=[1.45,1.65,1.9];shop.look=[-.2,1.6,-1.4];
  }else if(id==='bar'){
    solid(4.65,1.05,.83,-.2,.62,-1.3,P.berry);box(4.83,.13,.98,-.2,1.21,-1.3,P.lightWood,g);
    for(let i=0;i<20;i++)box(.035,.94,.045,-2.4+i*.23,.65,-.865,'#d8a0b8',g);
    box(4.9,2.45,.13,0,1.75,-2.8,'#413858',g);
    for(let level=0;level<3;level++){const y=.78+level*.66;box(4.7,.065,.32,0,y,-2.55,P.lightWood,g);box(4.6,.025,.04,0,y-.04,-2.36,mat('#f5afc9',1),g);for(let i=0;i<17;i++)bottle(g,-2.16+i*.265,y+.04,-2.48,[P.mint,P.orange,P.yellow,P.berry][(i+level)%4]);}
    sign('a little after hours',3.6,.45,0,3.08,-2.69,{bg:'#413858',fg:'#ffc2d7',parent:g});
    for(const x of [-1.8,-.7,.4,1.5]){stool(g,x,-.08,'#d397b5');obstacle(x,-.08,.5,.5);bottle(g,x,1.28,-1.4,P.leaf);cup(g,x+.23,1.28,-1.16);pendant(g,x,-1.3,P.berry);}
    solid(.78,.54,2.05,-2.34,.34,1.35,P.berry);box(.18,.76,2.07,-2.65,.68,1.35,'#d397b5',g);
    table(g,-1.43,1.28,P.lightWood,.43);obstacle(-1.43,1.28,.88,.88);cup(g,-1.43,.80,1.28);
    plant(g,2.42,-2.3,1.05);shop.spawn=[1.3,1.65,2];shop.look=[-.2,1.5,-1.4];
  }else{
    sign('下一间，会是什么？',4.4,.75,0,2.3,-2.80,{bg:P.paper,fg:P.ink,parent:g});
    sign('留一间空房，等你的好点子。',3.7,.38,0,1.65,-2.80,{bg:P.paper,fg:P.ink,parent:g,fontScale:.52});
    sign('05  /  COMING TO LIFE',3.5,.28,0,1.12,-2.80,{bg:P.mint,fg:P.ink,parent:g});
    solid(1.25,.6,.85,-1.9,.39,-1.55,P.lightWood);box(1.1,.72,.8,-1.88,.79,-1.57,P.paper,g);
    for(let i=0;i<3;i++){cyl(.18,.32,-2+i*.43,.25,.6,[P.yellow,P.mint,P.orange][i],g);cyl(.19,.035,-2+i*.43,.42,.6,P.paper,g);}obstacle(-1.6,.6,1.35,.5);
    const ladder=group(2,0,-1.5,0,g);for(const x of [-.31,.31]){const l=box(.07,2.3,.08,x,1.16,0,P.lightWood,ladder);l.rotation.x=-.15;}for(let i=0;i<6;i++)box(.65,.06,.08,0,.27+i*.34,.15-i*.055,P.lightWood,ladder);obstacle(2,-1.5,.8,.9);
    box(3,.018,2.2,0,.1,.3,'#eff0e3',g);for(const z of [-.8,1.4])box(3.05,.01,.04,0,.114,z,P.mint,g);for(const x of [-1.5,1.5])box(.04,.01,2.2,x,.114,.3,P.mint,g);
    plant(g,-2.2,2.2,1.15);obstacle(-2.2,2.2,.8,.8);pendant(g,0,0,P.mint);shop.spawn=[1.3,1.65,2];shop.look=[0,1.7,-2.4];
  }
}
