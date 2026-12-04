// Dimensioned joinery. Local +Z faces the room; the wall occupies -depth..0.
// Every casing, rebate, bead and sill derives from the same opening as the wall hole.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let palette;
function materials(){
  return palette??={
    paint:new T.MeshStandardMaterial({color:'#f0eee1',roughness:.43}),
    bead:new T.MeshStandardMaterial({color:'#dddcc9',roughness:.52}),
    seal:new T.MeshStandardMaterial({color:'#617b70',roughness:.88}),
    brass:new T.MeshStandardMaterial({color:'#a58a4d',metalness:.48,roughness:.3}),
    stone:new T.MeshStandardMaterial({color:'#e1decd',roughness:.62}),
    glass:new T.MeshPhysicalMaterial({color:'#c6e0df',transparent:true,opacity:.095,roughness:.09,metalness:.08,depthWrite:false,side:T.DoubleSide}),
  };
}
function mesh(g,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=!mat.transparent;m.receiveShadow=true;g.add(m);return m;}
function bx(g,x,y,z,w,h,d,m,r=.004){return mesh(g,new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/4,h/4,d/4)),m,x,y,z);}
function band(g,outer,inner,depth,z,m){const s=outer;s.holes.push(inner);const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:96});return mesh(g,geo,m,0,0,z);}
function arch(w,sill,spring,P=new T.Shape()){
  const r=w/2;P.moveTo(-r,sill);P.lineTo(r,sill);P.lineTo(r,spring);P.absarc(0,spring,r,0,Math.PI,false);P.lineTo(-r,sill);P.closePath();return P;
}
function circle(r,y,P=new T.Shape()){P.absarc(0,y,r,0,Math.PI*2,false);return P;}
function latch(g,x,y,z,m){
  bx(g,x,y,z,.035,.12,.014,m);
  const boss=mesh(g,new T.CylinderGeometry(.013,.013,.022,16),m,x,y,z+.018);boss.rotation.x=Math.PI/2;
  bx(g,x+.018,y+.015,z+.033,.065,.014,.018,m,.006);
  for(const yy of [-.041,.041]){const screw=mesh(g,new T.CylinderGeometry(.004,.004,.002,12),m,x,y+yy,z+.009);screw.rotation.x=Math.PI/2;}
}
function hinge(g,x,y,z,m){bx(g,x,y,z,.033,.105,.009,m);mesh(g,new T.CylinderGeometry(.009,.009,.085,12),m,x,y,z+.014);}
function group(parent,x,y,z,facing){const g=new T.Group();g.position.set(x,y,z);if(facing<0)g.rotation.y=Math.PI;g.userData.windowDetail=true;g.name='wall-mounted-window';parent.add(g);return g;}

export function addArchedWindow(parent,{x=0,z,w,sill,spring,depth=.16,facing=1,rectangular=false}){
  const g=group(parent,x,0,z,facing),M=materials(),door=sill<.12;
  const outline=(width,bottom,top,P=new T.Shape())=>rectangular?(P.moveTo(-width/2,bottom),P.lineTo(width/2,bottom),P.lineTo(width/2,top),P.lineTo(-width/2,top),P.closePath(),P):arch(width,bottom,top,P);
  // The deep lining bridges wall thickness instead of hanging in front of it.
  band(g,outline(w+.016,sill-.012,spring),outline(w-.12,sill+.045,spring,new T.Path()),depth+.012,-depth,M.bead);
  band(g,outline(w+.18,sill-.07,spring),outline(w-.018,sill-.002,spring,new T.Path()),.038,-.015,M.paint);
  band(g,outline(w-.10,sill+.05,spring),outline(w-.145,sill+.075,spring,new T.Path()),.028,-depth*.52,M.seal);
  band(g,outline(w-.14,sill+.075,spring),outline(w-.18,sill+.09,spring,new T.Path()),.025,-depth*.5+.016,M.paint);
  const glass=mesh(g,new T.ShapeGeometry(outline(w-.16,sill+.082,spring),96),M.glass,0,0,-depth*.55);
  glass.name='recessed-glazing';
  const zz=-depth*.46+.02,h=spring-sill-.12;
  bx(g,0,sill+.075+h/2,zz,.052,h,.062,M.paint);
  const rows=door?3:2;
  for(let k=1;k<=rows;k++)bx(g,0,sill+.075+h*k/(rows+1),zz,w-.15,.025,.033,M.paint);
  if(!rectangular){
    bx(g,0,spring,zz,w-.12,.065,.065,M.paint);
    for(const a of [Math.PI/4,Math.PI/2,3*Math.PI/4]){const L=w/2-.09,o=bx(g,Math.cos(a)*L/2,spring+Math.sin(a)*L/2,zz,L,.018,.027,M.paint,.003);o.rotation.z=a;}
  }
  latch(g,-.035,door?1.12:(sill+spring)/2,zz+.045,M.brass);
  for(const side of [-1,1])for(const y of [sill+.3,spring-.25])hinge(g,side*(w/2-.095),y,zz+.033,M.brass);
  // Interior stool overlaps the wall; an apron and brackets visibly support it.
  bx(g,0,sill-.025,.055,w+.27,.058,.34,M.stone,.007);
  if(!door){bx(g,0,sill-.095,.027,w+.13,.105,.053,M.paint);for(const s of [-1,1])bx(g,s*(w*.33),sill-.14,.08,.09,.19,.12,M.paint);}
  g.userData.dimensions={openingWidth:w,wallDepth:depth,frameWidth:.09,mullionWidth:.052,glassDepth:-depth*.55};
  return g;
}

export function addRoundWindow(parent,{x=0,y,z,r,depth=.16,facing=1}){
  const g=group(parent,x,y,z,facing),M=materials();g.name='oculus-window-assembly';
  band(g,circle(r+.025,0),circle(r-.065,0,new T.Path()),depth+.018,-depth,M.bead);
  band(g,circle(r+.14,0),circle(r-.015,0,new T.Path()),.044,-.018,M.paint);
  band(g,circle(r+.112,0),circle(r+.085,0,new T.Path()),.017,.027,M.bead);
  band(g,circle(r-.047,0),circle(r-.082,0,new T.Path()),.04,-depth*.6,M.seal);
  band(g,circle(r-.063,0),circle(r-.10,0,new T.Path()),.035,-depth*.52+.018,M.paint);
  mesh(g,new T.CircleGeometry(r-.085,128),M.glass,0,0,-depth*.56).name='oculus-glass';
  const rr=r-.092,zz=-depth*.42+.024;
  bx(g,0,0,zz,.042,2*rr,.05,M.paint);bx(g,0,0,zz,2*rr,.024,.037,M.paint);
  latch(g,-.027,-rr+.19,zz+.035,M.brass);
  for(const s of [-1,1])hinge(g,s*(rr-.012),0,zz+.022,M.brass);
  bx(g,0,-r-.087,.065,2*r+.18,.065,.37,M.stone,.01);
  bx(g,0,-r-.16,.036,2*r+.04,.105,.06,M.paint);
  for(const s of [-1,1])bx(g,s*r*.62,-r-.22,.09,.1,.19,.15,M.paint);
  g.userData.dimensions={openingDiameter:2*r,wallDepth:depth,frameWidth:.14,mullionWidth:.042,glassDepth:-depth*.56};
  return g;
}
