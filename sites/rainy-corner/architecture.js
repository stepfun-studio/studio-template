import {T,scene,box,mesh,mat,texture,group,signTextureSize} from './kit.js';
import {tr,onLocaleChange} from './corner-i18n.js';

// Modern retail palette. Approximate meter units; fictional architecture.
export const P={white:'#f2f5ed',inside:'#fff0d1',frame:'#427a94',dark:'#23455f',roof:'#4d91bc',roofSeam:'#76adc8',roofEdge:'#70a0b9',silver:'#c0dce3',blue:'#138dbc',cyan:'#45e0e8',pale:'#f0ffe9',ink:'#155375',road:'#304f6d',warm:'#ffe2a0',pink:'#e697aa',coral:'#e28b8c'};
export const SITE={left:-4.5,right:4.5,back:-4.1,front:2.2,cutX:2.5,cutZ:.2,roof:3.65};

export function sign(text,w,h,x,y,z,{bg=P.pale,fg=P.ink,rot=0,parent=scene,sub='',border=false,fontScale=.62}={}){
  const originalText=text,originalSub=sub;
  const [W,H]=signTextureSize(w,h);
  const draw=(c)=>{
    text=tr(originalText);sub=tr(originalSub);
    c.fillStyle=bg;c.fillRect(0,0,W,H);if(border){c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(15,15,W-30,H-30);}
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';const font='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    let size=H*(sub?.44:fontScale);c.font=`600 ${size}px ${font}`;if(c.measureText(text).width>W*.88)size*=W*.88/c.measureText(text).width;
    c.font=`600 ${size}px ${font}`;c.fillText(text,W/2,H*(sub?.4:.52));
    if(sub){c.font=`500 ${Math.min(H*.2,W/(sub.length+2))}px ${font}`;c.fillText(sub,W/2,H*.8);}
  };
  const tex=texture(draw,W,H);
  tex.name=`sign:${text}`;
  onLocaleChange(()=>{draw(tex.image.getContext('2d'));tex.name=`sign:${text}`;tex.needsUpdate=true;});
  const material=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});
  const o=mesh(new T.PlaneGeometry(w,h),material,x,y,z,parent);o.rotation.y=rot;o.castShadow=false;return o;
}

export function roundedShape(w,h,r){
  const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}

export function footprint(margin=0){
  const {left,right,back,front,cutX,cutZ}=SITE;
  const pts=[[left-margin,back-margin],[right+margin,back-margin],[right+margin,cutZ+margin*.4],[cutX+margin*.4,front+margin],[left-margin,front+margin]];
  const s=new T.Shape();pts.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s;
}

export function slab(shape,depth,y,material){
  const o=mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),material,0,y,0,scene,true);o.rotation.x=-Math.PI/2;return o;
}

export function architecture(){
  slab(footprint(.04),.15,.29,mat(P.inside,.14));
  box(9.12,3.08,.18,0,1.94,-4.1,P.white,scene,true);
  box(.18,3.08,6.3,-4.5,1.94,-.95,P.white,scene,true);
  slab(footprint(.27),.21,3.51,mat(P.dark));
  slab(footprint(.13),.07,3.75,mat(P.roof));
  // The full-height glass front turns into a diagonal entrance and glass side.
  const front=group(-1,0,2.24),corner=group(3.5,0,1.2,Math.PI/4),side=group(4.54,0,-1.96,Math.PI/2);
  const segments=[[front,7.04],[corner,2.85],[side,4.34]];
  for(const [g,w]of segments){
    box(w,.67,.25,0,3.15,0,mat(P.pale,.85),g,true);
    box(w+.02,.11,.29,0,3.49,.005,mat(P.cyan,.55),g);
    box(w+.02,.085,.27,0,2.81,.01,mat(P.blue,.2),g);
    for(const y of [.49,2.76])box(w,.07,.10,0,y,-.08,P.frame,g);
  }
  return {front,corner,side,segments};
}
