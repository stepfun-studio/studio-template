import * as T from 'three';
import { ROOM, H } from './layout.js';

// Raycaster does not honour Object3D.visible (nor hidden ancestors). Never hand it
// an entire room subtree: 801 contains invisible city/planet meshes at huge scales.
export function pickVisibleRoom(raycaster, rooms) {
  const hits=[];
  const drawn=m=>m?.visible&&(!m.transparent||m.opacity>.05);
  for(const [index,room]of rooms.entries()) {
    if(!room.visible)continue;
    room.updateWorldMatrix(true,true);
    const bounds=new T.Box3(new T.Vector3(ROOM.x0-.3,-.3,ROOM.z0-.3),new T.Vector3(ROOM.x1+.3,H+.3,ROOM.z1+.3)).applyMatrix4(room.matrixWorld);
    if(!raycaster.ray.intersectsBox(bounds))continue;
    const targets=[];
    const visit=o=>{
      if(!o.visible||o.userData.noPick)return;
      if(o.isMesh){const ms=Array.isArray(o.material)?o.material:[o.material];if(ms.some(drawn))targets.push(o);}
      for(const child of o.children)visit(child);
    };
    visit(room);
    const hit=raycaster.intersectObjects(targets,false).find(h=>bounds.containsPoint(h.point)&&drawn(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material));
    if(hit)hits.push({...hit,index});
  }
  hits.sort((a,b)=>a.distance-b.distance);return hits[0]?.index??-1;
}
