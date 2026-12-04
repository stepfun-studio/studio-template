const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({window:{}});
for (const name of ['scenes.js','riddles.js','scene3d-data.js']) {
  vm.runInContext(fs.readFileSync(path.join(root,'assets',name),'utf8'),context,{filename:name,timeout:10000});
}
const {SCENE_DATA:scenes,OBJ_META:meta,LEVELS:levels,SCENE3D_DATA:layers}=context.window;
const exists = relative => assert(fs.existsSync(path.join(root,relative)),`Missing resource: ${relative}`);
let tasks=0,sets=0;
const rooms=[];
for(const level of levels) {
  const scene=scenes[level.id], layered=layers[level.id];
  assert(scene && layered,`Missing scene ${level.id}`);
  exists(scene.image);
  assert.equal(scene.rle.filter((_,i)=>i%2===1).reduce((a,b)=>a+b,0),scene.maskW*scene.maskH);
  assert(layered.background.startsWith('data:image/webp;base64,'));
  for(const layer of layered.layers){
    exists(`tools/cut/${layer.oid}.png`);
    assert(meta[layer.oid],`Metadata missing: ${layer.oid}`);
    assert(layer.w>0&&layer.h>0);
    assert(layer.image.startsWith('data:image/webp;base64,'));
  }
  for(const set of level.sets) {
    sets++;
    for(const segment of set.lines.flat()) {
      const match=segment.match(/^\{(\w+)\}$/);
      if(match)assert(set.targets[match[1]],`Unknown clue ${match[1]}`);
    }
    for(const [key,target] of Object.entries(set.targets)) {
      tasks++;
      assert(target.oids.length>0,`Empty target ${key}`);
      for(const oid of target.oids){
        assert(scene.objects.some(o=>o.oid===oid),`Missing target ${level.id}/${key}/${oid}`);
        assert(layered.layers.some(o=>o.oid===oid),`Missing 3D layer ${oid}`);
        assert(meta[oid],`Missing metadata ${oid}`);
        exists(`tools/cut/${oid}.png`);
      }
    }
  }
  rooms.push({id:level.id,objects:scene.objects.length,layers:layered.layers.length,sets:level.sets.length});
}
for(const page of ['index.html','classic.html']) {
  const html=fs.readFileSync(path.join(root,page),'utf8');
  for(const match of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    const ref=match[1];
    if(!ref.startsWith('#')&&!/^(?:https?:|data:|mailto:)/.test(ref)&&!ref.includes('${'))exists(ref.split(/[?#]/)[0]);
  }
}
for(const required of ['tools/compose.py','tools/prepare_3d.py','tools/meta.json','tools/tapestry_122570.jpg','assets/room3d.js','assets/gallery.js','assets/gallery.css','package-lock.json','requirements.txt'])exists(required);
assert.equal(levels.length,4);assert.equal(sets,8);assert.equal(tasks,86);
console.log(JSON.stringify({status:'PASS',rooms,riddleSets:sets,targetTasks:tasks,metadata:Object.keys(meta).length},null,2));
