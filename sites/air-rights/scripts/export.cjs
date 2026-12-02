const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=__dirname,three=require(path.join(base,'../runtime/three.min.js'));
const output=path.join(base,'..');
const actor=vm.runInNewContext(fs.readFileSync(path.join(base,'goose.js'),'utf8')+';createPassageGoose')(three);
function exportModel(filename,root,pose){
 const doc={asset:{version:'2.0',generator:'Air Rights / mesh handoff'},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]},chunks=[],nodeMap=new Map(),materials=new Map(),meshes=new Map();
 let length=0;
 function accessor(raw,size,component,type,bounds=false){
  const bytes=Buffer.from(raw.buffer,raw.byteOffset,raw.byteLength),view=doc.bufferViews.length;
  doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.length});chunks.push(bytes);length+=bytes.length;const pad=(4-length%4)%4;chunks.push(Buffer.alloc(pad));length+=pad;
  const data={bufferView:view,componentType:component,count:raw.length/size,type};
  if(bounds){data.min=Array(size).fill(Infinity);data.max=Array(size).fill(-Infinity);for(let i=0;i<raw.length;i++){const k=i%size;data.min[k]=Math.min(data.min[k],raw[i]);data.max[k]=Math.max(data.max[k],raw[i]);}}
  return doc.accessors.push(data)-1;
 }
 function material(m){
  if(materials.has(m))return materials.get(m);
  const mat={name:m.name||m.color?.getHexString()||'surface',pbrMetallicRoughness:{baseColorFactor:[...(m.color?.toArray()||[1,1,1]),m.opacity??1],metallicFactor:m.metalness||0,roughnessFactor:m.roughness??1}};
  if(m.emissive)mat.emissiveFactor=m.emissive.toArray().map(v=>Math.min(1,v*(m.emissiveIntensity??1)));
  if(m.transparent&&m.opacity<1)mat.alphaMode='BLEND';if(m.side===three.DoubleSide)mat.doubleSided=true;
  const index=doc.materials.push(mat)-1;materials.set(m,index);return index;
 }
 function visit(o,isRoot){
  const n={name:o.name||o.type},ix=doc.nodes.push(n)-1;nodeMap.set(o,ix);
  if(!isRoot){n.translation=o.position.toArray();n.rotation=o.quaternion.toArray();}
  n.scale=o.scale.toArray();
  if(o.isMesh){
   const geo=o.geometry,mat=o.material,key=geo.uuid+mat.uuid;
   if(!meshes.has(key)){const p={attributes:{},material:material(mat)};
    for(const [name,tag] of [['position','POSITION'],['normal','NORMAL'],['color','COLOR_0']]){const attr=geo.attributes[name];if(attr)p.attributes[tag]=accessor(Float32Array.from(attr.array),attr.itemSize,5126,'VEC'+attr.itemSize,name==='position');}
    if(geo.index)p.indices=accessor(Uint32Array.from(geo.index.array),1,5125,'SCALAR');
    meshes.set(key,doc.meshes.push({primitives:[p]})-1);
   }n.mesh=meshes.get(key);
  }
  const children=o.children.filter(child=>child.visible&&(child.isGroup||(child.isMesh&&!Array.isArray(child.material)&&!child.material.isShaderMaterial&&child.material.opacity>.05))).map(child=>visit(child,false));if(children.length)n.children=children;return ix;
 }
 visit(root,true);
 if(pose){
  doc.animations=[];
  for(const [name,duration] of [['idle',3],['walk',.65],['bell',1.6]]){
   const samples=33,times=Array.from({length:samples},(_,k)=>k*duration/(samples-1)),input=accessor(Float32Array.from(times),1,5126,'SCALAR',true),samplers=[],channels=[];
   const joints=[...nodeMap.keys()].filter(n=>n.isGroup&&n!==root),frames=new Map(joints.map(n=>[n,{translation:[],rotation:[]}]));
   for(const t of times){pose(name,t,name==='walk'?t/duration*2*Math.PI/10:0);for(const n of joints){frames.get(n).translation.push(...n.position.toArray());frames.get(n).rotation.push(...n.quaternion.toArray());}}
   for(const [n,paths] of frames)for(const [track,values] of Object.entries(paths)){const size=track==='rotation'?4:3;if(values.every((v,i)=>Math.abs(v-values[i%size])<.00001))continue;
    const sampler=samplers.push({input,output:accessor(Float32Array.from(values),size,5126,'VEC'+size),interpolation:'LINEAR'})-1;channels.push({sampler,target:{node:nodeMap.get(n),path:track}});}
   doc.animations.push({name,samplers,channels});
  }
 }
 doc.buffers[0].byteLength=length;const json=Buffer.from(JSON.stringify(doc)),jlen=(json.length+3)&~3,header=Buffer.alloc(20),binary=Buffer.alloc(8);
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+jlen+length,8);header.writeUInt32LE(jlen,12);header.write('JSON',16);binary.writeUInt32LE(length);binary.write('BIN\0',4);
 fs.writeFileSync(path.join(output,filename+'.glb'),Buffer.concat([header,json,Buffer.alloc(jlen-json.length,32),binary,...chunks]));
}
exportModel('BarHeadedGoose',actor.root,actor.pose);
console.log('Exported BarHeadedGoose.glb');
