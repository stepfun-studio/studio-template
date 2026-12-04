/* ARES INITIATIVE — runtime state, simulation, UI, input, and rendering. */
(() => {
  'use strict';

  const {
    W, H, CELL, COLS, ROWS, MAX_BUILDINGS,
    WORLD_W, WORLD_H, GRID_X, GRID_Y,
    STORAGE_KEY, LEVEL_THRESHOLDS, LEVEL_NAMES, LEVEL_DESCS,
    ENV_ORDER, ENVIRONMENTS, MIN_ZOOM, MAX_ZOOM, TIME_SCALES,
    MARS_FACTS, TYPES, TYPE_KEYS, BUILDING_INTROS, INITIAL_STATE
  } = window.ARES_CONFIG;

  const $ = id => document.getElementById(id);
  const canvas = $('mapCanvas');
  const ctx = canvas.getContext('2d');
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const fmt = n => Math.round(n).toLocaleString('zh-CN');
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const buildingPortrait = (type,color) => {
    const art={
      habitat:'<path d="M18 72a30 30 0 0 1 60 0Z" fill="currentColor" opacity=".22"/><path d="M18 72a30 30 0 0 1 60 0H18ZM40 72V56h16v16M30 48h6M60 48h6M48 30v8"/>',
      solar:'<circle cx="73" cy="22" r="7" fill="currentColor" opacity=".28"/><path d="m19 34 48-8 12 32-49 9-11-33Z" fill="currentColor" opacity=".20"/><path d="m19 34 48-8 12 32-49 9-11-33ZM35 31l9 31M51 28l9 31M25 45l47-8M29 56l47-8M42 67v10M34 78h16"/>',
      greenhouse:'<path d="M16 72a32 32 0 0 1 64 0H16Z" fill="currentColor" opacity=".20"/><path d="M16 72a32 32 0 0 1 64 0H16ZM48 72V38M48 54c-13 0-19-8-19-18 13 0 19 8 19 18ZM48 62c13 0 19-8 19-18-13 0-19 8-19 18Z"/>',
      water:'<path d="M48 14s26 30 26 46a26 26 0 0 1-52 0c0-16 26-46 26-46Z" fill="currentColor" opacity=".22"/><path d="M48 14s26 30 26 46a26 26 0 0 1-52 0c0-16 26-46 26-46ZM34 62c4 7 10 10 18 10"/>',
      lab:'<path d="M37 16h22M41 16v24L24 72a5 5 0 0 0 4 8h40a5 5 0 0 0 4-8L55 40V16" fill="currentColor" opacity=".18"/><path d="M37 16h22M41 16v24L24 72a5 5 0 0 0 4 8h40a5 5 0 0 0 4-8L55 40V16M32 58h32M38 68h20"/>',
      oxygen:'<rect x="20" y="26" width="22" height="50" rx="11" fill="currentColor" opacity=".18"/><rect x="54" y="26" width="22" height="50" rx="11" fill="currentColor" opacity=".18"/><path d="M20 38h22M54 38h22M31 26v-8h12v8M65 26v-8h12v8M42 51h12M42 63h12"/>',
      refinery:'<path d="M16 76V44l20 10V40l20 12V24h24v52H16Z" fill="currentColor" opacity=".20"/><path d="M16 76V44l20 10V40l20 12V24h24v52H16ZM24 64h8M40 64h8M56 64h8M72 64h4M76 24V12h8v12"/>',
      comms:'<path d="M30 74 48 34l18 40H30Z" fill="currentColor" opacity=".16"/><path d="M30 74 48 34l18 40H30ZM48 34l-8-12 24-10 8 12-24 10ZM62 12a20 20 0 0 1 14 18M66 6a28 28 0 0 1 20 24M38 74h20"/>',
      battery:'<rect x="14" y="28" width="64" height="40" rx="8" fill="currentColor" opacity=".18"/><path d="M14 38h64M78 42h8v12h-8M50 34 36 52h12l-2 12 14-20H48l2-10Z"/>',
      medical:'<path d="M20 76V32h56v44H20Z" fill="currentColor" opacity=".16"/><path d="M20 76V32h56v44H20ZM40 76V60h16v16M48 38v12M42 44h12M30 28h36"/>',
      lander:'<path d="m34 20 28 0 10 28-18 12H42L24 48l10-28Z" fill="currentColor" opacity=".20"/><path d="m34 20 28 0 10 28-18 12H42L24 48l10-28ZM42 60v16M54 60v16M28 78h40M48 20v28M32 42h32"/>',
      rover:'<path d="M20 50h56l-8-20H28l-8 20Z" fill="currentColor" opacity=".20"/><path d="M20 50h56l-8-20H28l-8 20ZM36 30V20h24v10M48 20V10M14 62h68"/><circle cx="30" cy="66" r="9"/><circle cx="66" cy="66" r="9"/>',
      hydro:'<path d="M18 28h60M18 48h60M18 68h60" stroke-width="6"/><path d="M28 28V16M48 28V12M68 28V18M28 48V36M48 48V32M68 48V38M28 68V56M48 68V52M68 68V58"/><path d="M22 20c6-8 12-8 18 0M42 16c6-8 12-8 18 0M62 22c6-8 12-8 18 0"/>',
      geothermal:'<path d="M34 76V24h28v52H34Z" fill="currentColor" opacity=".18"/><path d="M34 76V24h28v52H34ZM28 24h40M42 76V60h12v16M48 12v12M40 40c8-6 16 6 0 0s-8 12 0 6 16 6 0 0"/>',
      observatory:'<path d="M16 76h64M24 76a24 24 0 0 1 48 0" fill="currentColor" opacity=".18"/><path d="M16 76h64M24 76a24 24 0 0 1 48 0M48 52V34M36 76l12-22 12 22M52 34l18-14 8 8-18 14M66 16l6-6 10 10-6 6"/>'
    };
    return `<svg class="building-portrait-svg" viewBox="0 0 96 96" style="color:${color}" aria-hidden="true"><ellipse cx="48" cy="82" rx="34" ry="7" fill="currentColor" opacity=".10"/>${art[type]||art.habitat}</svg>`;
  };
  const clone = obj => JSON.parse(JSON.stringify(obj));

  /* ---------- State and persistence ---------- */
  function freshState(){
    return clone(INITIAL_STATE);
  }

  function loadState(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) return freshState();
      const data = JSON.parse(raw);
      if(!data || !Array.isArray(data.buildings)) return freshState();
      const base = freshState();
      const merged = {...base,...data};
      if(!ENVIRONMENTS[merged.environment]) merged.environment='clear';
      merged.envElapsed = Number.isFinite(merged.envElapsed) ? merged.envElapsed : 0;
      merged.unlocked = Array.isArray(merged.unlocked) ? merged.unlocked.filter(k=>TYPES[k]) : [];
      merged.timeScale = TIME_SCALES.includes(Number(merged.timeScale)) ? Number(merged.timeScale) : 1;
      merged.paused = !!merged.paused;
      merged.buildings = merged.buildings.filter(b => b && TYPES[b.type] && Number.isFinite(b.col) && Number.isFinite(b.row)).slice(0,MAX_BUILDINGS);
      merged.nextId = Math.max(1,...merged.buildings.map(b => Number(b.id)||0)) + 1;
      return merged;
    }catch(e){ return freshState(); }
  }

  let state = loadState();
  let undoStack = [];
  let selectedId = null;
  let tool = null;
  let showGrid = true;
  let cursorWorld = null;
  let pointerDown = null;
  let dragState = null;
  let panState = null;
  let lastWarning = '';
  let factIndex = 0, factTimer = 0;
  let onboardingDismissed = false;
  let cssW = 0, cssH = 0, dpr = 1;
  const view = {zoom:1,panX:0,panY:0,fit:1,ox:0,oy:0,scale:1};

  function save(){
    try{ localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }catch(e){}
  }

  function pushUndo(){
    undoStack.push(clone(state));
    if(undoStack.length > 30) undoStack.shift();
  }

  function setLog(text){
    state.lastEvent = text;
    $('logText').textContent = text;
  }

  function showToast(text,type='info'){
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const iconName=type==='fact'?'book':type==='error'||type==='warning'?'alert':'check';
    el.innerHTML = `${icon(iconName)}<span></span>`;
    el.querySelector('span').textContent = text;
    $('toastStack').appendChild(el);
    const life=type==='fact'?5200:3000;
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(),260); },life);
  }

  /* ---------- Simulation and progression ---------- */
  function getCounts(){
    const counts = Object.fromEntries(TYPE_KEYS.map(k=>[k,0]));
    state.buildings.forEach(b => { if(counts[b.type]!==undefined) counts[b.type]++; });
    return counts;
  }

  function techLevel(){ return 1 + Math.floor(state.research / 60); }

  function computeStats(){
    const c = getCounts();
    const tech = techLevel();
    const env = ENVIRONMENTS[state.environment] || ENVIRONMENTS.clear;
    const generation = c.solar * 42 * (1 + (tech-1)*0.025) * env.solar + c.geothermal*80;
    const lifeDraw = c.habitat*4 + c.greenhouse*10 + c.water*8 + c.oxygen*12 + c.medical*10 + c.hydro*20 + c.lander*24;
    const industrialDraw = c.lab*18 + c.refinery*16 + c.comms*6 + c.rover*12 + c.observatory*14;
    const demand = lifeDraw*env.lifeDraw + industrialDraw;
    const shortage = demand > generation + 0.01;
    const efficiency = shortage ? (state.battery > 0 ? 1 : clamp(generation/Math.max(1,demand),0,1)) : 1;
    const capacity = c.habitat * 8 + c.lander*4;
    const batteryCapacity = 1200 + c.battery*800;
    const waterRate = (c.water*40 - c.greenhouse*4 - c.hydro*8 - c.habitat*0.5 - state.population*0.8) * efficiency;
    const foodRate = (c.greenhouse*32 + c.hydro*75 - state.population*0.6) * efficiency;
    const oxygenRate = (c.oxygen*48 + c.habitat*6 - state.population*0.4) * efficiency;
    const researchRate = (c.lab*1.6 + c.comms*.4 + c.observatory*3.5) * efficiency;
    const creditRate = (state.population*1.8 + c.lab*.4 + c.habitat*.25 + c.refinery*22 + c.comms*12*env.comms + c.lander*45 + c.rover*30 + c.observatory*8) * efficiency;
    let activity = (shortage ? 70 : 100) - (state.water<40 ? 25 : 0) + c.medical*3;
    activity = state.population<=0 ? 0 : clamp(activity,15,100);
    return {counts:c,env,generation,demand,shortage,efficiency,capacity,batteryCapacity,waterRate,foodRate,oxygenRate,researchRate,creditRate,activity};
  }

  function isUnlocked(type){ return !TYPES[type]?.unlockBudget || state.unlocked.includes(type); }

  function checkUnlocks(announce=true){
    const newly=[];
    TYPE_KEYS.forEach(key=>{
      const t=TYPES[key];
      if(t.unlockBudget && !state.unlocked.includes(key) && state.credits>=t.unlockBudget){
        state.unlocked.push(key); newly.push(t.name);
      }
    });
    if(newly.length){
      setLog(`预算目标达成，永久解锁：${newly.join('、')}。`);
      if(announce) showToast(`新建筑解锁：${newly.join('、')}`,'info');
    }
    return newly;
  }

  function cycleFact(announce=false){
    factIndex=(factIndex+1)%MARS_FACTS.length;
    $('knowledgeText').textContent=MARS_FACTS[factIndex];
    if(announce) showToast(`火星知识：${MARS_FACTS[factIndex]}`,'fact');
  }

  function setTimeScale(scale){
    if(!TIME_SCALES.includes(scale)) return;
    state.timeScale=scale; state.paused=false;
    updateUI(); save();
    showToast(`模拟速度：${scale}×`,'info');
  }

  function togglePause(){
    state.paused=!state.paused;
    updateUI(); save();
    showToast(state.paused?'模拟已暂停':'模拟继续运行',state.paused?'warning':'info');
  }

  function updateTimeControls(){
    document.querySelectorAll('[data-speed]').forEach(btn=>btn.classList.toggle('active',!state.paused&&Number(btn.dataset.speed)===state.timeScale));
    $('pauseIconUse').setAttribute('href',state.paused?'#i-play':'#i-pause');
    $('pauseBtn').classList.toggle('active',state.paused);
    $('simState').textContent=state.paused?'PAUSED':'LIVE';
    $('simRate').textContent=`1 SEC = ${(0.0083*state.timeScale).toFixed(4)} SOL`;
  }

  function scoreColony(){
    const c = getCounts();
    return state.buildings.length + Math.floor(state.population/6) + Math.floor(state.research/80);
  }

  function recomputeLevel(announce=false){
    state.score = scoreColony();
    let next = 0;
    for(let i=0;i<LEVEL_THRESHOLDS.length;i++) if(state.score >= LEVEL_THRESHOLDS[i]) next = i;
    if(next > state.level){
      state.level = next;
      if(announce){
        setLog(`基地升级为「${LEVEL_NAMES[next]}」，城市生态系统扩展。`);
        showToast(`基地升级：${LEVEL_NAMES[next]}`,'info');
        $('levelUpName').textContent = LEVEL_NAMES[next];
        $('levelUpLabel').classList.add('show');
        $('levelFlash').classList.remove('play');
        void $('levelFlash').offsetWidth;
        $('levelFlash').classList.add('play');
        setTimeout(() => $('levelUpLabel').classList.remove('show'),2400);
      }
    }
  }

  function tick(){
    if(state.paused) return;
    const ts=state.timeScale;
    state.envElapsed = (state.envElapsed||0)+ts;
    const activeEnv = ENVIRONMENTS[state.environment] || ENVIRONMENTS.clear;
    if(state.envElapsed >= activeEnv.duration){
      const nextKey = ENV_ORDER[(ENV_ORDER.indexOf(state.environment)+1)%ENV_ORDER.length];
      state.environment = nextKey; state.envElapsed = 0;
      const nextEnv = ENVIRONMENTS[nextKey];
      setLog(`火星环境变化：${nextEnv.name}。${nextEnv.effect}。`);
      showToast(`环境变化：${nextEnv.name} · ${nextEnv.effect}`,'warning');
    }
    const s = computeStats();
    const dtSol = ts/120;
    state.minutes += 6*ts;
    while(state.minutes >= 1440){ state.minutes -= 1440; state.sol++; }

    state.battery = clamp(state.battery + (s.generation-s.demand)*dtSol,0,s.batteryCapacity);
    const liveEff = s.shortage ? (state.battery > 0 ? 1 : clamp(s.generation/Math.max(1,s.demand),0,1)) : 1;
    state.water = clamp(state.water + s.waterRate*dtSol,0,2400);
    state.food = clamp(state.food + s.foodRate*dtSol,0,2400);
    state.oxygen = clamp(state.oxygen + s.oxygenRate*dtSol,0,2400);
    state.research += s.researchRate*dtSol;
    state.credits = Math.max(0,state.credits + s.creditRate*dtSol);
    checkUnlocks(true);

    if(s.capacity > state.population && state.water > 20 && liveEff > .2){
      state.population = Math.min(s.capacity,state.population + s.capacity*1.2*dtSol*liveEff);
    }else if(state.water <= 0){
      state.population = Math.max(0,state.population - 0.03*ts);
    }

    if(state.water <= 0 || (s.shortage && state.battery <= 0)) state.health -= 0.06*ts;
    else state.health += (0.02 + s.counts.medical*0.02)*ts;
    state.health = clamp(state.health,0,100);

    recomputeLevel(true);
    updateUI();
    save();
  }

  function isNight(){
    const h = state.minutes/60;
    if(h >= 18 || h < 6) return 1;
    if(h >= 17) return (h-17);
    if(h < 7) return 1-(h-6);
    return 0;
  }

  function formatTime(){
    const m = Math.floor(state.minutes)%1440;
    return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
  }

  /* ---------- UI rendering ---------- */
  function updateHeader(s){
    $('baseName').textContent = state.baseName;
    $('solText').textContent = `SOL ${String(state.sol).padStart(3,'0')}`;
    $('timeText').textContent = `${formatTime()} LMST · ${isNight()>.45?'夜间':'日间'}`;
    const pill = $('statusPill');
    pill.classList.remove('warning','danger');
    if(state.paused){
      pill.classList.add('warning'); $('statusText').textContent = '时间暂停';
    }else if(state.health < 35){
      pill.classList.add('danger'); $('statusText').textContent = '基地危急';
    }else if(s.shortage){
      pill.classList.add('warning'); $('statusText').textContent = '能源警报';
    }else if(state.water < 40){
      pill.classList.add('warning'); $('statusText').textContent = '水源不足';
    }else if(state.buildings.length === 0){
      $('statusText').textContent = '基地待命';
    }else{
      $('statusText').textContent = '系统正常';
    }
    $('mapShell').classList.toggle('energy-alert',s.shortage);
    $('alertBanner').classList.toggle('show',s.shortage);
    if(s.shortage){
      $('alertBanner').querySelector('.alert-copy').textContent = state.battery > 0 ? '能源供需失衡 · 电池储备供电中' : '能源耗尽 · 设施输出严重下降';
      if(lastWarning !== 'energy'){ setLog('警告：能源需求超过发电量，请部署太阳能站。'); lastWarning='energy'; }
    }else if(lastWarning === 'energy'){ lastWarning=''; }
  }

  function rateText(v){
    if(Math.abs(v) < .05) return '±0.0/sol';
    return `${v>0?'+':''}${v.toFixed(1)}/sol`;
  }

  function getBudgetAdvice(s){
    let advice;
    if(s.counts.refinery===0 && s.counts.comms===0) advice='优先部署矿石精炼厂（+22 MC/sol）或通讯阵列（+12 MC/sol），让预算持续增长。';
    else if(s.shortage) advice='能源不足会压低所有生产与收入。先补太阳能站或储能站，稳住收支后再扩建经济设施。';
    else if(state.environment==='dust') advice='沙尘暴使光伏 -35%，但通讯合同 +25%。可依靠通讯阵列过渡，并用储能站平滑供电。';
    else if(state.environment==='cold') advice='极寒使生命维持耗能 +18%。医疗站与储能站能减少停产、人口流失和健康损失。';
    else if(state.environment==='clear') advice='晴朗时光伏 +10%，是扩建太阳能的好时机。本地精炼厂能提供稳定预算，通讯阵列可分散风险。';
    else advice='增加科研中心可提升科技与合同收入；保持人口活跃也能提高税收。';
    const next=TYPE_KEYS.map(k=>({key:k,t:TYPES[k]})).filter(x=>x.t.unlockBudget&&!state.unlocked.includes(x.key)).sort((a,b)=>a.t.unlockBudget-b.t.unlockBudget)[0];
    if(next) advice+=` 下一解锁：${next.t.name}（预算 ${fmt(next.t.unlockBudget)} MC）。`;
    return advice;
  }

  function updateEnvironmentUI(s){
    const env=s.env;
    $('environmentName').textContent=env.name;
    $('environmentCode').textContent=`${env.code} / ${Math.max(0,env.duration-(state.envElapsed||0))}s`;
    $('environmentEffect').textContent=env.effect;
    $('environmentCard').className=`environment-card ${state.environment}`;
    $('environmentCard').style.setProperty('--env-color',env.color);
    $('environmentTag').style.setProperty('--env-color',env.color);
    $('environmentIconUse').setAttribute('href',`#i-${env.icon}`);
    $('environmentCardIcon').setAttribute('href',`#i-${env.icon}`);
    $('environmentMapText').textContent=`${env.name} · ${env.effect.split(' · ')[0]}`;
    const advice=getBudgetAdvice(s);
    $('budgetTip').innerHTML=`<b>预算提示：</b>${advice}`;
    $('briefingBudgetAdvice').textContent=advice;
  }

  function updateResources(s){
    $('energyValue').textContent = s.generation.toFixed(0);
    $('energyDemandValue').textContent = s.demand.toFixed(0);
    $('energyProdValue').textContent = `${s.generation.toFixed(0)} kW`;
    $('batteryValue').textContent = `${state.battery.toFixed(0)} kWh`;
    $('energyBar').style.width = `${s.demand ? clamp(s.generation/s.demand*100,0,100) : (s.generation?100:0)}%`;
    $('energyBar').style.background = s.shortage ? 'var(--red)' : 'var(--orange)';
    $('energyState').textContent = s.shortage ? (state.battery>0?'电池供电':'输出受限') : (s.demand?'供需平衡':'待机');
    $('energyState').className = s.shortage ? 'negative' : (s.demand?'positive':'');
    $('energyCard').classList.toggle('warning',s.shortage);
    $('energyCard').classList.toggle('danger',s.shortage && state.battery<=0);

    $('waterValue').textContent = fmt(state.water);
    $('waterRate').textContent = rateText(s.waterRate);
    $('waterRate').className = s.waterRate < -.05 ? 'negative' : 'positive';
    $('foodValue').textContent = fmt(state.food);
    $('foodRate').textContent = rateText(s.foodRate);
    $('foodRate').className = s.foodRate < -.05 ? 'negative' : 'positive';
    $('oxygenValue').textContent = fmt(state.oxygen);
    $('oxygenRate').textContent = rateText(s.oxygenRate);
    $('oxygenRate').className = s.oxygenRate < -.05 ? 'negative' : 'positive';
    $('oxygenCard').classList.toggle('warning',state.oxygen<80);
    $('populationValue').textContent = state.population.toFixed(state.population>0 && state.population<10?1:0);
    $('capacityValue').textContent = s.capacity;
    $('populationState').textContent = s.capacity ? (state.population>=s.capacity-.1?'已满员':`活跃 ${s.activity.toFixed(0)}%`) : '无人居住';
    $('populationBar').style.width = `${s.activity}%`;
    $('populationBar').style.background = s.activity<45?'var(--red)':s.activity<70?'var(--orange)':'var(--green)';
    $('crewReadout').textContent = `CREW ${String(Math.min(12,Math.ceil(state.population))).padStart(2,'0')} · ACTIVITY ${s.activity.toFixed(0)}%`;
    updateEnvironmentUI(s);
    $('healthValue').textContent = state.health.toFixed(0);
    $('healthBar').style.width = `${state.health}%`;
    $('healthBar').style.background = state.health<35?'var(--red)':state.health<65?'var(--orange)':'var(--green)';
    $('healthCard').classList.toggle('danger',state.health<35);
    $('healthCard').classList.toggle('warning',state.health>=35 && state.health<65);
    $('waterCard').classList.toggle('warning',state.water<80);
    $('foodCard').classList.toggle('warning',state.food<80);
    $('techValue').textContent = techLevel();
    $('researchValue').textContent = `${Math.floor(state.research%60)} / 60`;
    $('creditsValue').textContent = fmt(state.credits);
    $('creditsValue2').textContent = fmt(state.credits);
    $('creditsRate').textContent = rateText(s.creditRate);
    $('budgetRate').textContent = `${s.creditRate>=0?'+':''}${s.creditRate.toFixed(1)} MC / SOL`;
    $('hudEnergy').textContent = s.generation.toFixed(0);
    $('hudDemand').textContent = s.demand.toFixed(0);
    $('hudWater').textContent = fmt(state.water);
    $('hudPopulation').textContent = state.population.toFixed(state.population>0 && state.population<10?1:0);
    $('hudCapacity').textContent = s.capacity;
  }

  function updateProgress(){
    $('levelNumber').textContent = String(state.level).padStart(2,'0');
    $('levelName').textContent = LEVEL_NAMES[state.level];
    $('levelDesc').textContent = LEVEL_DESCS[state.level];
    const current = LEVEL_THRESHOLDS[state.level];
    const next = state.level < 4 ? LEVEL_THRESHOLDS[state.level+1] : 18;
    const pct = state.level >= 4 ? 100 : clamp((state.score-current)/(next-current)*100,0,100);
    $('levelRing').style.setProperty('--progress',`${pct*3.6}deg`);
    $('progressText').textContent = `${state.score} / 18`;
    $('progressFill').style.width = `${clamp(state.score/18*100,0,100)}%`;
    document.querySelectorAll('.milestone').forEach((el,i) => el.classList.toggle('active',state.score>=LEVEL_THRESHOLDS[i]));
  }

  function updateBuildCards(){
    document.querySelectorAll('.build-card').forEach(card => {
      const type = card.dataset.type, t=TYPES[type], unlocked=isUnlocked(type);
      card.classList.toggle('active',tool===type);
      card.classList.toggle('locked',!unlocked);
      card.classList.toggle('unaffordable',unlocked&&state.credits<t.cost);
      card.setAttribute('aria-pressed',tool===type?'true':'false');
      card.setAttribute('aria-disabled',unlocked?'false':'true');
      card.title=unlocked?`${t.name}：${t.desc}`:`${t.name}：预算达到 ${fmt(t.unlockBudget)} MC 后永久解锁`;
      const cost=card.querySelector('.build-cost');
      cost.innerHTML=unlocked?`${t.cost}<small>MC</small>`:`锁定<small>${fmt(t.unlockBudget)} MC</small>`;
    });
    $('buildingCount').textContent = `${String(state.buildings.length).padStart(2,'0')} / ${MAX_BUILDINGS}`;
  }

  function selectedBuilding(){ return state.buildings.find(b => b.id===selectedId) || null; }

  function renderInspector(){
    const b = selectedBuilding();
    const card = $('inspectCard');
    card.hidden = !b;
    if(!b){
      card.innerHTML = `<div class="inspect-head"><span>设施检查器</span>${icon('target')}</div><div class="inspect-empty">${icon('target')}<p>未选择设施<br>点击地图中的建筑查看详细状态</p></div>`;
      return;
    }
    const t = TYPES[b.type];
    const s = computeStats();
    const offline = s.shortage && state.battery<=0 && t.draw>0;
    card.innerHTML = `
      <div class="inspect-head"><span>建筑档案</span><button class="icon-btn" style="width:22px;height:22px;border:0;background:none" data-action="deselect" title="取消选择">${icon('close')}</button></div>
      <div class="inspect-body">
        <div class="inspect-title">
          <span class="building-portrait" style="--building-color:${t.color}">${buildingPortrait(b.type,t.color)}</span>
          <div class="inspect-name"><h3>${t.name}</h3><span class="id">ARS-${String(b.id).padStart(3,'0')} · ${String(b.col+1).padStart(2,'0')}:${String(b.row+1).padStart(2,'0')}</span><span class="online-badge ${offline?'offline':''}">${offline?'离线':'在线'}</span></div>
        </div>
        <div class="inspect-intro"><span>建筑介绍</span><p>${BUILDING_INTROS[b.type]||t.desc}</p></div>
        <div class="inspect-stats">${t.stats.map(([k,v])=>`<div class="inspect-stat">${k}<b>${v}</b></div>`).join('')}</div>
        <div class="inspect-actions">
          <button class="action-btn ${tool==='move'?'active':''}" data-action="move">${icon('move')}移动</button>
          <button class="action-btn" data-action="rotate">${icon('rotate')}旋转</button>
          <button class="action-btn danger" data-action="demolish">${icon('trash')}拆除</button>
        </div>
      </div>`;
  }

  function updateUI(){
    const s = computeStats();
    updateHeader(s);
    updateResources(s);
    updateTimeControls();
    updateProgress();
    updateBuildCards();
    renderInspector();
    $('undoBtn').disabled = undoStack.length===0;
    $('logText').textContent = state.lastEvent;
    updateOnboarding();
    const hint = $('placementHint');
    hint.classList.toggle('show',!!tool);
    if(tool && TYPES[tool]) $('placementHintText').textContent = `点击地图部署${TYPES[tool].name} · ${TYPES[tool].cost} MC`;
    else if(tool==='move') $('placementHintText').textContent = '点击目标网格移动设施 · Esc 取消';
    canvas.classList.toggle('placing',!!tool && TYPES[tool]);
    canvas.classList.toggle('moving',tool==='move');
  }

  function updateOnboarding(){
    const el=$('onboarding');
    el.hidden=onboardingDismissed;
    document.querySelectorAll('.build-card').forEach(card=>card.classList.remove('coach-target'));
    if(onboardingDismissed) return;
    const c=getCounts();
    let step='',title='',text='',action='',target=null,mode='select';
    if(c.solar===0){
      step='第 1 / 3 步'; target='solar';
      if(tool==='solar'){ title='点击地图放置太阳能站'; text='地图上已经显示放置预览。选一个空格点击即可。'; action='取消选择'; mode='cancel'; }
      else{ title='先建造一座太阳能站'; text='点击左侧发光的太阳能站，再点击地图上的空格放置。'; action='选择太阳能站'; }
    }else if(c.habitat===0){
      step='第 2 / 3 步'; target='habitat';
      if(tool==='habitat'){ title='点击地图放置居住舱'; text='居住舱会提供人口容量，并逐步带来税收。'; action='取消选择'; mode='cancel'; }
      else{ title='再建造一座居住舱'; text='有电之后，让第一批殖民者住下来。'; action='选择居住舱'; }
    }else if(c.water===0){
      step='第 3 / 3 步'; target='water';
      if(tool==='water'){ title='点击地图放置水循环站'; text='水是这座轻量基地唯一需要持续关注的生存资源。'; action='取消选择'; mode='cancel'; }
      else{ title='最后补上一座水循环站'; text='稳定供水后，基地就可以按你的节奏自由扩建。'; action='选择水循环站'; }
    }else{
      step='准备完成'; title='基地已启动'; text='能源、水和居住舱已经就位。现在只按兴趣扩建，不必追赶所有指标。'; action='开始自由建设'; mode='dismiss';
    }
    $('onboardingStep').textContent=step;
    $('onboardingTitle').textContent=title;
    $('onboardingText').textContent=text;
    $('onboardingAction').textContent=action;
    $('onboardingAction').dataset.mode=mode;
    $('onboardingAction').dataset.type=target||'';
    if(target) document.querySelector(`.build-card[data-type="${target}"]`)?.classList.add('coach-target');
  }

  function buildToolbar(){
    $('buildList').innerHTML = TYPE_KEYS.map((key,i) => {
      const t = TYPES[key];
      return `<button class="build-card" data-type="${key}" style="--building-color:${t.color}" aria-pressed="false" title="${t.name}：${t.desc}">
        <span class="build-icon">${icon(t.icon)}</span>
        <span class="build-copy"><span class="build-name">${t.name}</span><span class="build-en">${t.en}</span></span>
        <span class="build-cost">${t.cost}<small>MC</small></span><span class="key-hint">${i<10?(i<9?i+1:0):''}</span>
      </button>`;
    }).join('');
    $('milestones').innerHTML = LEVEL_NAMES.map((name,i)=>`<span class="milestone ${i===0?'active':''}">${name}</span>`).join('');
    $('buildList').addEventListener('click',e => {
      const card = e.target.closest('.build-card');
      if(card) selectTool(card.dataset.type);
    });
  }

  function selectTool(type){
    if(!TYPES[type]) return;
    if(!isUnlocked(type)){ showToast(`预算达到 ${fmt(TYPES[type].unlockBudget)} MC 后解锁${TYPES[type].name}`,'warning'); return; }
    if(state.buildings.length>=MAX_BUILDINGS){ showToast(`已达到 ${MAX_BUILDINGS} 座建筑上限`,'warning'); return; }
    tool = tool===type ? null : type;
    selectedId = null;
    updateUI();
    if(tool) setLog(`已选择${TYPES[type].name}，等待部署坐标。`);
  }

  function cancelTool(){
    tool = null;
    dragState = null;
    panState = null;
    updateUI();
  }

  function cellFromWorld(p){
    return {col:Math.floor((p.x-GRID_X)/CELL),row:Math.floor((p.y-GRID_Y)/CELL)};
  }

  function canPlace(col,row,ignoreId=null){
    if(col<0 || row<0 || col>=COLS || row>=ROWS) return {ok:false,reason:'超出可建造区域'};
    if(state.buildings.length>=MAX_BUILDINGS && ignoreId===null) return {ok:false,reason:'已达到建筑数量上限'};
    if(state.buildings.some(b => b.col===col && b.row===row && b.id!==ignoreId)) return {ok:false,reason:'该网格已被占用'};
    return {ok:true};
  }

  function placeBuilding(type,col,row){
    const t = TYPES[type];
    if(!t || !isUnlocked(type)){ showToast('该设施尚未解锁','warning'); return false; }
    const check = canPlace(col,row);
    if(!check.ok){ showToast(check.reason,'warning'); return false; }
    if(state.credits < t.cost){ showToast('预算不足，无法部署该设施','error'); return false; }
    pushUndo();
    const b = {id:state.nextId++,type,col,row,rotation:0};
    state.buildings.push(b);
    state.credits -= t.cost;
    selectedId = b.id;
    setLog(`${t.name} ARS-${String(b.id).padStart(3,'0')} 已部署。`);
    showToast(`${t.name}部署完成`,'info');
    recomputeLevel(true);
    updateUI(); save();
    return true;
  }

  function moveBuilding(id,col,row){
    const b = state.buildings.find(x=>x.id===id);
    if(!b) return;
    if(b.col===col && b.row===row){ tool=null; updateUI(); return; }
    const check = canPlace(col,row,id);
    if(!check.ok){ showToast(check.reason,'warning'); return; }
    pushUndo();
    b.col=col; b.row=row;
    tool=null;
    setLog(`${TYPES[b.type].name}已移动至 ${col+1}:${row+1}。`);
    showToast('设施移动完成','info');
    recomputeLevel(true); updateUI(); save();
  }

  function rotateSelected(){
    const b = selectedBuilding();
    if(!b) return;
    pushUndo();
    b.rotation = (b.rotation+90)%360;
    setLog(`${TYPES[b.type].name}已旋转至 ${b.rotation}°。`);
    showToast('设施已旋转 90°','info');
    updateUI(); save();
  }

  function demolishSelected(){
    const b = selectedBuilding();
    if(!b) return;
    pushUndo();
    const refund = Math.floor(TYPES[b.type].cost*.5);
    state.buildings = state.buildings.filter(x=>x.id!==b.id);
    state.credits += refund;
    selectedId = null; tool = null;
    setLog(`${TYPES[b.type].name}已拆除，回收 ${refund} MC。`);
    showToast(`设施已拆除 · 返还 ${refund} MC`,'warning');
    checkUnlocks(true); recomputeLevel(false); updateUI(); save();
  }

  function undo(){
    if(!undoStack.length) return;
    state = undoStack.pop();
    selectedId = null; tool = null; lastWarning='';
    setLog('已撤销最近一次工程操作。');
    showToast('已撤销最近一次操作','info');
    checkUnlocks(true); recomputeLevel(false); updateUI(); save();
  }

  function resetColony(){
    pushUndo();
    state = freshState();
    selectedId=null; tool=null; lastWarning='';
    view.zoom=1; view.panX=0; view.panY=0;
    resizeCanvas();
    setLog('殖民地已重置，等待新的部署指令。');
    showToast('基地已重置 · 可撤销','warning');
    updateUI(); save();
  }

  /* ---------- Canvas terrain ---------- */
  function seeded(seed){
    let s = seed >>> 0;
    return () => { s = (s*1664525 + 1013904223) >>> 0; return s/4294967296; };
  }

  function roundRect(c,x,y,w,h,r){
    r = Math.min(r,w/2,h/2);
    c.beginPath();
    c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r);
    c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
  }

  function makeTerrain(){
    const c = document.createElement('canvas'); c.width=WORLD_W; c.height=WORLD_H;
    const g = c.getContext('2d');
    const rnd = seeded(240519);
    const base = g.createLinearGradient(0,0,WORLD_W,WORLD_H);
    base.addColorStop(0,'#5a352e'); base.addColorStop(.45,'#452a29'); base.addColorStop(1,'#2b2024');
    g.fillStyle=base; g.fillRect(0,0,WORLD_W,WORLD_H);

    for(let i=0;i<28;i++){
      const x=rnd()*WORLD_W,y=rnd()*WORLD_H,r=60+rnd()*220;
      const grad=g.createRadialGradient(x,y,0,x,y,r);
      const light=i%3===0;
      grad.addColorStop(0,light?'rgba(210,122,83,.10)':'rgba(20,14,18,.18)');
      grad.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=grad; g.fillRect(x-r,y-r,r*2,r*2);
    }

    // Ancient flood channels and contour marks.
    g.save();
    for(let k=0;k<15;k++){
      g.beginPath();
      const y0=30+k*57;
      for(let x=-20;x<=WORLD_W+20;x+=12){
        const y=y0+Math.sin(x*.008+k*.8)*17+Math.sin(x*.021+k)*6;
        if(x===-20) g.moveTo(x,y); else g.lineTo(x,y);
      }
      g.strokeStyle=`rgba(245,190,155,${.018+(k%4)*.006})`;
      g.lineWidth=1; g.stroke();
    }
    g.restore();

    // Craters.
    const craters=[{x:260,y:250,r:54},{x:1240,y:210,r:37},{x:1180,y:930,r:67},{x:330,y:920,r:31},{x:756,y:180,r:24},{x:1430,y:570,r:44}];
    craters.forEach(({x,y,r})=>{
      g.save(); g.translate(x,y); g.scale(1,.72);
      const shadow=g.createRadialGradient(-r*.18,-r*.15,r*.1,0,0,r*1.25);
      shadow.addColorStop(0,'rgba(25,17,20,.42)'); shadow.addColorStop(.62,'rgba(39,24,26,.34)'); shadow.addColorStop(.82,'rgba(197,113,79,.18)'); shadow.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=shadow; g.beginPath(); g.arc(0,0,r*1.25,0,Math.PI*2); g.fill();
      g.strokeStyle='rgba(245,183,145,.14)'; g.lineWidth=2; g.beginPath(); g.arc(0,0,r*.83,Math.PI*1.05,Math.PI*1.95); g.stroke();
      g.strokeStyle='rgba(18,12,16,.25)'; g.lineWidth=3; g.beginPath(); g.arc(0,0,r*.67,.05,Math.PI*.95); g.stroke();
      g.restore();
    });

    // Rocks and pebbles.
    for(let i=0;i<170;i++){
      const x=rnd()*WORLD_W,y=rnd()*WORLD_H,r=1+rnd()*6;
      g.save(); g.translate(x,y); g.rotate(rnd()*Math.PI);
      g.fillStyle='rgba(15,11,15,.24)'; g.beginPath(); g.ellipse(2,3,r*1.2,r*.65,0,0,Math.PI*2); g.fill();
      g.fillStyle=`rgba(${105+Math.floor(rnd()*45)},${67+Math.floor(rnd()*28)},${59+Math.floor(rnd()*22)},${.25+rnd()*.3})`;
      g.beginPath(); g.moveTo(-r,0); g.lineTo(-r*.4,-r*.7); g.lineTo(r*.6,-r*.45); g.lineTo(r,r*.2); g.lineTo(0,r*.65); g.closePath(); g.fill();
      g.restore();
    }

    // Fine regolith grain.
    for(let i=0;i<2400;i++){
      const x=rnd()*WORLD_W,y=rnd()*WORLD_H,a=.025+rnd()*.09;
      g.fillStyle=rnd()>.48?`rgba(255,210,175,${a})`:`rgba(8,6,9,${a})`;
      g.fillRect(x,y,rnd()*1.8+.3,rnd()*1.4+.3);
    }

    // Subtle survey crosses.
    g.strokeStyle='rgba(245,237,229,.10)'; g.lineWidth=1;
    [[70,70],[WORLD_W-70,70],[70,WORLD_H-70],[WORLD_W-70,WORLD_H-70]].forEach(([x,y])=>{
      g.beginPath(); g.moveTo(x-7,y); g.lineTo(x+7,y); g.moveTo(x,y-7); g.lineTo(x,y+7); g.stroke();
    });
    return c;
  }

  const terrain = makeTerrain();
  const dust = Array.from({length:34},(_,i)=>({x:(i*137.5)%WORLD_W,y:(i*83.3)%WORLD_H,s:.12+(i%5)*.035,a:.06+(i%4)*.025}));

  function resizeCanvas(){
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(1,rect.width); cssH = Math.max(1,rect.height);
    dpr = Math.min(window.devicePixelRatio||1,2);
    canvas.width = Math.round(cssW*dpr); canvas.height = Math.round(cssH*dpr);
    updateViewTransform();
  }

  function clampPan(){
    const extraX=Math.max(0,WORLD_W*view.scale-cssW), extraY=Math.max(0,WORLD_H*view.scale-cssH);
    view.panX=extraX>0?clamp(view.panX,-extraX/2,extraX/2):0;
    view.panY=extraY>0?clamp(view.panY,-extraY/2,extraY/2):0;
  }

  function updateViewTransform(){
    view.fit=Math.max(.1,cssW/WORLD_W,cssH/WORLD_H);
    view.scale=view.fit*view.zoom;
    clampPan();
    view.ox=(cssW-WORLD_W*view.scale)/2+view.panX;
    view.oy=(cssH-WORLD_H*view.scale)/2+view.panY;
    $('zoomOutBtn').disabled=view.zoom<=MIN_ZOOM+.001;
    $('zoomInBtn').disabled=view.zoom>=MAX_ZOOM-.001;
  }

  function eventToWorld(e){
    const r = canvas.getBoundingClientRect();
    return {x:(e.clientX-r.left-view.ox)/view.scale,y:(e.clientY-r.top-view.oy)/view.scale};
  }

  function hitTest(p){
    let best=null,bestDist=48;
    state.buildings.forEach(b=>{
      const d=Math.hypot(p.x-(GRID_X+b.col*CELL+CELL/2),p.y-(GRID_Y+b.row*CELL+CELL/2));
      if(d<bestDist){best=b;bestDist=d;}
    });
    return best;
  }

  function drawDeploymentBoundary(g){
    g.save();
    g.fillStyle='rgba(8,6,9,.20)';
    g.beginPath(); g.rect(0,0,WORLD_W,WORLD_H); g.rect(GRID_X,GRID_Y,W,H); g.fill('evenodd');
    g.strokeStyle='rgba(255,160,120,.34)'; g.lineWidth=2; g.strokeRect(GRID_X,GRID_Y,W,H);
    g.strokeStyle='rgba(255,160,120,.72)'; g.lineWidth=3;
    [[GRID_X,GRID_Y,1,1],[GRID_X+W,GRID_Y,-1,1],[GRID_X,GRID_Y+H,1,-1],[GRID_X+W,GRID_Y+H,-1,-1]].forEach(([x,y,sx,sy])=>{
      g.beginPath(); g.moveTo(x+sx*34,y); g.lineTo(x,y); g.lineTo(x,y+sy*34); g.stroke();
    });
    g.fillStyle='rgba(245,237,229,.42)'; g.font='14px Consolas, monospace'; g.textAlign='center';
    g.fillText('DEPLOYMENT ZONE · 可建造区域',GRID_X+W/2,GRID_Y-20);
    g.fillStyle='rgba(245,237,229,.24)'; g.font='12px Consolas, monospace';
    g.fillText('SURVEY ONLY · 不可建造',GRID_X+W/2,GRID_Y+H+32);
    g.restore();
  }

  function drawGrid(g){
    g.save(); g.translate(GRID_X,GRID_Y);
    g.strokeStyle='rgba(245,237,229,.075)'; g.lineWidth=1;
    for(let x=0;x<=W;x+=CELL){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); }
    for(let y=0;y<=H;y+=CELL){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); }
    g.fillStyle='rgba(245,237,229,.25)'; g.font='8px Consolas, monospace'; g.textAlign='center';
    for(let x=0;x<COLS;x++) g.fillText(String(x+1).padStart(2,'0'),x*CELL+CELL/2,13);
    g.textAlign='left';
    for(let y=0;y<ROWS;y++) g.fillText(String(y+1).padStart(2,'0'),5,y*CELL+CELL/2+3);
    g.restore();
  }

  function drawInfrastructure(g,night){
    if(!state.buildings.length) return;
    const center = state.buildings.reduce((a,b)=>({x:a.x+GRID_X+b.col*CELL+CELL/2,y:a.y+GRID_Y+b.row*CELL+CELL/2}),{x:0,y:0});
    center.x/=state.buildings.length; center.y/=state.buildings.length;
    const level=state.level;

    if(level>=2){
      g.save();
      state.buildings.forEach(b=>{
        const x=GRID_X+b.col*CELL+CELL/2,y=GRID_Y+b.row*CELL+CELL/2;
        g.strokeStyle='rgba(18,14,17,.48)'; g.lineWidth=13; g.lineCap='round';
        g.beginPath(); g.moveTo(center.x,center.y); g.lineTo(x,y); g.stroke();
        g.strokeStyle='rgba(255,145,99,.22)'; g.lineWidth=1.5; g.setLineDash([5,7]);
        g.beginPath(); g.moveTo(center.x,center.y); g.lineTo(x,y); g.stroke(); g.setLineDash([]);
      });
      g.restore();
    }

    if(level>=3){
      const rnd=seeded(900+state.buildings.length);
      g.save();
      for(let i=0;i<34;i++){
        const a=rnd()*Math.PI*2,r=90+rnd()*230;
        const x=center.x+Math.cos(a)*r,y=center.y+Math.sin(a)*r;
        g.fillStyle=`rgba(120,214,181,${.08+rnd()*.12})`;
        g.beginPath(); g.ellipse(x,y,7+rnd()*13,4+rnd()*7,rnd()*3,0,Math.PI*2); g.fill();
        g.fillStyle='rgba(120,214,181,.35)';
        g.beginPath(); g.arc(x,y,1.5+rnd()*1.8,0,Math.PI*2); g.fill();
      }
      g.restore();
    }

    if(level>=1){
      const radius=205+level*23;
      g.save();
      g.strokeStyle='rgba(245,237,229,.09)'; g.lineWidth=1; g.setLineDash([3,10]);
      g.beginPath(); g.arc(center.x,center.y,radius,0,Math.PI*2); g.stroke(); g.setLineDash([]);
      const lamps=4+level*2;
      for(let i=0;i<lamps;i++){
        const a=(i/lamps)*Math.PI*2+.2;
        const x=center.x+Math.cos(a)*radius,y=center.y+Math.sin(a)*radius;
        const strength=(.35+.65*night)*(.35+level*.16);
        const glow=g.createRadialGradient(x,y,0,x,y,24);
        glow.addColorStop(0,`rgba(255,190,120,${.38*strength})`); glow.addColorStop(1,'rgba(255,170,90,0)');
        g.fillStyle=glow; g.beginPath(); g.arc(x,y,24,0,Math.PI*2); g.fill();
        g.fillStyle='#3a3033'; g.beginPath(); g.arc(x,y,3.5,0,Math.PI*2); g.fill();
        g.fillStyle=`rgba(255,218,160,${.45+.55*strength})`; g.beginPath(); g.arc(x,y,1.7,0,Math.PI*2); g.fill();
      }
      g.restore();
    }
  }

  function drawHabitat(g,night){
    g.fillStyle='rgba(10,8,11,.35)'; g.beginPath(); g.ellipse(0,8,45,25,0,0,Math.PI*2); g.fill();
    g.strokeStyle='#6f6564'; g.lineWidth=8; g.lineCap='round';
    g.beginPath(); g.moveTo(-29,0); g.lineTo(29,0); g.stroke();
    [-29,0,29].forEach((x,i)=>{
      g.fillStyle='#7e7371'; roundRect(g,x-13,-24,26,49,12); g.fill();
      const grad=g.createLinearGradient(x-12,-22,x+12,22); grad.addColorStop(0,'#eee8e1'); grad.addColorStop(.55,'#cfc8c2'); grad.addColorStop(1,'#9d9490');
      g.fillStyle=grad; roundRect(g,x-12,-26,24,47,11); g.fill();
      g.fillStyle='#ff784d'; roundRect(g,x-10,-20,20,5,2); g.fill();
      g.fillStyle=`rgba(120,214,181,${.38+.62*night})`; roundRect(g,x-7,-8,14,5,2); g.fill();
      g.strokeStyle='rgba(40,33,35,.35)'; g.lineWidth=1; g.beginPath(); g.moveTo(x-8,3); g.lineTo(x+8,3); g.stroke();
      if(i===1){ g.strokeStyle='#b9afa8'; g.lineWidth=1.5; g.beginPath(); g.moveTo(x, -26); g.lineTo(x,-36); g.stroke(); g.fillStyle='#ff784d'; g.beginPath(); g.arc(x,-37,2,0,Math.PI*2); g.fill(); }
    });
  }

  function drawSolar(g,night){
    g.fillStyle='rgba(10,8,11,.35)'; roundRect(g,-43,-31,86,66,7); g.fill();
    [-38,3].forEach(x=>{
      g.fillStyle='#a66c4f'; roundRect(g,x-2,-34,34,67,3); g.fill();
      const grad=g.createLinearGradient(x,-30,x+30,30); grad.addColorStop(0,'#294651'); grad.addColorStop(.55,'#1c303a'); grad.addColorStop(1,'#13232b');
      g.fillStyle=grad; roundRect(g,x,-31,30,61,2); g.fill();
      g.strokeStyle='rgba(131,199,216,.38)'; g.lineWidth=.8;
      for(let i=1;i<4;i++){ g.beginPath(); g.moveTo(x+i*7.5,-31); g.lineTo(x+i*7.5,30); g.stroke(); }
      for(let i=1;i<6;i++){ g.beginPath(); g.moveTo(x,-31+i*10.2); g.lineTo(x+30,-31+i*10.2); g.stroke(); }
      g.strokeStyle='rgba(255,190,130,.35)'; g.beginPath(); g.moveTo(x+2,-28); g.lineTo(x+27,-28); g.stroke();
    });
    g.fillStyle='#d5c8b9'; roundRect(g,-5,-12,10,24,3); g.fill();
    g.fillStyle=`rgba(242,192,120,${.5+.5*night})`; g.fillRect(-2,-5,4,4);
  }

  function drawGreenhouse(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; g.beginPath(); g.ellipse(0,7,40,32,0,0,Math.PI*2); g.fill();
    g.fillStyle='#6e5b50'; g.beginPath(); g.arc(0,0,37,0,Math.PI*2); g.fill();
    const glass=g.createRadialGradient(-12,-14,3,0,0,35);
    glass.addColorStop(0,'rgba(166,235,204,.34)'); glass.addColorStop(.55,'rgba(71,135,108,.26)'); glass.addColorStop(1,'rgba(21,54,44,.58)');
    g.fillStyle=glass; g.beginPath(); g.arc(0,0,33,0,Math.PI*2); g.fill();
    g.strokeStyle='rgba(188,236,215,.6)'; g.lineWidth=1.4;
    g.beginPath(); g.arc(0,0,33,0,Math.PI*2); g.stroke();
    g.strokeStyle='rgba(188,236,215,.30)';
    for(let i=0;i<8;i++){ const a=i*Math.PI/4; g.beginPath(); g.moveTo(0,0); g.lineTo(Math.cos(a)*32,Math.sin(a)*32); g.stroke(); }
    g.beginPath(); g.arc(0,0,18,0,Math.PI*2); g.stroke();
    const plants=[[-16,-10],[0,-19],[15,-8],[-10,8],[9,13],[0,0]];
    plants.forEach(([x,y],i)=>{
      g.fillStyle=i%2?'#78d6b5':'#4e9e78'; g.beginPath(); g.ellipse(x,y,5,2.7,-.6,0,Math.PI*2); g.fill();
      g.beginPath(); g.ellipse(x+3,y-2,4,2.2,.8,0,Math.PI*2); g.fill();
    });
    g.fillStyle=`rgba(120,214,181,${.10+.14*night})`; g.beginPath(); g.arc(-10,-12,22,0,Math.PI*2); g.fill();
    g.strokeStyle='#ff784d'; g.lineWidth=3; g.beginPath(); g.arc(0,0,36,Math.PI*.08,Math.PI*.55); g.stroke();
  }

  function drawWater(g,night){
    g.fillStyle='rgba(10,8,11,.35)'; g.beginPath(); g.ellipse(0,7,42,29,0,0,Math.PI*2); g.fill();
    g.strokeStyle='#71696a'; g.lineWidth=7; g.beginPath(); g.moveTo(17,16); g.lineTo(35,28); g.lineTo(43,20); g.stroke();
    g.fillStyle='#918887'; g.beginPath(); g.arc(-5,-3,31,0,Math.PI*2); g.fill();
    g.fillStyle='#d0c7bf'; g.beginPath(); g.arc(-5,-6,29,0,Math.PI*2); g.fill();
    const tank=g.createRadialGradient(-14,-16,2,-5,-6,27); tank.addColorStop(0,'#3f7380'); tank.addColorStop(.6,'#254b58'); tank.addColorStop(1,'#172f39');
    g.fillStyle=tank; g.beginPath(); g.arc(-5,-6,23,0,Math.PI*2); g.fill();
    g.strokeStyle='rgba(131,199,216,.7)'; g.lineWidth=1.4; g.beginPath(); g.arc(-5,-6,23,0,Math.PI*2); g.stroke();
    g.fillStyle=`rgba(131,199,216,${.65+.35*night})`;
    g.beginPath(); g.moveTo(-5,-20); g.bezierCurveTo(2,-11,7,-7,7,-2); g.bezierCurveTo(7,5,1,9,-5,9); g.bezierCurveTo(-11,9,-17,5,-17,-2); g.bezierCurveTo(-17,-7,-11,-12,-5,-20); g.fill();
    g.fillStyle='#b8afa8'; g.beginPath(); g.arc(28,17,12,0,Math.PI*2); g.fill();
    g.fillStyle='#365662'; g.beginPath(); g.arc(28,17,8,0,Math.PI*2); g.fill();
    g.strokeStyle='#ff784d'; g.lineWidth=2; g.beginPath(); g.arc(-5,-6,28,Math.PI*.1,Math.PI*.7); g.stroke();
  }

  function drawLab(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; g.beginPath(); g.ellipse(0,8,43,28,0,0,Math.PI*2); g.fill();
    g.fillStyle='#817573'; g.beginPath(); g.moveTo(-39,-16); g.lineTo(-8,-34); g.lineTo(35,-13); g.lineTo(31,28); g.lineTo(-14,36); g.lineTo(-40,12); g.closePath(); g.fill();
    const grad=g.createLinearGradient(-30,-30,30,30); grad.addColorStop(0,'#eee6dc'); grad.addColorStop(.55,'#c9c0b8'); grad.addColorStop(1,'#948b88');
    g.fillStyle=grad; g.beginPath(); g.moveTo(-37,-20); g.lineTo(-8,-36); g.lineTo(31,-16); g.lineTo(27,22); g.lineTo(-13,30); g.lineTo(-37,8); g.closePath(); g.fill();
    g.fillStyle='#ff784d'; g.beginPath(); g.moveTo(-8,-36); g.lineTo(31,-16); g.lineTo(11,-5); g.lineTo(-18,-20); g.closePath(); g.fill();
    g.fillStyle='#2b3b42'; roundRect(g,-24,-7,22,10,2); g.fill();
    g.fillStyle=`rgba(120,214,181,${.45+.55*night})`; g.fillRect(-21,-5,16,2);
    g.strokeStyle='#ddd3c9'; g.lineWidth=2; g.beginPath(); g.moveTo(10,-9); g.lineTo(10,-27); g.stroke();
    g.fillStyle='#d9cfc5'; g.beginPath(); g.ellipse(10,-28,12,5,-.35,0,Math.PI*2); g.fill();
    g.strokeStyle='#ff9a74'; g.lineWidth=1.4; g.beginPath(); g.arc(10,-28,12,-.35,Math.PI*1.2); g.stroke();
    g.fillStyle='#5a5051'; roundRect(g,-8,12,22,8,2); g.fill();
  }

  function drawOxygen(g,night){
    g.fillStyle='rgba(10,8,11,.35)'; roundRect(g,-40,-30,80,63,9); g.fill();
    g.fillStyle='#756e6d'; roundRect(g,-38,-31,76,59,8); g.fill();
    [-20,12].forEach((x,i)=>{
      const grad=g.createLinearGradient(x-10,-25,x+11,23); grad.addColorStop(0,'#e7e1d9'); grad.addColorStop(.55,'#b9c3c3'); grad.addColorStop(1,'#71898f');
      g.fillStyle=grad; roundRect(g,x-10,-26,20,48,9); g.fill();
      g.fillStyle='#405b64'; roundRect(g,x-7,-19,14,8,3); g.fill();
      g.fillStyle=`rgba(131,199,216,${.55+.45*night})`; g.fillRect(x-5,-17,10,2);
      g.strokeStyle='#6f858b'; g.lineWidth=2; g.beginPath(); g.moveTo(x,-26); g.lineTo(x,-33); g.stroke();
      g.fillStyle=i?'#78d6b5':'#ff784d'; g.beginPath(); g.arc(x,-34,2.2,0,Math.PI*2); g.fill();
    });
    g.strokeStyle='#9fb6ba'; g.lineWidth=3; g.beginPath(); g.moveTo(-20,22); g.lineTo(-20,29); g.lineTo(22,29); g.lineTo(22,22); g.stroke();
    g.fillStyle='#263e47'; roundRect(g,-9,7,18,10,3); g.fill();
    g.fillStyle='#d9f6f2'; g.font='bold 7px Consolas, monospace'; g.textAlign='center'; g.fillText('O₂',0,15);
  }

  function drawRefinery(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; roundRect(g,-42,-30,84,65,7); g.fill();
    g.fillStyle='#6d5b52'; roundRect(g,-39,-27,78,58,5); g.fill();
    g.fillStyle='#3b3333'; roundRect(g,-34,-20,29,31,3); g.fill();
    g.fillStyle='#a66d4d'; roundRect(g,-32,-24,25,7,2); g.fill();
    g.fillStyle='#d0b18c'; roundRect(g,-31,-10,23,15,2); g.fill();
    g.fillStyle=`rgba(255,120,77,${.45+.4*night})`; g.fillRect(-28,-7,17,3);
    g.fillStyle='#8e8178'; roundRect(g,1,-22,31,42,4); g.fill();
    g.fillStyle='#d8c8b5'; roundRect(g,4,-25,25,8,2); g.fill();
    g.strokeStyle='#4b4140'; g.lineWidth=3; g.beginPath(); g.moveTo(10,-25); g.lineTo(10,-37); g.lineTo(28,-37); g.stroke();
    g.fillStyle='#ff784d'; g.beginPath(); g.arc(28,-37,3,0,Math.PI*2); g.fill();
    g.strokeStyle='#4b4140'; g.lineWidth=5; g.beginPath(); g.moveTo(-34,22); g.lineTo(34,22); g.stroke();
    for(let i=0;i<5;i++){ g.fillStyle=i%2?'#796b60':'#a18b72'; g.beginPath(); g.arc(-27+i*13,21,3.5,0,Math.PI*2); g.fill(); }
  }

  function drawComms(g,night){
    g.fillStyle='rgba(10,8,11,.36)'; g.beginPath(); g.ellipse(0,8,40,27,0,0,Math.PI*2); g.fill();
    g.fillStyle='#766e6d'; roundRect(g,-30,8,60,22,5); g.fill();
    g.fillStyle='#d8d0c7'; roundRect(g,-27,5,54,17,4); g.fill();
    g.fillStyle='#ff784d'; roundRect(g,-23,8,48,4,2); g.fill();
    g.fillStyle='#9a8f88'; g.beginPath(); g.moveTo(-13,8); g.lineTo(-5,-18); g.lineTo(8,-18); g.lineTo(15,8); g.closePath(); g.fill();
    g.strokeStyle='#e4d9ce'; g.lineWidth=3; g.beginPath(); g.moveTo(1,-17); g.lineTo(1,-31); g.stroke();
    g.save(); g.translate(1,-30); g.rotate(-.35);
    g.fillStyle='#e7ded3'; g.beginPath(); g.ellipse(0,0,20,8,0,0,Math.PI*2); g.fill();
    g.strokeStyle='#ff8b62'; g.lineWidth=1.5; g.beginPath(); g.ellipse(0,0,20,8,0,0,Math.PI*2); g.stroke();
    g.strokeStyle='#9d9189'; g.lineWidth=1; g.beginPath(); g.moveTo(-16,0); g.lineTo(16,0); g.moveTo(0,-7); g.lineTo(0,7); g.stroke(); g.restore();
    g.strokeStyle=`rgba(120,214,181,${.35+.45*night})`; g.lineWidth=1.4;
    [10,17,24].forEach(r=>{ g.beginPath(); g.arc(1,-30,r,-2.5,-.65); g.stroke(); });
    g.fillStyle=`rgba(120,214,181,${.55+.45*night})`; g.beginPath(); g.arc(1,-30,2.5,0,Math.PI*2); g.fill();
  }

  function drawBattery(g,night){
    g.fillStyle='rgba(10,8,11,.36)'; roundRect(g,-42,-28,84,59,8); g.fill();
    g.fillStyle='#6e6262'; roundRect(g,-40,-30,80,57,7); g.fill();
    for(let i=0;i<4;i++){
      const x=-34+i*18;
      g.fillStyle='#2b292d'; roundRect(g,x,-23,14,39,3); g.fill();
      const grad=g.createLinearGradient(x,-20,x+12,12); grad.addColorStop(0,'#53646a'); grad.addColorStop(1,'#26363d');
      g.fillStyle=grad; roundRect(g,x+1,-21,12,34,2); g.fill();
      const charge=.55+.45*Math.sin((state.envElapsed||0)*.08+i);
      g.fillStyle=`rgba(120,214,181,${.35+.6*charge})`; g.fillRect(x+3,-16+i%2*3,8,3);
      g.fillStyle=`rgba(242,192,120,${.3+.5*night})`; g.fillRect(x+3,8,8,2);
    }
    g.strokeStyle='#ff784d'; g.lineWidth=2; g.beginPath(); g.moveTo(-35,20); g.lineTo(35,20); g.stroke();
    g.fillStyle='#d9cbbd'; g.font='bold 7px Consolas, monospace'; g.textAlign='center'; g.fillText('POWER',0,-32);
  }

  function drawMedical(g,night){
    g.fillStyle='rgba(10,8,11,.36)'; roundRect(g,-40,-28,80,60,10); g.fill();
    g.fillStyle='#8b817c'; roundRect(g,-39,-30,78,58,10); g.fill();
    const grad=g.createLinearGradient(-35,-28,35,25); grad.addColorStop(0,'#f1ebe3'); grad.addColorStop(.6,'#d6cec6'); grad.addColorStop(1,'#a49b96');
    g.fillStyle=grad; roundRect(g,-36,-30,72,54,9); g.fill();
    g.fillStyle='#78d6b5'; roundRect(g,-31,-25,62,6,3); g.fill();
    g.fillStyle='#ff625d'; roundRect(g,-5,-15,10,27,2); g.fill(); roundRect(g,-13,-7,26,10,2); g.fill();
    g.fillStyle='#31464b'; roundRect(g,-27,10,17,7,2); g.fill();
    g.fillStyle=`rgba(120,214,181,${.5+.5*night})`; g.fillRect(-24,12,11,2);
    g.strokeStyle='#b7aca4'; g.lineWidth=1.4; g.beginPath(); g.moveTo(28,-28); g.lineTo(28,-38); g.stroke();
    g.fillStyle='#ff784d'; g.beginPath(); g.arc(28,-39,2.5,0,Math.PI*2); g.fill();
  }

  function drawLander(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; g.beginPath(); g.ellipse(0,20,42,20,0,0,Math.PI*2); g.fill();
    g.strokeStyle='#a69a90'; g.lineWidth=3; g.lineCap='round';
    [[-24,8,-37,25],[24,8,37,25],[-16,13,-28,30],[16,13,28,30]].forEach(([x1,y1,x2,y2])=>{g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();});
    g.fillStyle='#786b63'; g.beginPath(); g.moveTo(-30,-18); g.lineTo(-17,-31); g.lineTo(17,-31); g.lineTo(30,-18); g.lineTo(24,16); g.lineTo(-24,16); g.closePath(); g.fill();
    const grad=g.createLinearGradient(-25,-28,25,16); grad.addColorStop(0,'#e7ded2'); grad.addColorStop(1,'#9e938b'); g.fillStyle=grad;
    g.beginPath(); g.moveTo(-26,-20); g.lineTo(-14,-29); g.lineTo(14,-29); g.lineTo(26,-20); g.lineTo(21,13); g.lineTo(-21,13); g.closePath(); g.fill();
    g.fillStyle='#ff784d'; g.fillRect(-25,-11,50,7); g.fillStyle='#33434a'; roundRect(g,-12,-22,24,8,3); g.fill();
    g.fillStyle=`rgba(131,199,216,${.6+.4*night})`; roundRect(g,-9,-21,18,5,2); g.fill();
    g.strokeStyle='#d7cec4'; g.lineWidth=2; g.beginPath(); g.moveTo(0,-29); g.lineTo(0,-41); g.stroke();
    g.fillStyle=`rgba(255,120,77,${.55+.45*Math.sin((state.envElapsed||0)*3)})`; g.beginPath(); g.arc(0,-42,3,0,Math.PI*2); g.fill();
    g.fillStyle='#4a403c'; g.font='bold 6px Consolas, monospace'; g.textAlign='center'; g.fillText('ARES',0,7);
  }

  function drawGeothermal(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; roundRect(g,-42,-27,84,63,8); g.fill();
    g.fillStyle='#615650'; roundRect(g,-39,-25,78,57,6); g.fill();
    g.strokeStyle='#baa994'; g.lineWidth=3;
    g.beginPath(); g.moveTo(-25,20); g.lineTo(-7,-35); g.lineTo(10,-35); g.lineTo(28,20); g.moveTo(-17,-5); g.lineTo(20,-5); g.moveTo(-11,-20); g.lineTo(14,-20); g.stroke();
    g.fillStyle='#322e2e'; roundRect(g,-10,-31,20,51,4); g.fill();
    g.strokeStyle='#ff784d'; g.lineWidth=4; g.beginPath(); g.moveTo(0,18); g.lineTo(0,-28); g.stroke();
    g.fillStyle=`rgba(255,120,77,${.45+.35*night})`; g.beginPath(); g.arc(0,-25,7,0,Math.PI*2); g.fill();
    for(let i=0;i<3;i++){
      const t=((state.envElapsed||0)*.35+i*.33)%1;
      g.fillStyle=`rgba(210,220,215,${.18*(1-t)})`; g.beginPath(); g.arc(Math.sin(t*5+i)*7,-36-t*25,4+t*7,0,Math.PI*2); g.fill();
    }
    g.fillStyle='#f2c078'; g.fillRect(-30,15,60,3);
  }

  function drawHydro(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; roundRect(g,-42,-32,84,67,7); g.fill();
    g.fillStyle='#586963'; roundRect(g,-39,-31,78,63,6); g.fill();
    for(let row=0;row<3;row++){
      const y=-22+row*17;
      g.fillStyle='#273c3c'; roundRect(g,-33,y,66,12,3); g.fill();
      for(let i=0;i<5;i++){
        g.fillStyle=i%2?'#78d6b5':'#4fae8f'; g.beginPath(); g.ellipse(-26+i*13,y+5,5,3.5,0,0,Math.PI*2); g.fill();
      }
      g.fillStyle=`rgba(131,199,216,${.4+.3*night})`; g.fillRect(-34,y+12,68,1.5);
    }
    g.strokeStyle='#83c7d8'; g.lineWidth=2; g.beginPath(); g.moveTo(35,-26); g.lineTo(35,28); g.lineTo(27,28); g.stroke();
    g.fillStyle='#f2c078'; g.font='bold 6px Consolas, monospace'; g.textAlign='center'; g.fillText('HYDRO',0,-36);
  }

  function drawRover(g,night){
    g.fillStyle='rgba(10,8,11,.4)'; g.beginPath(); g.ellipse(0,24,42,12,0,0,Math.PI*2); g.fill();
    g.fillStyle='#393536';
    [-27,-9,9,27].forEach(x=>{g.beginPath();g.arc(x,21,9,0,Math.PI*2);g.fill();g.strokeStyle='#8f8175';g.lineWidth=2;g.stroke();});
    g.fillStyle='#c4b7a6'; roundRect(g,-31,-5,62,24,5); g.fill();
    g.fillStyle='#ff784d'; g.fillRect(-27,4,54,5);
    g.fillStyle='#31434b'; roundRect(g,-23,-22,46,16,3); g.fill();
    g.strokeStyle='#83c7d8'; g.lineWidth=1; for(let i=0;i<4;i++){g.beginPath();g.moveTo(-18+i*12,-21);g.lineTo(-18+i*12,-7);g.stroke();}
    g.strokeStyle='#d9d0c4'; g.lineWidth=2; g.beginPath(); g.moveTo(13,-6); g.lineTo(13,-29); g.stroke();
    g.fillStyle=`rgba(120,214,181,${.6+.4*night})`; g.beginPath(); g.arc(13,-30,2.5,0,Math.PI*2); g.fill();
    g.strokeStyle='#a69684'; g.lineWidth=2; g.beginPath(); g.moveTo(-31,2); g.lineTo(-42,12); g.lineTo(-35,18); g.stroke();
  }

  function drawObservatory(g,night){
    g.fillStyle='rgba(10,8,11,.38)'; g.beginPath(); g.ellipse(0,20,42,20,0,0,Math.PI*2); g.fill();
    g.fillStyle='#706966'; roundRect(g,-38,3,76,23,7); g.fill();
    const grad=g.createLinearGradient(0,-30,0,8); grad.addColorStop(0,'#d9e2df'); grad.addColorStop(1,'#7e9294'); g.fillStyle=grad;
    g.beginPath(); g.arc(0,7,34,Math.PI,0); g.lineTo(34,7); g.lineTo(-34,7); g.closePath(); g.fill();
    g.save(); g.translate(0,-5); g.rotate(-.55);
    g.fillStyle='#e8e1d7'; roundRect(g,-7,-28,14,38,4); g.fill();
    g.fillStyle='#31434b'; roundRect(g,-9,-32,18,9,3); g.fill();
    g.fillStyle=`rgba(131,199,216,${.65+.35*night})`; g.fillRect(-7,-30,14,3); g.restore();
    g.fillStyle=`rgba(242,192,120,${.45+.5*night})`; g.beginPath(); g.arc(0,10,4,0,Math.PI*2); g.fill();
    for(let i=0;i<3;i++){g.fillStyle=`rgba(245,237,229,${.25+.2*night})`;g.fillRect(-26+i*24,-25-i%2*7,2,2);}
  }

  function drawBuilding(g,b,alpha=1){
    const x=GRID_X+b.col*CELL+CELL/2,y=GRID_Y+b.row*CELL+CELL/2,night=isNight();
    g.save(); g.globalAlpha=alpha; g.translate(x,y); g.rotate((b.rotation||0)*Math.PI/180);
    if(b.type==='habitat') drawHabitat(g,night);
    else if(b.type==='solar') drawSolar(g,night);
    else if(b.type==='greenhouse') drawGreenhouse(g,night);
    else if(b.type==='water') drawWater(g,night);
    else if(b.type==='lab') drawLab(g,night);
    else if(b.type==='oxygen') drawOxygen(g,night);
    else if(b.type==='refinery') drawRefinery(g,night);
    else if(b.type==='comms') drawComms(g,night);
    else if(b.type==='battery') drawBattery(g,night);
    else if(b.type==='medical') drawMedical(g,night);
    else if(b.type==='lander') drawLander(g,night);
    else if(b.type==='rover') drawRover(g,night);
    else if(b.type==='hydro') drawHydro(g,night);
    else if(b.type==='geothermal') drawGeothermal(g,night);
    else if(b.type==='observatory') drawObservatory(g,night);
    g.restore();
  }

  function drawDome(g,night){
    if(state.level<2) return;
    const greens=state.buildings.filter(b=>b.type==='greenhouse');
    if(!greens.length) return;
    const cx=GRID_X+greens.reduce((a,b)=>a+b.col*CELL+CELL/2,0)/greens.length;
    const cy=GRID_Y+greens.reduce((a,b)=>a+b.row*CELL+CELL/2,0)/greens.length;
    const r=105+Math.min(greens.length,5)*20;
    g.save();
    const glass=g.createRadialGradient(cx-r*.3,cy-r*.35,5,cx,cy,r);
    glass.addColorStop(0,`rgba(190,255,228,${.035+.035*night})`);
    glass.addColorStop(.7,`rgba(120,214,181,${.025+.025*night})`);
    glass.addColorStop(1,'rgba(120,214,181,.075)');
    g.fillStyle=glass; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.fill();
    g.strokeStyle=`rgba(165,235,207,${.20+.14*night})`; g.lineWidth=1.4; g.beginPath(); g.arc(cx,cy,r,0,Math.PI*2); g.stroke();
    g.strokeStyle=`rgba(165,235,207,${.10+.08*night})`; g.lineWidth=1;
    for(let i=0;i<12;i++){ const a=i*Math.PI/6; g.beginPath(); g.moveTo(cx,cy); g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r); g.stroke(); }
    [.45,.72].forEach(k=>{ g.beginPath(); g.arc(cx,cy,r*k,0,Math.PI*2); g.stroke(); });
    g.strokeStyle=`rgba(230,255,244,${.12+.16*night})`; g.lineWidth=3; g.beginPath(); g.arc(cx,cy,r-3,Math.PI*1.05,Math.PI*1.48); g.stroke();
    g.restore();
  }

  function drawEnvironment(g,time){
    if(state.environment==='dust'){
      const drift=(time*.012)%WORLD_W;
      g.save();
      const veil=g.createLinearGradient(0,0,WORLD_W,WORLD_H);
      veil.addColorStop(0,'rgba(191,111,72,.13)'); veil.addColorStop(.5,'rgba(222,150,101,.08)'); veil.addColorStop(1,'rgba(120,67,50,.16)');
      g.fillStyle=veil; g.fillRect(0,0,WORLD_W,WORLD_H);
      g.strokeStyle='rgba(255,205,160,.13)'; g.lineWidth=1.2;
      for(let i=0;i<34;i++){
        const y=(i*47+time*.01*(1+i%3))%WORLD_H;
        const x=(i*131+drift)%(WORLD_W+180)-180;
        g.beginPath(); g.moveTo(x,y); g.lineTo(x+55+i%4*22,y-4); g.stroke();
      }
      g.restore();
    }else if(state.environment==='cold'){
      g.save();
      g.fillStyle='rgba(95,155,180,.07)'; g.fillRect(0,0,WORLD_W,WORLD_H);
      g.strokeStyle='rgba(198,235,246,.24)'; g.lineWidth=1;
      for(let i=0;i<38;i++){
        const x=(i*97+time*.004)%WORLD_W,y=(i*53+time*.009)%WORLD_H,r=2+i%3;
        g.beginPath(); g.moveTo(x-r,y); g.lineTo(x+r,y); g.moveTo(x,y-r); g.lineTo(x,y+r); g.stroke();
      }
      const frost=g.createRadialGradient(WORLD_W/2,WORLD_H/2,WORLD_H*.2,WORLD_W/2,WORLD_H/2,WORLD_W*.65);
      frost.addColorStop(0,'rgba(150,210,230,0)'); frost.addColorStop(1,'rgba(150,210,230,.12)');
      g.fillStyle=frost; g.fillRect(0,0,WORLD_W,WORLD_H); g.restore();
    }
  }

  function drawAstronaut(g,x,y,walk,night,i){
    const bob=Math.sin(walk*2)*.8;
    g.save(); g.translate(x,y+bob);
    g.fillStyle='rgba(8,7,10,.35)'; g.beginPath(); g.ellipse(0,7,6,3,0,0,Math.PI*2); g.fill();
    if(night>.2){
      const lamp=g.createRadialGradient(2,-9,0,2,-9,13);
      lamp.addColorStop(0,`rgba(255,230,180,${.22*night})`); lamp.addColorStop(1,'rgba(255,220,160,0)');
      g.fillStyle=lamp; g.beginPath(); g.arc(2,-9,13,0,Math.PI*2); g.fill();
    }
    g.strokeStyle='#d8d2ca'; g.lineWidth=2.4; g.lineCap='round';
    g.beginPath(); g.moveTo(-2,3); g.lineTo(-3+Math.sin(walk)*2,8); g.moveTo(2,3); g.lineTo(3-Math.sin(walk)*2,8); g.stroke();
    g.fillStyle='#b8b1aa'; roundRect(g,-5,-3,10,9,3); g.fill();
    g.fillStyle='#f1ebe3'; roundRect(g,-4,-4,8,8,3); g.fill();
    g.fillStyle=i%2?'#ff784d':'#78d6b5'; g.fillRect(-3,-1,6,1.5);
    g.strokeStyle='#ded7cf'; g.lineWidth=2; g.beginPath(); g.moveTo(-4,-2); g.lineTo(-7,2+Math.sin(walk)*1.5); g.moveTo(4,-2); g.lineTo(7,2-Math.sin(walk)*1.5); g.stroke();
    g.fillStyle='#eee8df'; g.beginPath(); g.arc(0,-8,5,0,Math.PI*2); g.fill();
    g.fillStyle='#3b2b2a'; g.beginPath(); g.arc(1,-8,3.5,-1.2,1.5); g.fill();
    g.fillStyle=`rgba(255,146,94,${.75+.25*night})`; g.beginPath(); g.arc(1.8,-8.5,1.7,0,Math.PI*2); g.fill();
    g.fillStyle='#9b9490'; roundRect(g,-7,-5,3,7,1.5); g.fill();
    g.restore();
  }

  function drawAstronauts(g,time){
    if(state.population<=.05) return;
    const habitats=state.buildings.filter(b=>b.type==='habitat');
    if(!habitats.length) return;
    const destinations=state.buildings.filter(b=>b.type!=='habitat');
    const count=Math.min(12,Math.ceil(state.population));
    const s=computeStats();
    const activity=clamp(s.activity/100,.15,1);
    const night=isNight();
    for(let i=0;i<count;i++){
      const home=habitats[i%habitats.length];
      const target=destinations.length?destinations[i%destinations.length]:home;
      const hx=GRID_X+home.col*CELL+CELL/2,hy=GRID_Y+home.row*CELL+CELL/2;
      let x,y;
      if(target===home){
        const a=time*.00035*(.5+activity)+i*2.1;
        x=hx+Math.cos(a)*27; y=hy+Math.sin(a)*20;
      }else{
        const tx=GRID_X+target.col*CELL+CELL/2,ty=GRID_Y+target.row*CELL+CELL/2;
        const speed=.000038*(.45+activity)*(1+(i%3)*.16);
        const phase=(time*speed+i*.173)%2;
        const t=phase<1?phase:2-phase;
        const dx=tx-hx,dy=ty-hy,len=Math.max(1,Math.hypot(dx,dy));
        const bend=Math.sin(t*Math.PI)*(i%2?16:-16);
        x=hx+dx*t+(-dy/len)*bend; y=hy+dy*t+(dx/len)*bend;
      }
      drawAstronaut(g,x,y,time*.012*activity+i,night,i);
    }
  }

  function drawSelection(g,b,time){
    const x=GRID_X+b.col*CELL+CELL/2,y=GRID_Y+b.row*CELL+CELL/2;
    g.save(); g.translate(x,y); g.rotate((b.rotation||0)*Math.PI/180);
    const pulse=.55+.45*Math.sin(time*.004);
    g.strokeStyle=`rgba(255,120,77,${.65+.3*pulse})`; g.lineWidth=1.5;
    const s=46,L=12;
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx,sy])=>{
      g.beginPath(); g.moveTo(sx*s,sy*(s-L)); g.lineTo(sx*s,sy*s); g.lineTo(sx*(s-L),sy*s); g.stroke();
    });
    g.strokeStyle='rgba(255,120,77,.18)'; g.lineWidth=1; g.setLineDash([3,5]); g.beginPath(); g.arc(0,0,52+pulse*3,0,Math.PI*2); g.stroke(); g.setLineDash([]);
    g.restore();
    g.save(); g.font='9px Consolas, monospace'; g.textAlign='center'; g.fillStyle='rgba(255,190,160,.9)';
    g.fillText(`ARS-${String(b.id).padStart(3,'0')}`,x,y-58); g.restore();
  }

  function drawGhost(g){
    if(!cursorWorld || !tool) return;
    let type=tool,ignoreId=null;
    if(tool==='move'){
      const b=selectedBuilding(); if(!b) return;
      type=b.type; ignoreId=b.id;
      g.save(); g.strokeStyle='rgba(255,120,77,.45)'; g.setLineDash([5,5]); g.lineWidth=1.5;
      g.strokeRect(GRID_X+b.col*CELL+4,GRID_Y+b.row*CELL+4,CELL-8,CELL-8); g.restore();
    }
    if(!TYPES[type]) return;
    const {col,row}=cellFromWorld(cursorWorld);
    const check=canPlace(col,row,ignoreId);
    const x=GRID_X+col*CELL+CELL/2,y=GRID_Y+row*CELL+CELL/2;
    g.save();
    g.fillStyle=check.ok?'rgba(120,214,181,.12)':'rgba(255,98,93,.16)';
    g.strokeStyle=check.ok?'rgba(120,214,181,.75)':'rgba(255,98,93,.8)'; g.lineWidth=1.5;
    g.fillRect(GRID_X+col*CELL+3,GRID_Y+row*CELL+3,CELL-6,CELL-6); g.strokeRect(GRID_X+col*CELL+3,GRID_Y+row*CELL+3,CELL-6,CELL-6);
    if(check.ok) drawBuilding(g,{type,col,row,rotation:selectedBuilding()?.rotation||0},.58);
    g.restore();
  }

  function draw(time){
    if(!cssW || !cssH){ requestAnimationFrame(draw); return; }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,cssW,cssH);
    ctx.fillStyle='#17141a'; ctx.fillRect(0,0,cssW,cssH);
    ctx.save();
    ctx.translate(view.ox,view.oy); ctx.scale(view.scale,view.scale);
    ctx.drawImage(terrain,0,0);

    drawDeploymentBoundary(ctx);
    if(showGrid) drawGrid(ctx);
    drawInfrastructure(ctx,isNight());
    drawEnvironment(ctx,time);

    const sorted=[...state.buildings].sort((a,b)=>a.row-b.row);
    sorted.forEach(b=>drawBuilding(ctx,b));
    drawDome(ctx,isNight());

    // Night tint sits under interface lights and selection.
    const night=isNight();
    if(night>0){ ctx.fillStyle=`rgba(10,12,25,${night*.26})`; ctx.fillRect(0,0,WORLD_W,WORLD_H); }
    // Re-draw warm windows with a soft additive glow at night.
    if(night>.15){
      ctx.save(); ctx.globalCompositeOperation='screen';
      state.buildings.forEach(b=>{
        const x=GRID_X+b.col*CELL+CELL/2,y=GRID_Y+b.row*CELL+CELL/2;
        const glow=ctx.createRadialGradient(x,y,0,x,y,34);
        glow.addColorStop(0,`rgba(255,174,105,${.10*night})`); glow.addColorStop(1,'rgba(255,160,90,0)');
        ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(x,y,34,0,Math.PI*2); ctx.fill();
      });
      ctx.restore();
    }

    drawAstronauts(ctx,time);
    dust.forEach((p,i)=>{
      const x=(p.x+time*p.s*8)%WORLD_W,y=(p.y+Math.sin(time*.0003+i)*14+WORLD_H)%WORLD_H;
      ctx.strokeStyle=`rgba(255,218,188,${p.a})`; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+8+p.s*20,y-2); ctx.stroke();
    });

    const selected=selectedBuilding();
    if(selected) drawSelection(ctx,selected,time);
    drawGhost(ctx);
    ctx.restore();

    // Screen-space vignette.
    const vg=ctx.createRadialGradient(cssW/2,cssH/2,Math.min(cssW,cssH)*.25,cssW/2,cssH/2,Math.max(cssW,cssH)*.72);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(8,6,10,.42)');
    ctx.fillStyle=vg; ctx.fillRect(0,0,cssW,cssH);
    requestAnimationFrame(draw);
  }

  /* ---------- Input ---------- */
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    const p=eventToWorld(e);
    pointerDown={x:e.clientX,y:e.clientY,world:p};
    if(!tool){
      const hit=hitTest(p);
      if(hit){
        selectedId=hit.id;
        dragState={id:hit.id,startWorld:p,moved:false};
        updateUI();
      }else{
        panState={x:e.clientX,y:e.clientY,panX:view.panX,panY:view.panY,moved:false};
      }
    }
  });

  canvas.addEventListener('pointermove',e=>{
    const p=eventToWorld(e);
    cursorWorld=p;
    const rect=canvas.getBoundingClientRect();
    $('mapReadout').textContent=`ZOOM ${Math.round(view.zoom*100)}%   X ${p.x.toFixed(0).padStart(4,'0')}   Y ${p.y.toFixed(0).padStart(4,'0')}`;
    if(pointerDown && dragState && Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>6){
      dragState.moved=true; canvas.classList.add('dragging');
    }
    if(pointerDown && panState && Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>4){
      panState.moved=true;
      view.panX=panState.panX+(e.clientX-panState.x);
      view.panY=panState.panY+(e.clientY-panState.y);
      updateViewTransform(); canvas.classList.add('dragging');
    }
  });

  canvas.addEventListener('pointerup',e=>{
    const p=eventToWorld(e);
    const click=pointerDown && Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)<8;
    if(click && tool && TYPES[tool]){
      const {col,row}=cellFromWorld(p); placeBuilding(tool,col,row);
    }else if(click && tool==='move'){
      const b=selectedBuilding();
      if(b){ const {col,row}=cellFromWorld(p); moveBuilding(b.id,col,row); }
    }else if(dragState){
      if(dragState.moved){
        const b=state.buildings.find(x=>x.id===dragState.id);
        if(b){ const {col,row}=cellFromWorld(p); moveBuilding(b.id,col,row); }
      }
    }else if(panState && !panState.moved){
      selectedId=null; updateUI();
    }
    pointerDown=null; dragState=null; panState=null;
    canvas.classList.remove('dragging');
  });

  canvas.addEventListener('pointercancel',()=>{
    pointerDown=null; dragState=null; panState=null; canvas.classList.remove('dragging');
  });
  canvas.addEventListener('pointerleave',()=>{ if(!pointerDown) cursorWorld=null; });
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const before=eventToWorld(e);
    view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*.0012),MIN_ZOOM,MAX_ZOOM);
    updateViewTransform();
    const after=eventToWorld(e);
    view.panX+=(before.x-after.x)*view.scale;
    view.panY+=(before.y-after.y)*view.scale;
    updateViewTransform();
  },{passive:false});

  function zoomBy(factor){
    view.zoom=clamp(view.zoom*factor,MIN_ZOOM,MAX_ZOOM); updateViewTransform();
  }
  $('zoomInBtn').addEventListener('click',()=>zoomBy(1.2));
  $('zoomOutBtn').addEventListener('click',()=>zoomBy(1/1.2));
  $('fitViewBtn').addEventListener('click',()=>{ view.zoom=1; view.panX=0; view.panY=0; updateViewTransform(); });
  $('gridToggle').addEventListener('click',()=>{
    showGrid=!showGrid; $('gridToggle').classList.toggle('active',showGrid);
  });
  document.querySelectorAll('[data-speed]').forEach(btn=>btn.addEventListener('click',()=>setTimeScale(Number(btn.dataset.speed))));
  $('pauseBtn').addEventListener('click',togglePause);
  $('knowledgeCard').addEventListener('click',()=>cycleFact(true));
  $('cancelToolBtn').addEventListener('click',cancelTool);
  $('undoBtn').addEventListener('click',undo);
  $('alertSolarBtn').addEventListener('click',()=>{ tool='solar'; selectedId=null; updateUI(); });
  const openBriefing=()=>{ updateEnvironmentUI(computeStats()); $('briefingDialog').showModal(); };
  $('briefingBtn').addEventListener('click',openBriefing);

  $('onboardingAction').addEventListener('click',()=>{
    const btn=$('onboardingAction');
    if(btn.dataset.mode==='cancel') cancelTool();
    else if(btn.dataset.mode==='dismiss'){ onboardingDismissed=true; updateOnboarding(); }
    else if(btn.dataset.type) selectTool(btn.dataset.type);
  });
  $('onboardingDismiss').addEventListener('click',()=>{ onboardingDismissed=true; updateOnboarding(); });

  const setResourceDrawer=open=>{
    $('resourcePanel').classList.toggle('open',open);
    $('resourcePanel').setAttribute('aria-hidden',String(!open));
    $('statusToggleBtn').setAttribute('aria-expanded',String(open));
    $('drawerBackdrop').hidden=!open;
  };
  $('statusToggleBtn').addEventListener('click',()=>setResourceDrawer(!$('resourcePanel').classList.contains('open')));
  $('resourceCloseBtn').addEventListener('click',()=>setResourceDrawer(false));
  $('drawerBackdrop').addEventListener('click',()=>setResourceDrawer(false));

  $('inspectCard').addEventListener('click',e=>{
    const btn=e.target.closest('[data-action]'); if(!btn) return;
    const action=btn.dataset.action;
    if(action==='deselect'){ selectedId=null; tool=null; updateUI(); }
    if(action==='move'){ tool=tool==='move'?null:'move'; updateUI(); }
    if(action==='rotate') rotateSelected();
    if(action==='demolish') demolishSelected();
  });

  $('resetBtn').addEventListener('click',()=>$('resetDialog').showModal());
  $('confirmResetBtn').addEventListener('click',()=>{ $('resetDialog').close(); resetColony(); });
  $('renameBaseBtn').addEventListener('click',()=>{
    $('baseNameInput').value=state.baseName; $('renameDialog').showModal(); setTimeout(()=>$('baseNameInput').select(),50);
  });
  $('confirmRenameBtn').addEventListener('click',()=>{
    const name=$('baseNameInput').value.trim();
    if(!name){ showToast('基地名称不能为空','warning'); return; }
    state.baseName=name.slice(0,16); $('renameDialog').close(); updateUI(); save(); showToast('基地名称已更新','info');
  });
  $('baseNameInput').addEventListener('keydown',e=>{ if(e.key==='Enter') $('confirmRenameBtn').click(); });
  document.querySelectorAll('[data-close]').forEach(btn=>btn.addEventListener('click',()=>$(btn.dataset.close).close()));
  document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{ if(e.target===d) d.close(); }));

  document.addEventListener('keydown',e=>{
    const editing=/INPUT|TEXTAREA/.test(document.activeElement?.tagName||'');
    if(editing) return;
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z'){ e.preventDefault(); undo(); return; }
    if(e.key==='Escape'){ if($('resourcePanel').classList.contains('open')) setResourceDrawer(false); cancelTool(); selectedId=null; updateUI(); return; }
    if(/^[0-9]$/.test(e.key)){ const idx=e.key==='0'?9:Number(e.key)-1; selectTool(TYPE_KEYS[idx]); return; }
    if(e.key.toLowerCase()==='r'){ rotateSelected(); return; }
    if(e.key.toLowerCase()==='g'){ $('gridToggle').click(); return; }
    if(e.code==='Space'){ e.preventDefault(); togglePause(); return; }
    if(e.key==='['||e.key===']'){
      const i=TIME_SCALES.indexOf(state.timeScale);
      const next=clamp(i+(e.key===']'?1:-1),0,TIME_SCALES.length-1);
      setTimeScale(TIME_SCALES[next]); return;
    }
    if((e.key==='Delete'||e.key==='Backspace') && selectedId){ e.preventDefault(); demolishSelected(); }
  });

  window.addEventListener('resize',resizeCanvas);
  if(window.ResizeObserver) new ResizeObserver(resizeCanvas).observe(canvas.parentElement);

  buildToolbar();
  recomputeLevel(false);
  checkUnlocks(false);
  $('knowledgeText').textContent=MARS_FACTS[factIndex];
  updateUI();
  resizeCanvas();
  save();
  setInterval(tick,1000);
  requestAnimationFrame(draw);
})();
