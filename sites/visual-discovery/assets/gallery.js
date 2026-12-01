(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const qa = new URLSearchParams(location.search).get('qa');
  const KEY = qa ? `wunderkammer.qa.${qa}` : 'wunderkammer.v1';
  const ROMAN = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'];
  const pad = n => String(n).padStart(2, '0');
  const fmt = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let saved = {};
  try { const data = JSON.parse(localStorage.getItem(KEY) || '{}'); if (data && typeof data === 'object' && !Array.isArray(data)) saved = data; } catch {}
  let sound = true;
  try { sound = localStorage.getItem('wunderkammer.sound') !== 'off'; } catch {}
  let room, level, state, selected = null, busy = true, generation = 0, completeTimer, toastTimer, discoveryTimer, audio;
  const finite = (value, fallback) => Number.isFinite(value) && value >= 0 ? value : fallback;

  function persist() {
    if (level && state && !state.complete) {
      saved[level.id] = { ...saved[level.id], v:level.v, found:[...state.found], hints:state.hints, misses:state.misses, t:state.time, oids:state.oids };
    }
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* Browsing still works when storage is unavailable. */ }
  }

  function renderRooms() {
    $('#roomList').innerHTML = LEVELS.map((item, index) => `<button class="room-button" data-room="${item.id}" aria-current="${level?.id === item.id}" aria-label="${item.name}，第${index + 1}间陈列室"><span class="roman">${ROMAN[index]}</span><img src="${SCENE_DATA[item.id].image}" alt=""><span class="room-name">${item.name}</span>${saved[item.id]?.done ? '<span class="completion-dot" aria-label="已通关"></span>' : ''}</button>`).join('');
    $('#roomList').querySelectorAll('button').forEach(button => button.addEventListener('click', () => openRoom(button.dataset.room)));
  }

  function renderRiddle() {
    $('#riddle').innerHTML = level.lines.map(line => `<p class="poem-line">${line.map(segment => {
      const match = segment.match(/^\{(\w+)\}$/);
      if (!match) return escape(segment);
      const key = match[1], found = state.found.has(key);
      return `<button class="target${found ? ' found' : ''}${selected === key ? ' selected' : ''}" data-key="${key}" aria-label="${escape(level.targets[key].text)}${found ? '，已找到，查看藏品' : '，选择线索'}" aria-pressed="${selected === key}">${escape(level.targets[key].text)}</button>`;
    }).join('')}</p>`).join('');
    $('#riddle').querySelectorAll('.target').forEach(button => button.addEventListener('click', () => {
      if (busy) return;
      const key = button.dataset.key;
      if (state.found.has(key)) { showCard(key); room.highlight(state.oids[key] || level.targets[key].oids[0]); return; }
      selected = selected === key ? null : key;
      renderRiddle();
      $('#clueHelp').textContent = selected ? `正在寻找：${level.targets[selected].text}` : '轻点谜底文字，选择想寻找的藏品';
    }));
  }

  function updateStats() {
    const total = Object.keys(level.targets).length;
    $('#found').textContent = pad(state.found.size);
    $('#total').textContent = pad(total);
    $('#hintLeft').textContent = state.hints;
    $('#timer').textContent = fmt(state.time);
    $('#progressFill').style.width = `${state.found.size / total * 100}%`;
    $('.progress-track').setAttribute('aria-valuemax', total);
    $('.progress-track').setAttribute('aria-valuenow', state.found.size);
    $('#hintBtn').disabled = busy || (!state.complete && state.hints <= 0);
    $('#hintBtn > span:first-of-type').textContent = state.complete ? '翻开下一首谜语' : state.hints <= 0 ? '本页线索已用完' : '给我一点线索';
    $('#hintLeft').hidden = Boolean(state.complete);
    $('#progressSeal').innerHTML = state.complete ? '寻宝<br>完成' : '寻<br>而得之';
  }

  async function openRoom(id) {
    const source = LEVELS.find(item => item.id === id);
    if (!source) return;
    persist();
    const token = ++generation;
    clearTimeout(completeTimer);
    $('#artifactCard').hidden = true;
    $('#dialog').close();
    selected = null;
    busy = true;
    const previous = saved[id] || {};
    const v = Math.floor(finite(previous.v, 0)) % source.sets.length;
    level = { ...source, ...source.sets[v], v };
    const found = Array.isArray(previous.found) ? previous.found.filter(k => level.targets[k]) : [];
    state = { found:new Set(found), hints:Math.min(3, finite(previous.hints, 3)), misses:finite(previous.misses, 0), time:finite(previous.t, 0), oids:{...previous.oids}, complete:false };
    const index = LEVELS.indexOf(source);
    $('#roomIndex').textContent = `ROOM ${pad(index + 1)}`;
    $('#roomTitle').innerHTML = `${escape(source.name)} <span>${escape(source.en)}</span>`;
    $('#objectCount').textContent = `${SCENE_DATA[id].objects.length} 件藏品`;
    $('#setNumber').textContent = `${pad(v + 1)} / ${pad(source.sets.length)}`;
    $('#clueHelp').textContent = '轻点谜底文字，选择想寻找的藏品';
    $('#loadState').hidden = false;
    $('#loadProgress').textContent = '整理藏品中…';
    $('#errorState').hidden = true;
    $('#frontBtn').setAttribute('aria-pressed', 'false');
    document.title = `${source.name} · 珍奇柜三维寻物记`;
    renderRooms();renderRiddle();updateStats();
    try {
      if (!room) room = new Cabinet3D($('#viewport'), {
        onPick:findArtifact,
        onProgress:(loaded,total) => { $('#loadProgress').textContent = `已布置 ${loaded} / ${total} 件藏品`; },
      });
      await room.setScene(id);
      if (token !== generation) return;
      $('#loadState').hidden = true;
      busy = false;
      updateStats();
      if (state.found.size === Object.keys(level.targets).length) complete();
    } catch (error) {
      if (token !== generation) return;
      $('#loadState').hidden = true;
      $('#errorState').hidden = false;
      $('#errorMessage').textContent = '三维画面加载失败。可以重新打开，或先进入经典平面版继续探索。';
      console.error('3D exhibit loading failed:', error);
    }
  }

  function findArtifact(oid, mesh) {
    if (busy || state.complete || $('#dialog').open) return;
    const key = Object.keys(level.targets).find(k => level.targets[k].oids.includes(oid));
    if (!key) {
      state.misses++;
      play('miss');
      toast(oid ? '这件藏品不在这首小诗里，再仔细读一读。' : '宝贝藏在柜子里，试着点一下它。');
      persist();return;
    }
    if (state.found.has(key)) { showCard(key); room.highlight(oid); return; }
    state.found.add(key);state.oids[key] = oid;
    if (selected === key) selected = null;
    room.highlight(oid);
    play('found');
    renderRiddle();updateStats();persist();
    $('#clueHelp').textContent = '发现了一件宝贝，继续读下一句吧。';
    $('#discoveryToast').textContent = `寻而得之 · ${level.targets[key].zh}`;
    $('#discoveryToast').classList.add('visible');
    clearTimeout(discoveryTimer);discoveryTimer = setTimeout(() => $('#discoveryToast').classList.remove('visible'), 2400);
    showCard(key);
    if (state.found.size === Object.keys(level.targets).length) {
      state.complete = true;
      const token = generation;
      completeTimer = setTimeout(() => { if (token === generation) complete(); }, 650);
    }
  }

  function showCard(key) {
    const item = level.targets[key], oid = state.oids[key] || item.oids[0], meta = OBJ_META[oid];
    $('#artifactTitle').textContent = item.zh;
    $('#artifactDate').textContent = `${meta.date} · ${meta.culture}`;
    $('#artifactNote').textContent = item.notes?.[oid] || item.note;
    $('#artifactImage').src = `tools/cut/${oid}.png`;
    $('#artifactImage').alt = item.zh;
    $('#artifactLink').href = meta.url;
    $('#artifactCard').hidden = false;
  }

  function hint() {
    if (busy) return;
    if (state.complete) { openRoom(level.id); return; }
    if (state.hints <= 0) return;
    const left = Object.keys(level.targets).filter(k => !state.found.has(k));
    if (!left.length) return;
    const key = selected && left.includes(selected) ? selected : left[Math.floor(Math.random() * left.length)];
    selected = key;
    state.hints--;persist();renderRiddle();updateStats();
    $('#artifactCard').hidden = true;
    room.reset();room.front(true);
    $('#frontBtn').setAttribute('aria-pressed', 'true');
    room.highlight(level.targets[key].oids[0], 4200);
    $('#clueHelp').textContent = `线索：${level.targets[key].text}`;
    toast(`「${level.targets[key].text}」就在金色光圈附近。`);
    play('hint');
  }

  function complete() {
    state.complete = true;
    $('#artifactCard').hidden = true;
    const stars = 1 + Number(state.hints >= 2) + Number(state.misses <= 8);
    const old = saved[level.id] || {};
    saved[level.id] = { done:true, stars:Math.max(stars, old.stars || 0), best:Math.min(state.time, old.best ?? Infinity), v:(level.v + 1) % level.sets.length };
    persist();renderRooms();updateStats();play('complete');
    const index = LEVELS.findIndex(l => l.id === level.id);
    const next = LEVELS[(index + 1) % LEVELS.length];
    const items = Object.entries(level.targets).map(([key, item]) => `<figure><img src="tools/cut/${state.oids[key] || item.oids[0]}.png" alt="${escape(item.zh)}"><figcaption>${escape(item.zh)}</figcaption></figure>`).join('');
    showDialog(`<p class="dialog-kicker">CURIOSITY, REWARDED.</p><h2>一柜珍奇，尽收眼底。</h2><p class="dialog-description">${escape(level.name)} · 第 ${level.v + 1} 首谜语<br>用时 ${fmt(state.time)} · 找到 ${state.found.size} 件 · 点错 ${state.misses} 次</p><div class="stars" aria-label="${stars}颗星">${[0,1,2].map(i => `<span class="${i < stars ? '' : 'off'}">✦</span>`).join('')}</div><div class="collection-grid">${items}</div><div class="dialog-actions"><button class="outline-button" id="replayBtn">换一首谜语</button><button class="gold-button" id="nextRoomBtn">前往${escape(next.name)} <svg><use href="#i-arrow"/></svg></button></div>`);
    $('#replayBtn').onclick = () => openRoom(level.id);
    $('#nextRoomBtn').onclick = () => openRoom(next.id);
  }

  function showDialog(html) {
    $('#dialogContent').innerHTML = html;
    if (!$('#dialog').open) $('#dialog').showModal();
    $('#dialog').scrollTop = 0;
  }

  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;$('#toast').hidden = false;
    toastTimer = setTimeout(() => $('#toast').hidden = true, 3000);
  }

  function play(kind) {
    if (!sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const notes = {found:[784,1175,1568],miss:[164],hint:[660,880],complete:[523,659,784,1046]}[kind];
      notes.forEach((freq,i) => {
        const oscillator = audio.createOscillator(), gain = audio.createGain();
        const start = audio.currentTime + i * .09, length = kind === 'miss' ? .15 : .65;
        oscillator.type = kind === 'miss' ? 'triangle' : 'sine';oscillator.frequency.value = freq;
        gain.gain.setValueAtTime(0, start);gain.gain.linearRampToValueAtTime(.07, start + .015);gain.gain.exponentialRampToValueAtTime(.0001, start + length);
        oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(start);oscillator.stop(start + length + .02);
        oscillator.onended = () => {oscillator.disconnect();gain.disconnect();};
      });
    } catch { /* Audio availability does not block gameplay. */ }
  }

  function updateSound() {
    $('#soundBtn').setAttribute('aria-pressed', sound);
    $('#soundBtn').setAttribute('aria-label', sound ? '关闭声音' : '开启声音');
    $('#soundBtn').title = sound ? '关闭声音' : '开启声音';
    $('#soundBtn use').setAttribute('href', sound ? '#i-sound' : '#i-mute');
  }

  $('#soundBtn').onclick = () => { sound = !sound;updateSound();try {localStorage.setItem('wunderkammer.sound', sound ? 'on' : 'off');} catch {} if (sound) play('hint'); };
  $('#hintBtn').onclick = hint;
  $('#cardClose').onclick = () => $('#artifactCard').hidden = true;
  $('#dialogClose').onclick = () => $('#dialog').close();
  $('#dialog').addEventListener('click', e => {if(e.target===$('#dialog')){const r=$('#dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#dialog').close();}});
  $('#zoomIn').onclick = () => room?.zoomBy(.12);
  $('#zoomOut').onclick = () => room?.zoomBy(-.12);
  $('#frontBtn').onclick = () => {const on=$('#frontBtn').getAttribute('aria-pressed')!=='true';room?.front(on);$('#frontBtn').setAttribute('aria-pressed',on);};
  $('#resetBtn').onclick = () => {room?.reset();$('#frontBtn').setAttribute('aria-pressed','false');};
  $('#retryBtn').onclick = () => location.reload();
  $('#creditsBtn').onclick = () => {
    showDialog(`<p class="dialog-kicker">THE COLLECTION ARCHIVE</p><h2>每件珍奇，都有来处。</h2><p class="dialog-description">藏品图像来自克利夫兰艺术博物馆开放获取项目（CC0）。<br>展柜为三维场景，藏品使用博物馆照片分层展示。</p><ul class="credits-list">${Object.values(OBJ_META).map(meta => `<li>${escape(meta.tomb || meta.title)} <a href="${escape(meta.url)}" target="_blank" rel="noopener">查看档案 ↗</a></li>`).join('')}</ul>`);
  };
  addEventListener('keydown', e => {
    if (e.key === 'Escape') $('#artifactCard').hidden = true;
    if ($('#dialog').open || busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'h') hint();
    if (e.key.toLowerCase() === 'm') {room.zoomBy(room.desired.zoom > 1.1 ? 1 - room.desired.zoom : .45);}
  });
  setInterval(() => {
    if (state && !busy && !state.complete && !document.hidden && !$('#dialog').open) {
      state.time++;$('#timer').textContent = fmt(state.time);
      if (state.time % 5 === 0) persist();
    }
  }, 1000);
  setInterval(() => {
    if (room) {
      $('#zoomValue').textContent = `${Math.round(room.desired.zoom * 100)}%`;
      $('#frontBtn').setAttribute('aria-pressed', Math.abs(room.desired.yaw) < .005 && Math.abs(room.desired.pitch) < .005);
      $('#zoomOut').disabled = room.desired.zoom <= .781;
      $('#zoomIn').disabled = room.desired.zoom >= 1.699;
    }
  }, 250);
  // Exposed read-only state makes manual and automated acceptance reproducible.
  window.__gallery = {get state(){return state;},get level(){return level;},get room(){return room;},get ready(){return !busy;},openRoom,hint,get sound(){return sound;}};
  addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {if(document.hidden)persist();});
  updateSound();
  const requested = new URLSearchParams(location.search).get('level');
  openRoom(LEVELS.some(l => l.id === requested) ? requested : LEVELS[0].id);
})();
