import {T,group,mesh,cyl,rod} from './kit.js';
import {M,finish,seeded,block} from './nanshan-materials.js';

// Five-lobed plane leaf: actual silhouette geometry, not green sphere canopies.
const leafShape=new T.Shape();
[[0,-.58],[-.13,-.24],[-.47,-.3],[-.32,-.04],[-.7,.13],[-.34,.23],[-.36,.56],[-.13,.35],[0,.85],[.16,.35],[.43,.57],[.35,.23],[.7,.13],[.33,-.04],[.47,-.3],[.13,-.24]].forEach(([x,y],i)=>i?leafShape.lineTo(x,y):leafShape.moveTo(x,y));leafShape.closePath();
const leafGeometry=new T.ShapeGeometry(leafShape);
const leafMaterial=new T.MeshStandardMaterial({color:'#a1b776',roughness:.92,side:T.DoubleSide,emissive:'#53602e',emissiveIntensity:.08});
const shrubShape=new T.Shape();shrubShape.moveTo(0,-.5);shrubShape.quadraticCurveTo(-.36,0,0,.6);shrubShape.quadraticCurveTo(.36,0,0,-.5);const shrubGeometry=new T.ShapeGeometry(shrubShape);

function taperedBranch(parent,a,b,r1,r2){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);
  const geo=new T.CylinderGeometry(r2,r1,delta.length(),10,1);const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i),uv.getY(i)*delta.length()/1.3);
  const o=mesh(geo,M.bark,...start.add(end).multiplyScalar(.5).toArray(),parent);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
}
function foliage(parent,clusters,count,random,scale=1,shrub=false){
  const leaves=new T.InstancedMesh(shrub?shrubGeometry:leafGeometry,leafMaterial,count),dummy=new T.Object3D(),color=new T.Color();
  const palette=['#678740','#84a04a','#a7b865','#52743e','#bec77c','#72984b'];
  for(let i=0;i<count;i++){
    const c=clusters[i%clusters.length],a=random()*Math.PI*2,u=random()*2-1,r=Math.cbrt(random()),rad=Math.sqrt(1-u*u);
    dummy.position.set(c[0]+Math.cos(a)*rad*r*c[3],c[1]+u*r*c[4],c[2]+Math.sin(a)*rad*r*c[3]);
    dummy.rotation.set(random()*Math.PI*2,random()*Math.PI*2,random()*Math.PI*2);dummy.scale.setScalar((.15+random()*.15)*scale);dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);leaves.setColorAt(i,color.set(palette[Math.floor(random()*palette.length)]));
  }
  leaves.castShadow=true;leaves.receiveShadow=true;leaves.userData.vegetation=true;parent.add(leaves);return leaves;
}
export function planeTree(parent,x,z,seed=1,scale=1){
  const random=seeded(seed),g=group(x,.36,z,0,parent);g.scale.setScalar(scale);
  const trunk=[[0,0,0],[.1,1.5,.04],[-.08,3.2,.1],[.2,4.75,.02]];
  for(let i=0;i<trunk.length-1;i++)taperedBranch(g,trunk[i],trunk[i+1],.21-i*.025,.195-i*.028);
  cyl(.222,1.08,0,.54,0,finish('#dedbc8',.95),g,.20);
  const clusters=[];
  for(let i=0;i<7;i++){
    const a=x< -9?Math.PI*.57+i*Math.PI*.86/6:i*2.399+random()*.25,reach=1.35+random()*.6;
    const mid=[Math.cos(a)*reach*.58,5.7+random()*.7,Math.sin(a)*reach*.58],tip=[Math.cos(a)*reach,6.8+random()*.9,Math.sin(a)*reach];
    taperedBranch(g,trunk[3],mid,.115,.073);taperedBranch(g,mid,tip,.073,.025);
    for(let j=0;j<3;j++){
      const aa=a+(j-1)*.68,b=[tip[0]+Math.cos(aa)*(.65+random()*.45),tip[1]+.35+random()*.65,tip[2]+Math.sin(aa)*(.65+random()*.45)];if(x< -9)b[0]=Math.min(b[0],-.9);
      taperedBranch(g,tip,b,.023,.006);clusters.push([b[0],b[1],b[2],.77+random()*.25,.55]);
    }
  }
  foliage(g,clusters,2000,random,.83);
  for(let i=0;i<7;i++){const a=i*Math.PI/3.5;taperedBranch(g,[Math.cos(a)*.08,.18,Math.sin(a)*.08],[Math.cos(a)*.48,.015,Math.sin(a)*.48],.075,.015);}
  return g;
}
export function shrub(parent,x,y,z,w=1,h=.5,seed=2){
  const g=group(x,y,z,0,parent),random=seeded(seed);
  for(let i=0;i<8;i++){const a=i*2.4;rod([0,0,0],[Math.cos(a)*w*.32,h*.8,Math.sin(a)*w*.32],.01,M.bark,g);}
  foliage(g,[[0,h*.6,0,w*.5,h*.5]],Math.round(w*h*210),random,.55,true);return g;
}
export function flowerBox(parent,x,y,z,w=1.4,seed=3){
  const g=group(x,y,z,0,parent);block(w,.25,.34,0,.12,0,M.iron,g,.025);block(w-.08,.025,.27,0,.26,0,M.soil,g);
  for(let i=0;i<Math.ceil(w/.35);i++)shrub(g,-w/2+.18+i*.35,.26,0,.45,.32,seed+i);
  const random=seeded(seed),petals=new T.InstancedMesh(new T.IcosahedronGeometry(.032,0),finish('#e6c8bc',.8),36),dummy=new T.Object3D();
  for(let i=0;i<36;i++){dummy.position.set((random()-.5)*(w-.1),.39+random()*.2,(random()-.5)*.35);dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix);}g.add(petals);return g;
}
export function fallenLeaves(parent,positions,count=170){
  const random=seeded(941),m=finish('#b79951',.95);m.side=T.DoubleSide;const leaves=new T.InstancedMesh(leafGeometry,m,count),d=new T.Object3D();
  for(let i=0;i<count;i++){const [x,z]=positions[i%positions.length],px=x+(random()-.5)*4.2,pz=z+(random()-.5)*3.6;d.position.set(px,px>10.3||pz>10.3?.159:.382,pz);d.rotation.set(-Math.PI/2,0,random()*Math.PI*2);d.scale.setScalar(.08+random()*.075);d.updateMatrix();leaves.setMatrixAt(i,d.matrix);}parent.add(leaves);
}
