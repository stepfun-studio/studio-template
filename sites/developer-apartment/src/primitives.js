import * as T from 'three';

export const C = {
  paper: '#eeeae1', ink: '#28322e', stone: '#d8cbb3', trim: '#f1e5d0',
  slate: '#44545b', seam: '#738087', iron: '#303b39', brass: '#a48b57',
  wood: '#746044', ivory: '#fff6df', white: '#f4f1e8', red: '#914c48',
};
const materials = new Map();
export function material(color, options = {}) {
  const key = color + JSON.stringify(options);
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({color, roughness: .82, ...options}));
  return materials.get(key);
}
export function box(parent, x, y, z, w, h, d, color, options = {}) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), color?.isMaterial ? color : material(color, options));
  mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
export function cylinder(parent, x,y,z, r, h, color, segments = 20, top = r) {
  const mesh = new T.Mesh(new T.CylinderGeometry(top,r,h,segments), material(color));
  mesh.position.set(x,y,z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
export function sphere(parent,x,y,z,r,color,options={}) {
  const m = new T.Mesh(new T.SphereGeometry(r,16,12),material(color,options)); m.position.set(x,y,z);parent.add(m);return m;
}
export function line(parent, points, color, opacity=1) {
  const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
  const m=new T.Line(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));parent.add(m);return m;
}
export function rod(parent, a,b,r,color) {
  const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);
  const m=cylinder(parent,0,0,0,r,d.length(),color,8);m.position.copy(va.add(vb).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;
}
export function torus(parent,x,y,z,r,t,color,arc=Math.PI*2) {
  const m=new T.Mesh(new T.TorusGeometry(r,t,6,40,arc),material(color));m.position.set(x,y,z);parent.add(m);return m;
}
export function outline(mesh,color) {
  const edge=new T.LineSegments(new T.EdgesGeometry(mesh.geometry),new T.LineBasicMaterial({color}));mesh.add(edge);return mesh;
}
export function texture(draw,w=1024,h=512) {
  const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}
export function panel(parent,x,y,z,w,h,tex) {
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:true,depthWrite:true}));
  m.position.set(x,y,z);parent.add(m);return m;
}
export function text(parent,content,x,y,z,w,h,color=C.ink,bg=null,size=44) {
  return panel(parent,x,y,z,w,h,texture((c,W,H)=>{if(bg){c.fillStyle=bg;c.fillRect(0,0,W,H);}c.fillStyle=color;c.font=`500 ${size}px "PingFang SC", sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillText(content,W/2,H/2);},512,128));
}
