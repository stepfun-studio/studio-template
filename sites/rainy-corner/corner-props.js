import {T,box,cyl,ball,rod,mesh,group,mat,line} from './kit.js';
import {PALETTE as P} from './corner-data.js';
import {M,finish,block} from './nanshan-materials.js';

const leafShape=new T.Shape();leafShape.moveTo(0,0);leafShape.bezierCurveTo(.20,.12,.18,.44,0,.58);leafShape.bezierCurveTo(-.20,.39,-.14,.12,0,0);const leafGeometry=new T.ShapeGeometry(leafShape);
const bottleGeometry=new T.LatheGeometry([[.042,0],[.055,.02],[.055,.20],[.049,.235],[.026,.27],[.023,.33]].map(([x,y])=>new T.Vector2(x,y)),24);
const cupGeometry=new T.LatheGeometry([[.035,0],[.040,.008],[.048,.09],[.05,.10],[.043,.10],[.040,.02],[.032,.015]].map(([x,y])=>new T.Vector2(x,y)),28);

export function plant(parent,x,z,scale=1,y=0){
  const g=group(x,y,z,0,parent);g.scale.setScalar(scale);
  mesh(new T.CylinderGeometry(.27,.21,.40,32),finish('#c9b999',.8),0,.20,0,g);cyl(.25,.022,0,.41,0,M.soil,g);rod([0,.4,0],[.02,1.27,.03],.016,M.walnut,g);
  for(let i=0;i<12;i++){const a=i*2.4,y=.53+i*.057,r=.08+(i%3)*.043,x=Math.cos(a)*r,z=Math.sin(a)*r;rod([0,y-.07,0],[x,y,z],.007,M.walnut,g);const material=finish(i%2?P.leaf:P.leafLight,.48);material.side=T.DoubleSide;const leaf=mesh(leafGeometry,material,x,y,z,g);leaf.rotation.set(.25,a,-.75);leaf.scale.setScalar(.48+(i%3)*.12);}
  return g;
}
export function chair(parent,x,z,color=P.orange,rot=0){
  const g=group(x,0,z,rot,parent);block(.48,.055,.46,0,.49,0,finish(color,.67),g,.025);
  line([[-.21,.47,-.18],[-.23,.78,-.22],[-.15,.89,-.24],[.15,.89,-.24],[.23,.78,-.22],[.21,.47,-.18]],.021,M.walnut,g);
  for(const a of [-.115,0,.115])rod([a,.49,-.19],[a,.86,-.24],.009,M.walnut,g);
  for(const a of [-.17,.17])for(const b of [-.17,.17])rod([a,.46,b],[a*1.27,0,b*1.27],.019,M.iron,g);return g;
}
export function table(parent,x,z,color=P.paper,r=.5){
  const g=group(x,0,z,0,parent);mesh(new T.CylinderGeometry(r,r,.07,48),finish(color,.53),0,.765,0,g);const rim=mesh(new T.TorusGeometry(r-.013,.019,8,48),M.bronze,0,.78,0,g);rim.rotation.x=Math.PI/2;cyl(.035,.72,0,.37,0,M.iron,g);for(let i=0;i<4;i++){const a=i*Math.PI/2;rod([0,.12,0],[Math.cos(a)*.3,.035,Math.sin(a)*.3],.025,M.iron,g);}return g;
}
export function stool(parent,x,z,color=P.orange){
  const g=group(x,0,z,0,parent);mesh(new T.LatheGeometry([[0,.68],[.21,.68],[.245,.705],[.245,.75],[.215,.78],[0,.785]].map(([a,b])=>new T.Vector2(a,b)),32),finish(color,.8),0,0,0,g);cyl(.035,.65,0,.36,0,M.iron,g);cyl(.19,.04,0,.035,0,M.iron,g);
  const ring=mesh(new T.TorusGeometry(.16,.018,6,20),P.metal,0,.25,0,g);ring.rotation.x=Math.PI/2;return g;
}
export function cup(parent,x,y,z,color=P.paper){
  const body=mesh(cupGeometry,finish(color,.28),x,y,z,parent);const drink=mesh(new T.CircleGeometry(.041,28),finish('#624129',.48),x,y+.089,z,parent);drink.rotation.x=-Math.PI/2;mesh(new T.TorusGeometry(.027,.007,8,20),finish(color,.28),x+.047,y+.054,z,parent);return body;
}
export function bottle(parent,x,y,z,color=P.leaf){
  mesh(bottleGeometry,finish(color,.27,.15),x,y,z,parent);mesh(new T.CylinderGeometry(.025,.025,.018,20),M.bronze,x,y+.335,z,parent);mesh(new T.CylinderGeometry(.0558,.0558,.08,24,1,true),finish(P.paper,.9),x,y+.125,z,parent);
}
export function pendant(parent,x,z,color=P.orange,y=3.5){
  cyl(.013,.58,x,y-.29,z,P.metal,parent);mesh(new T.ConeGeometry(.32,.25,20,1,true),mat(color),x,y-.7,z,parent);cyl(.25,.025,x,y-.8,z,mat('#fff3c0',1.4),parent);
}
export function bench(parent,x,z,rot=0){
  const g=group(x,0,z,rot,parent);for(let i=0;i<4;i++)box(1.9,.09,.12,0,.47,(i-1.5)*.14,P.lightWood,g);
  for(let i=0;i<3;i++)box(1.9,.12,.07,0,.77+i*.15,-.26,P.lightWood,g);
  for(const a of [-.7,.7]){box(.075,.48,.5,a,.24,0,P.metal,g);box(.075,.68,.07,a,.66,-.26,P.metal,g);}return g;
}
export function bike(parent,x,z,color=P.cyan,rot=0){
  const g=group(x,0,z,rot,parent);for(const a of [-.53,.53]){const t=mesh(new T.TorusGeometry(.32,.032,6,24),P.metal,a,.36,0,g);for(let i=0;i<6;i++)rod([a,.36,0],[a+Math.sin(i*Math.PI/3)*.29,.36+Math.cos(i*Math.PI/3)*.29,0],.006,P.paper,g);}
  for(const [a,b]of [[[-.53,.36,0],[-.15,.87,0]],[[-.15,.87,0],[.1,.36,0]],[[.1,.36,0],[-.53,.36,0]],[[.1,.36,0],[.4,.85,0]],[[.4,.85,0],[-.15,.87,0]],[[.4,.85,0],[.53,.36,0]]])rod(a,b,.027,color,g);
  rod([-.15,.87,0],[-.17,1.04,0],.024,P.metal,g);box(.28,.055,.17,-.17,1.06,0,P.metal,g);rod([.4,.85,0],[.36,1.13,0],.023,P.metal,g);rod([.36,1.13,-.2],[.36,1.13,.2],.023,P.metal,g);return g;
}
