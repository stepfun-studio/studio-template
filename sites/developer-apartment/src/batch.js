import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 盒投影 UV：按每个三角面的法线主轴取平面坐标（单位：米）。
// 外立面石材、石板瓦等材质标记 userData.boxUV，贴图用 repeat 换算尺度，
// 所以同一块材质在所有构件上纹理密度一致、横缝连续。
const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
function boxUV(g) {
  const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let j = 0; j < 3; j++) {
      const v = [a, b, c][j];
      let u, w;
      if (ay >= ax && ay >= az) { u = v.x; w = v.z; }
      else if (ax >= az) { u = n.x > 0 ? -v.z : v.z; w = v.y; }
      else { u = n.z > 0 ? v.x : -v.x; w = v.y; }
      uv[(i + j) * 2] = u; uv[(i + j) * 2 + 1] = w;
    }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
}
// 合并前统一属性集合：position + normal + uv
function normalize(g, material) {
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (material.userData.boxUV) boxUV(g);
  else if (!g.getAttribute('uv')) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  g.morphAttributes = {};
  return g;
}

// The study is static geometry: merge by material without losing room identities.
export function batch(group) {
  group.updateWorldMatrix(true,true);
  // userData.noBatch：会动的物件（301 的家具、图层、原型稿）保留独立网格，挪到 group 直属下、保持世界姿态
  const keep=[];
  group.traverse(o=>{if(!o.userData.noBatch)return;for(let q=o.parent;q&&q!==group;q=q.parent)if(q.userData.noBatch)return;keep.push(o);});
  keep.forEach(o=>{group.attach(o);group.remove(o);});
  const inverse=group.matrixWorld.clone().invert(),meshes=new Map(),lines=new Map();
  group.traverse(o=>{
    if(!o.visible||(!o.isMesh&&!o.isLine))return;
    const matrix=new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld);
    if(o.isMesh&&!Array.isArray(o.material)) {
      const key=o.material.uuid;
      if(!meshes.has(key))meshes.set(key,{material:o.material,geometries:[]});
      const geometry=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      geometry.applyMatrix4(matrix);
      meshes.get(key).geometries.push(normalize(geometry,o.material));
    } else if(o.isLine) {
      const key=o.material.color.getHexString()+o.material.opacity;
      if(!lines.has(key))lines.set(key,{material:o.material,vertices:[]});
      const positions=o.geometry.getAttribute('position'),dest=lines.get(key).vertices;
      const push=i=>{const p=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(matrix);dest.push(p.x,p.y,p.z);};
      if(o.isLineSegments)for(let i=0;i<positions.count;i++)push(i);
      else for(let i=0;i<positions.count-1;i++){push(i);push(i+1);}
    }
  });
  group.clear();
  for(const {material,geometries} of meshes.values()) {
    const merged=mergeGeometries(geometries,false);
    if(!merged)throw new Error('Could not merge sketch geometry');
    const mesh=new T.Mesh(merged,material);mesh.castShadow=!material.transparent&&!material.userData.noShadow;mesh.receiveShadow=true;group.add(mesh);
    if(material.userData.depthMaterial)mesh.customDepthMaterial=material.userData.depthMaterial;   // 舞台裁切的阴影（stage.js）
    geometries.forEach(g=>g.dispose());
  }
  for(const {material,vertices} of lines.values()) {
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    group.add(new T.LineSegments(geo,material));
  }
  keep.forEach(o=>group.add(o));
}
