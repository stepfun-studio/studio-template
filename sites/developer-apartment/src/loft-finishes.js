import * as T from 'three';
import { atticTextures } from './textures.js';
import { box } from './primitives.js';

let cache;
export function loftFinishes(){
  if(cache)return cache;
  const tx=atticTextures();
  const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.78,userData:{noShadow:true,boxUV:true},...extra});
  cache={
    wallpaper:mat('#ffffff',{...tx.wallpaper,normalScale:new T.Vector2(.28,.28),emissive:'#ffffff',emissiveMap:tx.wallpaper.map,emissiveIntensity:.07}),
    ceiling:mat('#d8e8db',{roughness:.86,emissive:'#b6d2bf',emissiveIntensity:.13}),
    panel:mat('#8daf9f',{roughness:.5,emissive:'#8daf9f',emissiveIntensity:.08}),
    trim:mat('#e9eddf',{roughness:.48}),
    beam:mat('#b69973',{...tx.beam,normalScale:new T.Vector2(.25,.25),roughness:.63}),
  };
  for(const set of [tx.floor,tx.wallpaper,tx.beam])for(const t of Object.values(set))if(t?.isTexture)t.anisotropy=16;
  return cache;
}

export function wainscot(parent,width,height=.88){
  const M=loftFinishes(),g=new T.Group();parent.add(g);
  box(g,0,height/2,.017,width,height,.028,M.panel);
  for(const [y,h,d]of [[.045,.09,.045],[height-.035,.055,.052],[height+.014,.025,.071]])box(g,0,y,d/2,width,h,d,M.trim);
  const n=Math.max(1,Math.round(width/1.15)),bay=width/n;
  for(let i=0;i<=n;i++)box(g,-width/2+i*bay,height/2,.042,.035,height-.12,.025,M.trim);
  for(let i=0;i<n;i++)for(const yy of [.17,height-.16])box(g,-width/2+(i+.5)*bay,yy,.038,bay-.18,.018,.013,M.trim);
  return g;
}
