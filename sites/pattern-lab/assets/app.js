/* Application state, UI binding, rendering, library and PNG export. */
(function () {
  'use strict';
  const root = window.PatternLab = window.PatternLab || {};
  const { $, $$, clamp, fmt, repeat, linePath, shapePath, polarXY, reducedMotion } = root.utils;
  const { PALETTES, COMPOSITIONS, HIERARCHY_OPTIONS, PATTERNS, DEFAULT_STATE } = root.config;
  const {
    lotusPetalD, lotusPetalDetail, cloudCluster, ruyiCloudCurlsD,
    continuousMeanderD, waveRingD, waveScrollD, baoxiangPetalD,
    baoxiangPetalDetail, vineRingD, leafD, scrollingLotusFlower,
    wanziMotifD, hexagonD, ruyiCloudD, pomegranateBodyD, bananaLeafD,
    chrysanthemumPetalD
  } = root.motifs;
  const { composedLayers, buildGuides } = root.compositions;
      let state = { ...DEFAULT_STATE, center: { ...DEFAULT_STATE.center } };
      let generation = 1;
      let toastTimer = 0;
      let exportBusy = false;

      const svg = $('#artwork');
      const artboard = $('#artboard');
      const patternRoot = $('#patternRoot');
      const patternBody = $('#patternBody');
      const guideLayer = $('#guideLayer');
      const centerMarker = $('#centerMarker');
      const paperBg = $('#paperBg');
      const gridDot = $('#gridDot');
      const liveRegion = $('#liveRegion');
      const toast = $('#toast');

      function renderPattern(animate=false) {
        const palette=PALETTES[state.palette];
        const spacingFactor=.88+state.spacing/100*.12;
        const safeRadius=Math.min(318,300*state.scale/100*spacingFactor+14);
        state.center.x=clamp(state.center.x,safeRadius,800-safeRadius);
        state.center.y=clamp(state.center.y,safeRadius,720-safeRadius);
        const layers=composedLayers(state.type,state,palette);
        const strokeScale=state.lineWeight/5;
        const scaledLayers=layers.map(layer=>layer.replace(/stroke-width="([\d.]+)"/g,(match,width)=>`stroke-width="${fmt(Number(width)*strokeScale)}"`));
        const stitchedLayers=state.stitch?scaledLayers.map(layer=>layer.replace(/<(path|circle|rect|ellipse)\b(?![^>]*stroke-dasharray)/g,'<$1 stroke-dasharray="3.2 2.2"')):scaledLayers;
        const duration=clamp(220+state.complexity*28,220,380);
        paperBg.setAttribute('fill',palette.paper);
        gridDot.setAttribute('fill',palette.soft);
        $('#fabricTexture').setAttribute('opacity',state.stitch?'.55':'0');
        $('#fabricWeaveLine').setAttribute('stroke',palette.soft);
        guideLayer.innerHTML=buildGuides(state,palette);
        patternRoot.setAttribute('transform',`translate(${fmt(state.center.x)} ${fmt(state.center.y)})`);
        $('#patternBody').setAttribute('transform',`rotate(${fmt(state.angle)}) scale(${fmt(state.scale/100)})`);
        svg.classList.remove('is-growing');
        patternBody.innerHTML=stitchedLayers.map((layer,index)=>`<g class="pattern-layer" style="--layer-duration:${duration}ms;--layer-delay:${index*58}ms">${layer}</g>`).join('');
        if(animate&&!reducedMotion.matches){ void svg.getBoundingClientRect(); svg.classList.add('is-growing'); }
        const pattern=PATTERNS[state.type];
        $('#artTitle').textContent=`${pattern.name}生成画布`;
        $('#artDesc').textContent=`一幅采用${COMPOSITIONS[state.composition].name}构成的${pattern.name}，当前${state.symmetry}向对称、复杂程度${state.complexity}级。点击、拖动或使用方向键可以移动纹样中心，滚轮可以缩放。`;
      }
      function updateRange(input) {
        const min=Number(input.min), max=Number(input.max), value=Number(input.value);
        input.style.setProperty('--progress',`${(value-min)/(max-min)*100}%`);
      }
      function updateCompositionUI() {
        const config=COMPOSITIONS[state.composition];
        $('#compositionOutput').textContent=config.name;
        $('#compositionDesc').textContent=config.desc;
        $('#compositionTag').textContent=config.tag;
        $$('.composition-button').forEach(button=>{
          const active=button.dataset.composition===state.composition;
          button.classList.toggle('is-active',active); button.setAttribute('aria-pressed',String(active));
        });
        $$('.composition-param').forEach(block=>{
          const modes=block.dataset.paramFor.split(' ');
          block.hidden=!modes.includes(state.composition);
        });
        $('#countRange').value=state.count; $('#countOutput').textContent=String(state.count).padStart(2,'0');
        $('#ringsRange').value=state.rings; $('#ringsOutput').textContent=String(state.rings).padStart(2,'0');
        $('#fitMarginRange').value=state.fitMargin; $('#fitMarginOutput').textContent=`${state.fitMargin}%`;
        $('#overlapLayersRange').value=state.overlapLayers; $('#overlapLayersOutput').textContent=String(state.overlapLayers).padStart(2,'0');
        $('#overlapRange').value=state.overlap; $('#overlapOutput').textContent=`${state.overlap}%`;
        $('#contrastRange').value=state.contrast; $('#contrastOutput').textContent=`${state.contrast}%`;
        $('#gradientRange').value=state.gradient; $('#gradientOutput').textContent=`${state.gradient}%`;
        const shapeNames={circle:'圆形',square:'方形',diamond:'菱形',fan:'扇形'};
        $('#fitShapeOutput').textContent=shapeNames[state.fitShape];
        $$('.shape-button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.shape===state.fitShape)));
        $('#auxiliarySelect').value=state.auxiliary; $('#borderSelect').value=state.border;
        $('#accentSelect').value=state.accent; $('#backgroundSelect').value=state.background;
      }
      function updateUI() {
        const palette=PALETTES[state.palette], pattern=PATTERNS[state.type], composition=COMPOSITIONS[state.composition];
        document.documentElement.style.setProperty('--current-ink',palette.ink);
        document.documentElement.style.setProperty('--current-paper',palette.paper);
        $$('#cloud-unit path').forEach(element=>{if(element.getAttribute('fill')!=='none') element.setAttribute('fill',palette.ink);element.setAttribute('stroke',palette.ink);});
        $$('#cloud-unit circle').forEach(element=>element.setAttribute('fill',palette.ink));
        const cloudConnector=$('#cloudBorderPattern > path'); if(cloudConnector) cloudConnector.setAttribute('stroke',palette.ink);
        artboard.style.backgroundColor=palette.paper;
        $$('.pattern-option').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.pattern===state.type)));
        $$('.symmetry-button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.symmetry)===state.symmetry)));
        $$('.palette-button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.palette===state.palette)));
        updateCompositionUI();
        $('#symmetryOutput').textContent=`${state.symmetry} 向`;
        $('#angleRange').value=state.angle; $('#angleOutput').textContent=`${state.angle}°`;
        $('#complexityRange').value=state.complexity; $('#complexityOutput').textContent=`${String(state.complexity).padStart(2,'0')} 级`;
        $('#scaleRange').value=state.scale; $('#scaleOutput').textContent=`${state.scale}%`;
        $('#spacingRange').value=state.spacing; $('#spacingOutput').textContent=`${state.spacing}%`;
        $('#lineWeightRange').value=state.lineWeight; $('#lineWeightOutput').textContent=String(state.lineWeight).padStart(2,'0');
        $('#densityRange').value=state.density; $('#densityOutput').textContent=String(state.density).padStart(2,'0');
        $('#paletteOutput').textContent=palette.name;
        $('#stitchToggle').checked=Boolean(state.stitch);
        $$('input[type="range"]').forEach(updateRange);
        $('#compositionMeta').textContent=`${composition.name} · ${state.symmetry} 向 · ${state.angle}°`;
        $('#artifactIndex').textContent=pattern.index;
        $('#artifactName').textContent=pattern.name;
        $('#artifactEn').textContent=pattern.en;
        $('#artifactDesc').textContent=pattern.desc;
        $('#structureTags').innerHTML=`<span>母题 · ${pattern.unit}</span><span>构成 · ${composition.name}</span><span>骨式 · ${pattern.skeleton}</span><span>组织 · ${pattern.organization}</span><span>对称 · ${state.symmetry} 向</span><span>配色 · ${palette.name}</span>`;
        $('#editionNumber').textContent=`NO. ${String(generation).padStart(4,'0')}`;
        $('#seedLabel').textContent=`SEED ${(state.seed>>>0).toString(16).toUpperCase().padStart(4,'0').slice(-4)}`;
      }
      function commit({animate=false}={}) {
        updateUI();
        renderPattern(animate);
      }
      function announce(message) { liveRegion.textContent=''; window.setTimeout(()=>{liveRegion.textContent=message;},20); }
      function showToast(message) {
        window.clearTimeout(toastTimer); toast.textContent=message; toast.classList.add('is-visible');
        toastTimer=window.setTimeout(()=>toast.classList.remove('is-visible'),2200);
      }
      function randomSeed() {
        if(window.crypto&&typeof window.crypto.getRandomValues==='function'){
          const values=new Uint32Array(1); window.crypto.getRandomValues(values); return values[0]||1;
        }
        return Math.floor(Math.random()*0xFFFFFFFF)||1;
      }
      function stateForPattern(type, seed = 2472) {
        return { type, angle: 0, seed, ...PATTERNS[type].preset, center: { x: 400, y: 360 } };
      }
      function randomGenerate() {
        state.seed=randomSeed();
        generation+=1;
        commit({animate:true});
        showToast(`新纹样已生成 · NO. ${String(generation).padStart(4,'0')}`);
        announce(`${PATTERNS[state.type].name}，${COMPOSITIONS[state.composition].name}构成，${state.symmetry}向对称，生成编号${generation}，当前参数已保留`);
      }
      function resetAll() {
        const currentType=state.type;
        state=stateForPattern(currentType);
        generation=1;
        artboard.classList.remove('has-interacted');
        commit({animate:true});
        showToast(`已恢复${PATTERNS[currentType].name}默认参数`);
        announce(`已恢复${PATTERNS[currentType].name}的默认参数、位置与配色`);
      }
      function clientToSvg(clientX,clientY) {
        const matrix=svg.getScreenCTM(); if(!matrix) return null;
        const point=svg.createSVGPoint(); point.x=clientX; point.y=clientY;
        return point.matrixTransform(matrix.inverse());
      }
      function moveCenter(x,y,animateMarker=true) {
        const spacingFactor=.88+state.spacing/100*.12;
        const safeRadius=Math.min(318,300*state.scale/100*spacingFactor+14);
        state.center.x=clamp(x,safeRadius,800-safeRadius);
        state.center.y=clamp(y,safeRadius,720-safeRadius);
        renderPattern(false);
        centerMarker.setAttribute('transform',`translate(${fmt(state.center.x)} ${fmt(state.center.y)})`);
        artboard.classList.add('has-interacted');
        if(animateMarker&&!reducedMotion.matches&&typeof centerMarker.animate==='function'){
          centerMarker.animate([
            {opacity:0,transform:`translate(${state.center.x}px, ${state.center.y}px) scale(0.55)`},
            {opacity:.9,offset:.25,transform:`translate(${state.center.x}px, ${state.center.y}px) scale(1)`},
            {opacity:0,transform:`translate(${state.center.x}px, ${state.center.y}px) scale(1.35)`}
          ],{duration:680,easing:'cubic-bezier(0.2, 0.7, 0.2, 1)'});
        }
      }
      function renderThumbnails() {
        const builders={
          lotus:()=>`<g>${repeat(8,()=>shapePath(lotusPetalD(18,88,19),'none','currentColor',3.6))}${repeat(8,()=>shapePath(lotusPetalD(55,72,8),'none','currentColor',2.6),22.5)}<circle r="15" fill="none" stroke="currentColor" stroke-width="3.6"/><circle r="5" fill="currentColor"/></g>`,
          cloud:()=>`<g>${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -66)">${cloudCluster({paper:'none',accent:'currentColor',ink:'currentColor'},.36,i%2?-1:1,'currentColor',false)}</g></g>`)}${repeat(8,i=>`<g transform="rotate(${i*45+22.5})"><g transform="translate(0 -30) scale(.12)">${linePath(ruyiCloudCurlsD(),'currentColor',4,'vector-effect="non-scaling-stroke"')}</g></g>`)}<circle r="10" fill="none" stroke="currentColor" stroke-width="3.6"/></g>`,
          meander:()=>`<g>${linePath(continuousMeanderD(28,58,8),'currentColor',3.6,'style="stroke-linejoin:miter"')}${linePath(continuousMeanderD(68,94,8,22.5),'currentColor',3.2,'style="stroke-linejoin:miter"')}<rect x="-17" y="-17" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3.6"/><rect x="-6" y="-6" width="12" height="12" fill="currentColor"/></g>`,
          wave:()=>`<g>${linePath(waveRingD(48,12,8),'currentColor',3.6)}${linePath(waveRingD(78,11,8,22.5),'currentColor',3.2)}${repeat(8,i=>`<g transform="rotate(${i*45+22.5})"><g transform="translate(0 -54)">${linePath(waveScrollD(13),'currentColor',2.6)}</g></g>`)}<circle r="12" fill="none" stroke="currentColor" stroke-width="3.6"/></g>`,
          baoxiang:()=>`<g>${repeat(8,()=>shapePath(baoxiangPetalD(18,88,20),'none','currentColor',3.5))}${repeat(8,()=>shapePath(baoxiangPetalD(52,70,8),'none','currentColor',2.5),22.5)}${repeat(16,i=>`<circle cx="0" cy="-97" r="${i%2?1.4:2.2}" fill="currentColor"/>`)}<circle r="15" fill="none" stroke="currentColor" stroke-width="3.5"/><circle r="5" fill="currentColor"/></g>`,
          scrollLotus:()=>`<g>${linePath(vineRingD(64,12,6),'currentColor',3.4)}${repeat(6,i=>`<g transform="rotate(${i*60+30})"><g transform="translate(0 -64) scale(.52)">${repeat(5,()=>shapePath(lotusPetalD(3,29,8),'none','currentColor',3.4))}<circle r="4" fill="currentColor"/></g></g>`)}${repeat(12,i=>`<g transform="rotate(${i*30+15})"><g transform="translate(0 -64) rotate(${i%2?52:-52}) scale(.55)">${shapePath(leafD(30,9),'none','currentColor',2.8)}</g></g>`)}<circle r="13" fill="none" stroke="currentColor" stroke-width="3.4"/></g>`,
          wanzi:()=>`<g>${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -66)">${linePath(wanziMotifD(40),'currentColor',3.5,'style="stroke-linejoin:miter"')}</g></g>`)}${linePath(wanziMotifD(34),'currentColor',3.5,'style="stroke-linejoin:miter"')}<rect x="-5" y="-5" width="10" height="10" fill="currentColor"/></g>`,
          guibei:()=>`<g>${linePath(hexagonD(92),'currentColor',3.2)}${linePath(hexagonD(62),'currentColor',2.8)}${repeat(6,i=>linePath(`M${polarXY(20,i*60)}L${polarXY(92,i*60)}`,'currentColor',2.4))}${repeat(6,i=>`<g transform="rotate(${i*60+30})"><g transform="translate(0 -77)">${linePath(hexagonD(15),'currentColor',2.4)}</g></g>`)}${linePath(hexagonD(16),'currentColor',3)}</g>`,
          ruyi:()=>`<g>${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -67) scale(.32)">${shapePath(ruyiCloudD(),'none','currentColor',4,'vector-effect="non-scaling-stroke"')}${linePath('M-11 14L-7 48Q0 58 7 48L11 14','currentColor',4,'vector-effect="non-scaling-stroke"')}</g></g>`)}<circle r="16" fill="none" stroke="currentColor" stroke-width="3.5"/><circle r="5" fill="currentColor"/></g>`,
          pomegranate:()=>`<g><g transform="scale(.9)">${shapePath(pomegranateBodyD(100),'none','currentColor',4)}${repeat(7,i=>`<circle cx="0" cy="${-36+i*11}" r="3.3" fill="currentColor"/>`)}</g>${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -79) rotate(${i%2?48:-48}) scale(.52)">${shapePath(leafD(40,12),'none','currentColor',3)}</g></g>`)}</g>`,
          banana:()=>`<g>${repeat(12,i=>`<g transform="rotate(${i*30})">${shapePath(bananaLeafD(92,18),'none','currentColor',3.2)}${linePath('M0 -4V-84','currentColor',2.4)}</g>`)}<circle r="12" fill="none" stroke="currentColor" stroke-width="3.2"/></g>`,
          chrysanthemum:()=>`<g>${repeat(16,()=>shapePath(chrysanthemumPetalD(14,91,8,1),'none','currentColor',3.1))}${repeat(8,()=>shapePath(chrysanthemumPetalD(45,78,12,-1),'none','currentColor',2.6),22.5)}<circle r="13" fill="none" stroke="currentColor" stroke-width="3.2"/><circle r="4" fill="currentColor"/></g>`,
          cloudLotus:()=>`<g>${linePath(vineRingD(64,10,8,0),'currentColor',3.2)}${repeat(8,i=>`<g transform="rotate(${i*45+22.5})"><g transform="translate(0 -64) scale(.45)">${repeat(5,()=>shapePath(lotusPetalD(3,29,8),'none','currentColor',3.2))}<circle r="4" fill="currentColor"/></g></g>`)}${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -64) scale(.2)">${linePath(ruyiCloudCurlsD(),'currentColor',4,'vector-effect="non-scaling-stroke"')}</g></g>`)}<circle r="14" fill="none" stroke="currentColor" stroke-width="3.2"/></g>`,
          ruyiMeander:()=>`<g>${linePath(continuousMeanderD(30,62,8),'currentColor',3.4,'style="stroke-linejoin:miter"')}${linePath(continuousMeanderD(72,96,8,22.5),'currentColor',3.1,'style="stroke-linejoin:miter"')}${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -82) scale(.18)">${shapePath(ruyiCloudD(),'none','currentColor',4,'vector-effect="non-scaling-stroke"')}</g></g>`)}<rect x="-12" y="-12" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3.2"/></g>`,
          cloudWave:()=>`<g>${linePath(waveRingD(48,12,8),'currentColor',3.5)}${linePath(waveRingD(80,12,8,22.5),'currentColor',3.1)}${repeat(8,i=>`<g transform="rotate(${i*45+22.5})"><g transform="translate(0 -82) scale(.18)">${shapePath(ruyiCloudD(),'none','currentColor',4,'vector-effect="non-scaling-stroke"')}</g></g>`)}<circle r="12" fill="none" stroke="currentColor" stroke-width="3.4"/></g>`,
          lotusWanzi:()=>`<g>${repeat(8,()=>shapePath(lotusPetalD(18,66,14),'none','currentColor',3.2))}${linePath(continuousMeanderD(72,94,8,22.5),'currentColor',3.1,'style="stroke-linejoin:miter"')}${repeat(8,i=>`<g transform="rotate(${i*45})"><g transform="translate(0 -83)">${linePath(wanziMotifD(19),'currentColor',2.7,'style="stroke-linejoin:miter"')}</g></g>`)}<circle r="12" fill="none" stroke="currentColor" stroke-width="3.2"/></g>`
        };
        $$('[data-thumb]').forEach(element=>{element.innerHTML=`<svg viewBox="-112 -112 224 224" aria-hidden="true">${builders[element.dataset.thumb]()}</svg>`;});
      }

      function renderLibrary() {
        const grid=$('#libraryGrid');
        grid.innerHTML=Object.entries(PATTERNS).map(([type,pattern])=>`
          <article class="library-card ${pattern.category==='crossover'?'is-crossover':''}">
            <div class="library-card-head">
              <div><span class="library-card-index">${pattern.index}</span><h3>${pattern.name}</h3><span class="library-category">${pattern.category==='crossover'?'交叉设计':'传统纹样'}</span></div>
              <span class="library-card-en">${pattern.en}</span>
            </div>
            <div class="library-preview" data-thumb="${type}" aria-hidden="true"></div>
            <div class="library-reference">${pattern.reference}</div>
            <p class="library-principle">${pattern.principle}</p>
            <div class="library-tags"><span>${pattern.unit}</span><span>${COMPOSITIONS[pattern.preset.composition].name}</span><span>${pattern.skeleton}</span><span>${pattern.organization}</span></div>
            <button class="library-apply" type="button" data-inspiration="${type}">应用此范式</button>
          </article>`).join('');
        renderThumbnails();
      }
      function applyPatternFilter(filter='all') {
        const list=$('.pattern-list');
        list.scrollTop=0;
        $$('.filter-button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.filter===filter)));
        $$('.pattern-option').forEach(button=>{
          const category=PATTERNS[button.dataset.pattern].category;
          button.hidden=filter!=='all'&&category!==filter;
        });
      }
      function openLibrary() {
        const dialog=$('#inspirationDialog');
        if(typeof dialog.showModal==='function') dialog.showModal(); else dialog.setAttribute('open','');
        document.body.style.overflow='hidden';
      }
      function closeLibrary() {
        const dialog=$('#inspirationDialog');
        if(typeof dialog.close==='function') dialog.close(); else dialog.removeAttribute('open');
        document.body.style.overflow='';
      }
      function openAbout() {
        const dialog=$('#aboutDialog');
        if(typeof dialog.showModal==='function') dialog.showModal(); else dialog.setAttribute('open','');
        document.body.style.overflow='hidden';
      }
      function closeAbout() {
        const dialog=$('#aboutDialog');
        if(typeof dialog.close==='function') dialog.close(); else dialog.removeAttribute('open');
        document.body.style.overflow='';
      }
      function applyInspiration(type) {
        const pattern=PATTERNS[type]; if(!pattern) return;
        state=stateForPattern(type,state.seed);
        generation+=1;
        commit({animate:true});
        closeLibrary();
        showToast(`已应用「${pattern.reference}」范式`);
        announce(`已应用${pattern.name}范式，${state.symmetry}向对称，复杂程度${state.complexity}级`);
      }

      async function exportPNG() {
        if(exportBusy) return;
        const button=$('#exportButton'), label=$('#exportLabel');
        exportBusy=true; button.disabled=true; label.textContent='正在导出…';
        let objectUrl='';
        try {
          const clone=svg.cloneNode(true);
          clone.removeAttribute('class'); clone.removeAttribute('tabindex'); clone.removeAttribute('role'); clone.removeAttribute('aria-labelledby');
          clone.setAttribute('width','2400'); clone.setAttribute('height','2160'); clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
          clone.querySelector('#centerMarker')?.remove();
          clone.querySelectorAll('.pattern-layer').forEach(layer=>{layer.removeAttribute('class');layer.removeAttribute('style');});
          const serialized=new XMLSerializer().serializeToString(clone);
          const svgBlob=new Blob([serialized],{type:'image/svg+xml;charset=utf-8'});
          objectUrl=URL.createObjectURL(svgBlob);
          const image=new Image();
          await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=objectUrl;});
          const canvas=document.createElement('canvas'); canvas.width=2400; canvas.height=2160;
          const context=canvas.getContext('2d'); if(!context) throw new Error('Canvas unavailable');
          context.fillStyle=PALETTES[state.palette].paper; context.fillRect(0,0,canvas.width,canvas.height);
          context.drawImage(image,0,0,canvas.width,canvas.height);
          const pngBlob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png')); if(!pngBlob) throw new Error('PNG encoding failed');
          const pngUrl=URL.createObjectURL(pngBlob), link=document.createElement('a'), pattern=PATTERNS[state.type];
          link.href=pngUrl; link.download=`纹样实验室_${pattern.name}_${COMPOSITIONS[state.composition].name}_NO${String(generation).padStart(4,'0')}.png`;
          document.body.appendChild(link); link.click(); link.remove();
          window.setTimeout(()=>URL.revokeObjectURL(pngUrl),1500);
          showToast('PNG 已导出 · 2400 × 2160'); announce('高清 PNG 图片已导出，尺寸为 2400 乘 2160 像素');
        } catch(error) {
          showToast('导出未完成，请重试'); announce('图片导出失败，请重试');
        } finally {
          if(objectUrl) URL.revokeObjectURL(objectUrl);
          exportBusy=false; button.disabled=false; label.textContent='下载 PNG';
        }
      }

      function switchTab(tab) {
        $$('.control-tab').forEach(button=>{
          const active=button.dataset.tab===tab;
          button.classList.toggle('is-active',active); button.setAttribute('aria-selected',String(active));
        });
        $$('.tab-panel').forEach(panel=>{panel.hidden=panel.dataset.panel!==tab;});
      }
      function bindEvents() {
        $$('.filter-button').forEach(button=>button.addEventListener('click',()=>applyPatternFilter(button.dataset.filter)));
        $$('.pattern-option').forEach(button=>button.addEventListener('click',()=>{
          const next=button.dataset.pattern; if(next===state.type) return;
          state=stateForPattern(next,state.seed); generation+=1; commit({animate:true});
          showToast(`${PATTERNS[next].name} · ${PATTERNS[next].phrase}`); announce(`已切换为${PATTERNS[next].name}，并应用默认参数`);
        }));
        $('#libraryButton').addEventListener('click',openLibrary);
        $('#closeLibrary').addEventListener('click',closeLibrary);
        $('#aboutButton').addEventListener('click',openAbout);
        $('#closeAbout').addEventListener('click',closeAbout);
        $('#headerReset').addEventListener('click',resetAll);
        $('#aboutDialog').addEventListener('click',event=>{if(event.target===$('#aboutDialog')) closeAbout();});
        $('#aboutDialog').addEventListener('close',()=>{document.body.style.overflow='';});
        $('#libraryGrid').addEventListener('click',event=>{
          const button=event.target.closest('[data-inspiration]');
          if(button) applyInspiration(button.dataset.inspiration);
        });
        $('#inspirationDialog').addEventListener('click',event=>{
          if(event.target===$('#inspirationDialog')) closeLibrary();
        });
        $('#inspirationDialog').addEventListener('close',()=>{document.body.style.overflow='';});
        $$('.control-tab').forEach(button=>button.addEventListener('click',()=>switchTab(button.dataset.tab)));
        $$('[data-jump-tab]').forEach(button=>button.addEventListener('click',()=>switchTab(button.dataset.jumpTab)));
        $$('.composition-button').forEach(button=>button.addEventListener('click',()=>{
          state.composition=button.dataset.composition; commit({animate:true}); announce(`构成方式已切换为${COMPOSITIONS[state.composition].name}`);
        }));
        $$('.shape-button').forEach(button=>button.addEventListener('click',()=>{
          state.fitShape=button.dataset.shape; commit({animate:false}); announce(`适合轮廓已切换为${$('#fitShapeOutput').textContent}`);
        }));
        [['#auxiliarySelect','auxiliary'],['#borderSelect','border'],['#accentSelect','accent'],['#backgroundSelect','background']].forEach(([selector,key])=>{
          $(selector).addEventListener('change',event=>{state[key]=event.target.value;commit({animate:false});announce(`组合层级已更新：${HIERARCHY_OPTIONS[key].label}`);});
        });
        $$('.symmetry-button').forEach(button=>button.addEventListener('click',()=>{
          state.symmetry=Number(button.dataset.symmetry); commit({animate:false}); announce(`对称数量已调整为${state.symmetry}向`);
        }));
        $$('.palette-button').forEach(button=>button.addEventListener('click',()=>{
          state.palette=button.dataset.palette; commit({animate:false}); announce(`配色已切换为${PALETTES[state.palette].name}`);
        }));
        $('#stitchToggle').addEventListener('change',event=>{
          state.stitch=event.target.checked; commit({animate:false}); announce(state.stitch?'已启用绣线缝迹质感':'已关闭绣线缝迹质感');
        });
        [['#angleRange','angle'],['#complexityRange','complexity'],['#scaleRange','scale'],['#spacingRange','spacing'],['#lineWeightRange','lineWeight'],['#densityRange','density'],['#countRange','count'],['#ringsRange','rings'],['#fitMarginRange','fitMargin'],['#overlapLayersRange','overlapLayers'],['#overlapRange','overlap'],['#contrastRange','contrast'],['#gradientRange','gradient']].forEach(([selector,key])=>{
          $(selector).addEventListener('input',event=>{state[key]=Number(event.target.value);commit({animate:false});});
        });
        $('#randomButton').addEventListener('click',randomGenerate);
        $('#resetButton').addEventListener('click',resetAll);
        $('#exportButton').addEventListener('click',exportPNG);
        let drag=null, dragFrame=0, pendingPoint=null;
        const flushDrag=()=>{
          dragFrame=0;
          if(!drag||!pendingPoint) return;
          moveCenter(pendingPoint.x,pendingPoint.y,false);
          pendingPoint=null;
        };
        svg.addEventListener('pointerdown',event=>{
          if(event.button!==0) return;
          drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,moved:false};
          svg.classList.add('is-dragging');
          if(typeof svg.setPointerCapture==='function') svg.setPointerCapture(event.pointerId);
        });
        svg.addEventListener('pointermove',event=>{
          if(!drag||event.pointerId!==drag.id) return;
          if(Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>3) drag.moved=true;
          if(!drag.moved) return;
          pendingPoint=clientToSvg(event.clientX,event.clientY);
          if(!dragFrame) dragFrame=requestAnimationFrame(flushDrag);
        });
        const finishDrag=event=>{
          if(!drag||event.pointerId!==drag.id) return;
          if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0;flushDrag();}
          if(!drag.moved){const point=clientToSvg(event.clientX,event.clientY);if(point) moveCenter(point.x,point.y);}
          if(typeof svg.releasePointerCapture==='function'&&svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
          drag=null;pendingPoint=null;svg.classList.remove('is-dragging');
        };
        svg.addEventListener('pointerup',finishDrag);
        svg.addEventListener('pointercancel',event=>{
          if(dragFrame){cancelAnimationFrame(dragFrame);dragFrame=0;}
          drag=null;pendingPoint=null;svg.classList.remove('is-dragging');
        });
        svg.addEventListener('wheel',event=>{
          event.preventDefault();
          state.scale=clamp(state.scale+(event.deltaY<0?2:-2),50,150);
          commit({animate:false});
        },{passive:false});
        svg.addEventListener('keydown',event=>{
          const step=event.shiftKey?24:10; let x=state.center.x,y=state.center.y;
          if(event.key==='ArrowLeft') x-=step; else if(event.key==='ArrowRight') x+=step;
          else if(event.key==='ArrowUp') y-=step; else if(event.key==='ArrowDown') y+=step; else return;
          event.preventDefault(); moveCenter(x,y); announce(`纹样中心位置 ${Math.round(state.center.x)}, ${Math.round(state.center.y)}`);
        });
        document.addEventListener('keydown',event=>{
          if(event.ctrlKey||event.metaKey||event.altKey) return;
          const target=event.target;
          if(target instanceof HTMLElement&&(target.matches('input, textarea, select, button')||target.isContentEditable)) return;
          if(event.key.toLowerCase()==='r'){event.preventDefault();randomGenerate();}
          else if(event.key==='0'){event.preventDefault();resetAll();}
        });
        const motionChange=()=>{if(reducedMotion.matches) svg.classList.remove('is-growing');};
        if(typeof reducedMotion.addEventListener==='function') reducedMotion.addEventListener('change',motionChange);
        else if(typeof reducedMotion.addListener==='function') reducedMotion.addListener(motionChange);
      }

      renderLibrary();
      bindEvents();
      updateUI();
      renderPattern(true);
})();
