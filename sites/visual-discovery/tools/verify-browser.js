// Run through agent-browser eval --stdin on a dedicated ?qa=<unique-id> page.
(async () => {
  const results = [];
  const $ = s => document.querySelector(s);
  const assert = (ok, label, details = {}) => {if (!ok) throw new Error(label + ': ' + JSON.stringify(details));results.push({pass:true,label,...details});};
  const wait = async (fn, timeout = 15000) => {const start=performance.now();while(!fn()){if(performance.now()-start>timeout)throw new Error('Timed out waiting for state');await new Promise(r=>setTimeout(r,50));}};
  const settle = () => wait(() => ['yaw','pitch','zoom'].every(k=>Math.abs(__gallery.room.angle[k]-__gallery.room.desired[k])<.002));
  assert(Boolean(new URLSearchParams(location.search).get('qa')), 'Isolated QA save namespace');
  await wait(() => __gallery.ready);
  const viewportWidth = innerWidth;
  assert(document.documentElement.scrollWidth <= viewportWidth, 'No horizontal overflow');
  const notebook=$('.notebook-inner');
  assert(notebook.scrollHeight <= notebook.clientHeight + 1, 'Notebook controls remain inside panel');

  const sound=__gallery.sound;$('#soundBtn').click();assert(__gallery.sound!==sound,'Sound toggle');$('#soundBtn').click();
  $('#creditsBtn').click();assert($('#dialog').open && $$('.credits-list li').length===Object.keys(OBJ_META).length,'Museum credits');$('#dialogClose').click();
  function $$(s){return [...document.querySelectorAll(s)];}
  $('#zoomIn').click();assert(__gallery.room.desired.zoom>1,'Zoom-in button');
  $('#zoomOut').click();assert(Math.abs(__gallery.room.desired.zoom-1)<.001,'Zoom-out button');
  const canvas=$('#viewport canvas');
  canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,cancelable:true}));assert(__gallery.room.desired.zoom>1,'Wheel zoom');
  for(let i=0;i<30;i++)$('#zoomIn').click();assert(__gallery.room.desired.zoom===1.7,'Maximum zoom clamp');
  for(let i=0;i<30;i++)$('#zoomOut').click();assert(__gallery.room.desired.zoom===.78,'Minimum zoom clamp');
  $('#resetBtn').click();assert(__gallery.room.desired.zoom===1&&__gallery.room.desired.yaw===-.2,'Reset view');
  $('#frontBtn').click();assert(__gallery.room.desired.yaw===0&&__gallery.room.desired.pitch===0,'Frontal inspection');
  canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));assert(__gallery.room.desired.yaw<0,'Keyboard orbit');$('#resetBtn').click();

  for(const source of LEVELS) {
    $(`[data-room="${source.id}"]`).click();
    await wait(()=>__gallery.ready&&__gallery.level.id===source.id);await settle();
    assert(__gallery.room.pickables.length===SCENE3D_DATA[source.id].layers.length,'Room textures loaded',{room:source.id,count:__gallery.room.pickables.length});
    for(let turn=0;turn<source.sets.length;turn++) {
      const g=__gallery, level=g.level;
      if(source.id==='cabinet'&&turn===0){
        const target=$('.target:not(.found)');target.click();
        assert(target.dataset.key===$('.target.selected')?.dataset.key,'Clue selection');
        const before=g.state.hints;$('#hintBtn').click();
        assert(g.state.hints===before-1&&g.room.marker!==null,'Hint spends a charge and highlights an object');
        $('#hintBtn').click();$('#hintBtn').click();assert(g.state.hints===0&&$('#hintBtn').disabled,'Exhausted hints are disabled');
        $('#resetBtn').click();await settle();
      }
      let clicked=0;
      for(const [key,target] of Object.entries(level.targets)) {
        if(g.state.found.has(key))continue;
        const point=target.oids.map(oid=>({oid,point:g.room.findPoint(oid)})).find(p=>p.point);
        assert(Boolean(point),'Visible, alpha-tested target',{room:source.id,set:level.v,key});
        const before=g.state.found.size;
        g.room.pick(point.point.x,point.point.y);
        assert(g.state.found.size===before+1&&g.state.found.has(key),'Target click updates progress',{room:source.id,set:level.v,key});
        assert($('#artifactTitle').textContent===target.zh&&!$('#artifactCard').hidden,'Discovery card matches object',{key});
        $('#cardClose').click();clicked++;
      }
      await wait(()=>$('#dialog').open&&$('#replayBtn'));
      await wait(()=>$$('.collection-grid img').every(i=>i.complete&&i.naturalWidth>0));
      assert(g.state.complete&&g.state.found.size===Object.keys(level.targets).length,'Riddle completed',{room:source.id,set:level.v,clicked});
      assert($$('.collection-grid img').length===Object.keys(level.targets).length,'Completion collection images');
      const oldVersion=level.v;
      $('#replayBtn').click();
      await wait(()=>__gallery.ready&&!$('#dialog').open);await settle();
      assert(__gallery.level.v===(oldVersion+1)%source.sets.length&&__gallery.state.found.size===0&&__gallery.state.hints===3,'Replay rotates riddle and resets progress',{room:source.id});
    }
  }
  window.__qaResults = {passed:results.length,results};
  return {passed:results.length,completed:results.filter(r=>r.label==='Riddle completed')};
})()
