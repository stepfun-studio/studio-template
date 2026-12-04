import {T,group,mesh,cyl,rod,texture,signTextureSize} from './kit.js';
import {sign} from './architecture.js';
import {PALETTE as P} from './corner-data.js';
import {M,finish,block,metricUV} from './nanshan-materials.js';
import {flowerBox} from './nanshan-greenery.js';
import {tr,onLocaleChange} from './corner-i18n.js';

export function prism(points,depth,y,material,parent){
  const shape=new T.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});geo.rotateX(-Math.PI/2);metricUV(geo,material.userData.meters||2.4);return mesh(geo,material,0,y,0,parent);
}
export function lettering(text,w,h,x,y,z,{parent,fg=P.ink,rot=0,serif=false,weight=600}={}){
  const originalText=text;
  const [W,H]=signTextureSize(w,h);
  const draw=c=>{text=tr(originalText);c.clearRect(0,0,W,H);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';const family=serif?'"Songti SC","Noto Serif CJK SC",serif':'"PingFang SC","Microsoft YaHei",sans-serif';let size=H*.72;c.font=`${weight} ${size}px ${family}`;if(c.measureText(text).width>W*.95)size*=W*.95/c.measureText(text).width;c.font=`${weight} ${size}px ${family}`;c.fillText(text,W/2,H*.54);};
  const map=texture(draw,W,H);
  map.name=`lettering:${text}`;
  onLocaleChange(()=>{draw(map.image.getContext('2d'));map.name=`lettering:${text}`;map.needsUpdate=true;});
  const material=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.015,side:T.DoubleSide,toneMapped:false,depthWrite:false});const o=mesh(new T.PlaneGeometry(w,h),material,x,y,z,parent);o.rotation.y=rot;o.castShadow=false;return o;
}
function rail(parent,x,y,z,w,rot=0,h=.7){
  const g=group(x,y,z,rot,parent);for(const yy of [.07,h])rod([-w/2,yy,0],[w/2,yy,0],.019,M.iron,g);
  for(let i=0;i<=Math.round(w/.16);i++){const xx=-w/2+i*w/Math.round(w/.16);rod([xx,.04,0],[xx,h,0],.012,M.iron,g);}
  for(const xx of [-w/2,w/2])block(.046,h+.04,.05,xx,h/2,0,M.iron,g);return g;
}
function upperWindow(parent,x,y,z,w,h,{rot=0,wood=true,stone=true,blinds=false}={}){
  const g=group(x,y,z,rot,parent),frame=wood?M.walnut:M.iron;
  block(w+.18,h+.19,.13,0,0,-.015,M.iron,g);
  block(w-.05,h-.07,.026,0,0,.062,M.window,g);
  if(blinds)for(let i=0;i<Math.floor(h/.078);i++)block(w-.1,.016,.009,0,-h/2+.06+i*.078,.081,finish('#92978a',.86),g);
  for(const a of [-w/2,w/2])block(.075,h+.08,.13,a,0,.095,frame,g,.008);
  for(const yy of [-h/2,h/2])block(w+.1,.075,.13,0,yy,.095,frame,g,.008);
  block(.045,h,.065,0,0,.14,frame,g);for(const yy of [-h*.19,h*.2])block(w,.034,.065,0,yy,.14,frame,g);
  if(stone){for(const a of [-w/2-.13,w/2+.13])block(.14,h+.35,.23,a,0,.035,M.limestone,g,.009);block(w+.49,.16,.30,0,-h/2-.12,.06,M.limestone,g,.012);block(w+.43,.18,.27,0,h/2+.13,.05,M.limestone,g,.012);}
  // Thin daylight streaks catch light without making the glazing opaque.
  const reflection=new T.MeshBasicMaterial({color:'#d8e7d7',transparent:true,opacity:.075,depthWrite:false});
  for(const a of [-.23,.21]){const strip=block(.035,h*.78,.003,a,0,.176,reflection,g);strip.rotation.z=-.09;strip.castShadow=false;}
  return g;
}
function groundGlass(parent,x,z,w,frame,rot=0){
  const g=group(x,0,z,rot,parent);const glass=block(w,2.64,.014,0,1.48,0,M.glass,g);glass.castShadow=false;
  for(const a of [-w/2,w/2])block(.058,2.78,.1,a,1.47,0,frame,g,.005);
  for(const y of [.11,2.87])block(w,.065,.1,0,y,0,frame,g,.005);
  if(w>2){block(.047,2.72,.09,-.3,1.47,0,frame,g);block(w,.035,.08,0,2.32,0,frame,g);}
  block(w,.025,.03,0,.65,.015,finish('#d6d5c8',.7),g);return g;
}
function door(shop,x,z,rot=0,w=1.4){
  const parent=group(x,0,z,rot,shop.root),frame=shop.id==='mart'?M.iron:M.walnut;
  for(const xx of [-w/2-.055,w/2+.055])block(.11,2.91,.18,xx,1.49,0,frame,parent,.007);block(w+.18,.12,.18,0,2.96,0,frame,parent);
  const panel=group(0,0,0,0,parent);panel.userData.dynamic=true;groundGlass(panel,0,.025,w,frame);
  rod([w*.3,1.05,.13],[w*.3,1.5,.13],.018,M.bronze,panel);for(const y of [1.06,1.49])rod([w*.3,y,.04],[w*.3,y,.13],.012,M.bronze,panel);
  sign(shop.id==='room'?'等待一个好点子':'OPEN',.49,.16,0,2.02,.06,{parent:panel,bg:P.paper,fg:P.ink});
  block(w+.2,.06,.44,0,.015,.07,M.limestone,parent,.015);shop.door=panel;shop.doorWidth=w;shop.doorOpen=0;
}
function glazedUpperFloors(shop,points){
  const g=shop.root,wall=finish(P.white,.78,0,.12),frame=M.iron;
  shop.upperLights=[];
  for(const base of [3.63,6.36]){
    const level=group(0,base,0,0,g);level.name='mart-glazed-display-floor';
    prism(points,.13,0,wall,level);
    block(5.92,2.59,.17,0,1.4,-2.9,wall,level);
    block(.17,2.59,5.92,-2.9,1.4,0,wall,level);
    for(const [x,z,rot,w]of [[-1.03,2.96,0,3.8],[2.96,-1.03,Math.PI/2,3.8],[1.96,1.96,Math.PI/4,2.84]]){
      const glazing=groundGlass(level,x,z,w,frame,rot);glazing.scale.y=.91;
      if(rot===Math.PI/4){
        block(.047,2.48,.09,0,1.34,0,frame,glazing);
        for(const x of [-.12,.12])rod([x,1.06,.08],[x,1.48,.08],.015,M.bronze,glazing);
      }
    }
    // Shallow stocked shelves provide real depth behind the transparent glazing.
    for(const x of [-1.8,0,1.8]){
      block(1.55,1.72,.12,x,.98,-2.64,wall,level);
      for(const y of [.3,.76,1.22,1.68]){
        block(1.55,.055,.42,x,y,-2.44,M.steel,level);
        for(let i=0;i<7;i++)block(.14,.28,.16,x-.62+i*.205,y+.17,-2.35,finish([P.paper,P.cyan,P.orange,P.blue][i%4],.68),level,.015);
      }
    }
    block(1.75,.72,.72,-.85,.5,-.05,wall,level,.03);
    block(1.85,.055,.8,-.85,.89,-.05,M.oak,level,.012);
    for(const x of [-1.55,-.3])block(.1,.14,.17,x,.99,-.05,finish(P.cyan,.4),level,.014);
    for(const x of [-1.6,1.25])block(.075,.024,3.55,x,2.57,-.35,M.lamp,level);
    const light=new T.PointLight('#fff0d0',15,6,2);light.position.set(.15,2.25,.25);level.add(light);shop.upperLights.push(light);
  }
}
function roof(shop,material){
  const g=shop.root,h=shop.height;
  if(shop.roof==='gable'){
    const rise=shop.id==='coffee'?1.35:1.2,angle=Math.atan2(rise,3.13),length=Math.hypot(3.13,rise);
    const shape=new T.Shape();shape.moveTo(-2.96,0);shape.lineTo(0,rise);shape.lineTo(2.96,0);shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:5.92,bevelEnabled:false});metricUV(geo,material.userData.meters||2.4);mesh(geo,material,0,h,-2.96,g);
    for(const side of [-1,1]){
      const panel=block(length+.16,.13,6.38,side*1.55,h+rise/2+.04,0,M.slate,g);panel.rotation.z=-side*angle;
      const trim=block(length+.22,.14,.17,side*1.55,h+rise/2-.04,3.15,M.limestone,g);trim.rotation.z=-side*angle;
      for(let j=0;j<11;j++){const k=(j+.3)/11,xx=side*(3.14*(1-k)),yy=h+rise*k+.09;const row=block(.045,.04,6.37,xx,yy,0,finish('#646b61',.86),g);row.rotation.z=-side*angle;}
      const gutter=mesh(new T.CylinderGeometry(.066,.066,6.45,12),M.iron,side*3.16,h-.02,0,g);gutter.rotation.x=Math.PI/2;
    }
    for(let i=0;i<26;i++){const tile=mesh(new T.CylinderGeometry(.095,.095,.27,10,1,true,0,Math.PI),M.slate,0,h+rise+.08,-3.12+i*.25,g);tile.rotation.x=Math.PI/2;}
    const attic=mesh(new T.CircleGeometry(.25,32),M.window,0,h+.54,3.008,g);const ring=mesh(new T.TorusGeometry(.29,.066,10,32),M.limestone,0,h+.54,3.022,g);
    block(.035,.5,.03,0,h+.54,3.04,M.iron,g);block(.5,.035,.03,0,h+.54,3.04,M.iron,g);
  }else{
    block(5.98,.2,5.98,0,h+.07,0,M.limestone,g,.025);block(5.65,.035,5.65,0,h+.185,0,finish('#b2b4a6',.98),g);
    for(const x of [-2.86,2.86])block(.13,.28,5.88,x,h+.24,0,material,g);for(const z of [-2.86,2.86])block(5.88,.28,.13,0,h+.24,z,material,g);
    if(shop.id==='diner'){rail(g,0,h+.35,2.77,5.52);rail(g,2.77,h+.35,0,5.5,Math.PI/2);rail(g,-2.77,h+.35,0,5.5,Math.PI/2);}
    for(const x of [-1.8,-.3]){block(1.0,.46,.67,x,h+.43,-1.8,M.cream,g,.035);for(let i=0;i<6;i++)block(.83,.025,.025,x,h+.26+i*.055,-1.449,M.iron,g);const fan=mesh(new T.TorusGeometry(.19,.015,6,24),M.iron,x,h+.67,-1.8,g);fan.rotation.x=Math.PI/2;}
  }
}
function wallSconce(parent,x,y,z,rot=0){
  const g=group(x,y,z,rot,parent);block(.12,.26,.04,0,0,0,M.iron,g,.018);rod([0,.05,.02],[0,.05,.22],.026,M.iron,g);mesh(new T.SphereGeometry(.09,16,12),M.lamp,0,.02,.23,g);block(.21,.05,.21,0,.15,.23,M.iron,g,.018);
}
export function buildNanshanShop(shop){
  const g=shop.root=group(shop.x,.36,shop.z,shop.rotation);g.userData.shopId=shop.id;
  const material=shop.id==='coffee'?M.brick:shop.id==='diner'?M.terra:shop.id==='bar'?M.tile:shop.id==='room'?M.blush:M.plaster;
  const points=shop.id==='mart'?[[-2.96,-2.96],[2.96,-2.96],[2.96,.9],[.9,2.96],[-2.96,2.96]]:[[-2.96,-2.96],[2.96,-2.96],[2.96,2.96],[-2.96,2.96]];
  // Keep the structural slab below the authored interior finish at y=.08.
  prism(points,.11,-.045,M.limestone,g);prism(points,.14,3.5,M.plaster,g);
  block(5.92,3.5,.17,0,1.77,-2.9,M.plaster,g);block(5.94,3.5,.07,0,1.77,-3.02,material,g);
  if(shop.id==='room'){
    // Real side-window openings: the ground-floor visitor sees the same glazing.
    for(const [y,h]of [[.5,1.0],[3.08,.89]]){block(.17,h,5.92,-2.9,y,0,M.plaster,g);block(.07,h,5.94,-3.02,y,0,material,g);}
    for(const [z,d]of [[-2.59,.74],[0,1.72],[2.59,.74]]){block(.17,1.64,d,-2.9,1.82,z,M.plaster,g);block(.07,1.64,d,-3.02,1.82,z,material,g);}
    for(const z of [-1.54,1.54]){
      const bay=group(-3.04,1.82,z,-Math.PI/2,g),glass=block(1.37,1.62,.014,0,0,0,M.glass,bay);glass.castShadow=false;
      for(const x of [-.7,.7])block(.11,1.79,.18,x,0,.04,M.walnut,bay);
      for(const y of [-.85,.85])block(1.51,.12,.21,0,y,.04,M.limestone,bay);
      block(.035,1.64,.06,0,0,.06,M.walnut,bay);block(1.4,.03,.06,0,.16,.06,M.walnut,bay);
    }
  }else{block(.17,3.5,5.92,-2.9,1.77,0,M.plaster,g);block(.07,3.5,5.94,-3.02,1.77,0,material,g);}
  if(shop.id==='mart'){
    groundGlass(g,-1.03,2.96,3.8,M.iron);groundGlass(g,2.96,-1.03,3.8,M.iron,Math.PI/2);door(shop,1.96,1.96,Math.PI/4,2.55);
    glazedUpperFloors(shop,points);
    const faces=[[1.96,1.96,Math.PI/4,2.92],[-1.04,2.98,0,3.96],[2.98,-1.04,Math.PI/2,3.96]];
    for(const [x,z,rot,w]of faces){
      const corner=rot===Math.PI/4,face=group(x,0,z,rot,g);block(w,corner?.68:.56,.15,0,corner?3.24:3.18,0,finish(P.white,.45,0,.13),face);block(w,.065,.17,0,2.9,0,finish(P.cyan,.4,0,.1),face);
      lettering(corner?'听雨便利店':'TINGYU / 24H',w*.89,corner?.52:.39,0,corner?3.25:3.2,.09,{parent:face,fg:P.blue});
      for(const y of [6.34,9.07]){block(w+.09,.14,.20,0,y,.01,finish(P.white,.6),face);block(w+.09,.025,.21,0,y-.06,.015,finish(P.cyan,.42,0,.12),face);}
    }
    const beacon=group(2.12,0,2.12,Math.PI/4,g);block(.87,1.23,.13,0,8.17,.22,finish(P.blue,.36,.2),beacon,.06);sign('24',.75,.72,0,8.33,.30,{parent:beacon,bg:P.blue,fg:P.white,fontScale:.8});lettering('HOURS',.65,.14,0,7.93,.31,{parent:beacon,fg:P.white});
  }else{
    block(.17,3.5,5.92,2.9,1.77,0,M.plaster,g);block(.07,3.5,5.94,3.02,1.77,0,material,g);
    const frame=shop.id==='diner'?M.bronze:M.walnut;groundGlass(g,-1.12,2.96,3.36,frame);door(shop,1.56,2.97);
    for(const x of [-2.8,.68,2.66])block(.3,3.49,.34,x,1.76,2.98,material,g);
    block(5.98,.62,.35,0,3.22,2.98,material,g);
    lettering(shop.name,4.73,.36,0,3.24,3.178,{parent:g,fg:shop.id==='coffee'||shop.id==='room'?P.ink:P.paper,serif:shop.id!=='diner'});
    lettering(shop.english,2.74,.13,-1.1,2.64,3.032,{parent:g,fg:shop.id==='bar'?P.paper:P.ink,weight:500});
    block(5.92,shop.height-3.63,5.92,0,(shop.height+3.63)/2,0,material,g);
    if(shop.id==='coffee'){
      for(const y of [3.57,6.95]){block(6.08,.12,6.08,0,y,0,M.limestone,g);block(6.17,.08,6.17,0,y+.1,0,M.limestone,g);}
      for(const x of [-1.84,0,1.84])upperWindow(g,x,5.16,2.987,1.04,2.13);
      block(2.37,.15,.72,0,4.01,3.25,M.limestone,g,.015);rail(g,0,4.07,3.58,2.27,0,.7);rail(g,-1.14,4.07,3.29,.6,Math.PI/2,.7);rail(g,1.14,4.07,3.29,.6,Math.PI/2,.7);flowerBox(g,0,4.08,3.44,1.65,82);
      for(const x of [-2.82,2.82])block(.22,3.35,.2,x,5.21,3.04,M.limestone,g);
    }else if(shop.id==='diner'){
      for(const y of [4.94,7.24])for(const x of [-1.43,1.43])upperWindow(g,x,y,3.007,2.16,1.64,{stone:false,blinds:true});
      for(const y of [3.64,6.12,8.45])block(6.05,.18,.22,0,y,3.04,finish('#ba654d',.8),g);
      for(const x of [-2.82,0,2.82])block(.16,4.86,.19,x,6.08,3.04,finish('#ba654d',.8),g);
      const awning=block(3.6,.065,.77,-1.04,2.7,3.4,finish('#dfc59b',.9),g);awning.rotation.x=.13;
      for(let i=0;i<6;i++){block(.54,.4,.024,-2.53+i*.59,2.47,3.76,finish('#e8d7b6',.98),g);}
      for(const x of [-2.62,.5]){cyl(.035,.26,x,2.7,3.5,M.iron,g);const lantern=mesh(new T.SphereGeometry(.17,24,16),finish('#d37b49',.62,0,.28),x,2.43,3.5,g);lantern.scale.y=1.28;}
    }else if(shop.id==='bar'){
      for(const x of [-1.44,1.44])upperWindow(g,x,5.33,3.005,2.28,2.77,{stone:false});
      for(const x of [-2.83,0,2.83])block(.12,3.65,.22,x,5.45,3.015,M.walnut,g);
      for(const y of [3.62,6.91])block(5.92,.12,.18,0,y,3.03,M.walnut,g);
      const awning=block(3.52,.06,.9,-1.1,2.86,3.41,finish('#715363',.96),g);awning.rotation.x=.16;block(3.5,.17,.03,-1.1,2.73,3.85,finish('#715363',.96),g);
      lettering('WINE · COCKTAILS · STORIES',2.9,.16,-1.1,2.735,3.88,{parent:g,fg:P.paper});
    }else{
      for(const x of [-1.9,0,1.9]){upperWindow(g,x,4.77,3.0,1.05,1.52);flowerBox(g,x,3.73,3.17,1.14,34+Math.round(x*8));}
      block(6.08,.13,6.09,0,6.2,0,M.limestone,g);
      sign('下一间，等你来',2.38,.48,-1.1,1.78,2.991,{parent:g,bg:P.paper,fg:P.ink});lettering('A LITTLE ROOM FOR BIG IDEAS',2.5,.18,-1.1,1.3,3.01,{parent:g,fg:P.ink});
    }
    for(const x of [-2.65,2.62])wallSconce(g,x,2.35,3.18);
  }
  // Architectural backs and end façades are modeled as carefully as the shopfront.
  for(const y of [4.9,7.3])if(y<shop.height-.55){
    for(const x of [-1.6,1.6])upperWindow(g,x,y,-3.025,1.2,1.45,{rot:Math.PI,stone:shop.id==='coffee'||shop.id==='room'});
    if(shop.id==='diner'||shop.id==='room')for(const z of [-1.6,1.6])upperWindow(g,3.06,y,z,1.2,1.45,{rot:Math.PI/2,stone:shop.id==='room'});
  }
  if(shop.id==='room')for(const z of [-1.54,1.54]){upperWindow(g,-3.01,4.79,z,1.12,1.46,{rot:-Math.PI/2});const box=group(-3.19,3.71,z,-Math.PI/2,g);flowerBox(box,0,0,0,1.1,75+Math.round(z*13));}
  for(const x of [-2.74,2.74]){const downpipe=cyl(.045,shop.height,x,shop.height/2,-3.14,M.iron,g);for(let i=0;i<Math.ceil(shop.height/1.5);i++)block(.14,.04,.16,x,.6+i*1.5,-3.10,M.iron,g);}
  block(5.93,.25,.13,0,.16,-3.055,M.limestone,g);block(.13,.25,5.93,-3.055,.16,0,M.limestone,g);
  if(shop.id!=='mart')roof(shop,material);else{
    prism(points,.18,shop.height,M.limestone,g);const skylight=block(2,.18,2,-.5,shop.height+.23,-.5,M.window,g);for(const a of [-1,0,1])block(.035,.2,2.05,-.5+a,shop.height+.26,-.5,M.iron,g);
  }
  const address=group(shop.id==='mart'?1.98:2.62,0,shop.id==='mart'?1.98:3.19,shop.id==='mart'?Math.PI/4:0,g);
  sign(`南山里 ${shop.number}`,shop.id==='mart'?.7:.4,.19,0,2.04,.018,{parent:address,bg:'#315749',fg:'#ece8d5',fontScale:.4});
  shop.marker=new T.Vector3(shop.id==='mart'?2:0,shop.height+(shop.roof==='gable'?1.6:.45),shop.id==='mart'?2:2.9).applyAxisAngle(new T.Vector3(0,1,0),shop.rotation).add(g.position);
}
