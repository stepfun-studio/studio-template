import {icon} from './icons.js';
import {SHOPS} from './corner-data.js';
import {tr,EN,onLocaleChange,setLocale,translateDOM} from './corner-i18n.js';

function element(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text)e.textContent=tr(text);return e;}
function button(label,glyph,handler,className='tool-button'){
  label=tr(label);
  const b=element('button',className);b.type='button';b.setAttribute('aria-label',label);b.title=label;if(glyph)b.append(icon(glyph));b.addEventListener('click',handler);return b;
}
export function createUI(actions){
  const ui=element('main','corner-ui');ui.setAttribute('aria-label',tr('主理人小屋导览'));
  const header=element('header','corner-header'),brand=element('div','corner-brand');
  const eyebrow=element('p','eyebrow','CURATOR’S HOUSE');
  const title=element('h1','','主理人小屋'),description=element('p','corner-description','梧桐树下，旧时光与新日常。');brand.append(eyebrow,title,description);
  const tools=element('div','corner-tools');tools.setAttribute('aria-label',tr('视角与画面'));
  const weather=element('div','weather-picker');weather.setAttribute('role','group');weather.setAttribute('aria-label',tr('天气'));const weatherButtons={};
  for(const [mode,glyph,label]of [['sun','sun','晴天'],['rain','cloud-rain','雨天'],['snow','snowflake','雪天']]){const choice=button(`切换为${label}`,glyph,()=>actions.weather(mode),'weather-button');choice.append(element('span','',label));choice.setAttribute('aria-pressed',String(mode==='rain'));choice.dataset.weather=mode;weather.append(choice);weatherButtons[mode]=choice;}
  let captureState='idle',captureLocked=false;
  const timeLabel=seconds=>`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
  const tour=button('环绕街角','rotate-cw',actions.tour),capture=button('拍照或录像','camera',()=>captureState==='recording'?actions.stopRecording():toggleCapture(),'tool-button capture-trigger');
  capture.append(element('span','capture-trigger-label','拍摄'));capture.setAttribute('aria-expanded','false');capture.setAttribute('aria-controls','capture-panel');
  const language=button('切换为英文',null,()=>setLocale(EN?'zh-CN':'en'),'tool-button language-switch');
  function updateLanguage(){language.textContent=EN?'中文':'EN';const label=tr(EN?'切换为中文':'切换为英文');language.setAttribute('aria-label',label);language.title=label;language.lang=EN?'zh-CN':'en';}
  updateLanguage();onLocaleChange(()=>{translateDOM(ui);updateLanguage();});
  tour.setAttribute('aria-pressed','false');tools.append(weather,language,tour,capture);header.append(brand,tools);
  const capturePanel=element('section','capture-panel');capturePanel.id='capture-panel';capturePanel.dataset.capturePanel='';capturePanel.setAttribute('role','dialog');capturePanel.setAttribute('aria-label',tr('拍照与录像'));capturePanel.hidden=true;
  const panelHeader=element('div','capture-panel-header'),panelTitle=element('h2','','留住这一刻'),closeCapture=button('关闭拍摄面板','x',()=>hideCapture(true),'capture-close');panelHeader.append(panelTitle,closeCapture);
  const captureHint=element('p','capture-hint','3:4 竖幅 · 左下角 StepFun 标识。视频最长 60 秒，无声。');
  const choices=element('div','capture-choices'),photoChoice=button('拍照','camera',actions.photo,'capture-choice'),recordChoice=button('开始录像','video',actions.record,'capture-choice');
  photoChoice.append(element('span','','拍照'),element('small','','3:4 · PNG'));recordChoice.append(element('span','','录像'),element('small','','3:4 · 60 秒'));choices.append(photoChoice,recordChoice);
  const progress=element('p','capture-progress');progress.setAttribute('role','status');progress.hidden=true;
  const resultBox=element('div','capture-result');resultBox.hidden=true;
  const mediaPreview=element('div','capture-preview'),resultDetail=element('p','capture-result-detail'),saveCapture=element('a','capture-download');saveCapture.append(icon('download'),element('span','','下载'));saveCapture.addEventListener('click',()=>announce('已发起下载 · 请查看浏览器下载列表'));
  const again=button('重新拍摄','rotate-cw',()=>actions.resetCapture(),'capture-again');again.append(element('span','','重新拍摄'));
  resultBox.append(mediaPreview,resultDetail,saveCapture);capturePanel.append(panelHeader,captureHint,choices,progress,resultBox,again);again.hidden=true;tools.append(capturePanel);
  function showCapture(){capturePanel.hidden=false;capture.setAttribute('aria-expanded','true');}
  function hideCapture(restore=false){capturePanel.hidden=true;capture.setAttribute('aria-expanded','false');mediaPreview.querySelector('video')?.pause();if(restore&&!capture.disabled)capture.focus({preventScroll:true});}
  function toggleCapture(){if(!capturePanel.hidden){hideCapture();return;}showCapture();(captureState==='ready'?saveCapture:captureState==='error'?again:photoChoice).focus({preventScroll:true});}
  document.addEventListener('pointerdown',event=>{if(!capturePanel.hidden&&!capturePanel.contains(event.target)&&!capture.contains(event.target))hideCapture();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!capturePanel.hidden){event.preventDefault();event.stopImmediatePropagation();hideCapture(true);}},true);
  const legend=element('div','neighborhood-note');legend.append(element('span','open-dot'),document.createTextNode(tr('转过街角，遇见日常')));
  const back=button('返回街区','arrow-left',actions.exit,'back-button');back.append(document.createTextNode(tr('返回街区')));back.hidden=true;
  const helper=element('p','corner-helper','点击一家店，进去逛逛'),detail=element('p','corner-detail','拖动旋转 · 滚轮缩放');
  const nav=element('nav','shop-nav');nav.setAttribute('aria-label',tr('选择一家店，进入室内'));const tabs=[];
  for(const s of SHOPS){
    const tab=button(`进入${s.name}`,null,()=>actions.enter(s.id),'shop-tab');tab.dataset.shop=s.id;tab.style.setProperty('--shop-color',s.color);
    tab.append(element('span','shop-number',s.number),element('span','shop-name',s.short),icon('move-up-right',14));tab.setAttribute('aria-pressed','false');nav.append(tab);tabs.push(tab);
  }
  const markers=element('div','shop-markers');markers.setAttribute('aria-label',tr('场景内店铺入口'));const pins=[];
  for(const s of SHOPS){
    const pin=button(`从街角进入${s.name}`,null,()=>actions.enter(s.id),'shop-pin');pin.style.setProperty('--shop-color',s.color);pin.append(element('span','pin-number',s.number),element('span','pin-name',s.short),icon('move-up-right',13));markers.append(pin);pins.push(pin);
  }
  const pad=element('div','walk-pad');pad.setAttribute('aria-label',tr('室内行走方向'));pad.hidden=true;
  for(const [key,label,glyph]of [['forward','向前行走','arrow-up'],['left','向左行走','arrow-left'],['back','向后行走','arrow-down'],['right','向右行走','arrow-right']]){
    const b=button(label,glyph,()=>{},`walk-button walk-${key}`);b.dataset.direction=key;
    b.addEventListener('pointerdown',event=>{event.preventDefault();b.setPointerCapture(event.pointerId);actions.move(key,true);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>actions.move(key,false));
    b.addEventListener('keydown',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();actions.move(key,true);}});b.addEventListener('keyup',()=>actions.move(key,false));b.addEventListener('blur',()=>actions.move(key,false));pad.append(b);
  }
  const status=element('p','corner-toast');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
  const reticle=element('div','view-reticle');reticle.hidden=true;reticle.setAttribute('aria-hidden','true');
  const footer=element('footer','corner-footer');footer.append(helper,nav,detail);
  ui.append(header,legend,back,markers,pad,reticle,footer,status);document.body.append(ui);
  let timer;
  function announce(text,persistent=false){clearTimeout(timer);status.textContent=tr(text);status.hidden=false;if(!persistent)timer=setTimeout(()=>status.hidden=true,4500);}
  return {
    pins,weather,weatherButtons,tour,capture,announce,
    setMode(shop,transitioning=false){
      ui.classList.toggle('is-inside',Boolean(shop));ui.classList.toggle('is-transitioning',transitioning);back.hidden=!shop;pad.hidden=!shop||transitioning;reticle.hidden=!shop||transitioning;markers.hidden=Boolean(shop)||transitioning;legend.hidden=Boolean(shop);
      title.textContent=shop?shop.name:tr('主理人小屋');description.textContent=shop?shop.tag:tr('梧桐树下，旧时光与新日常。');eyebrow.textContent=shop?`CURATOR’S HOUSE / ${shop.number} — ${shop.english}`:'CURATOR’S HOUSE';
      helper.textContent=tr(shop?(transitioning?'正在穿过店门…':'慢慢走，四处看看'):'点击一家店，进去逛逛');
      detail.textContent=tr(shop?'拖动环视 · WASD / 方向键行走 · Esc 返回':'拖动旋转 · 滚轮缩放');tour.disabled=Boolean(shop)||transitioning;
      for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.shop===shop?.id));
    },
    setWeather(mode){for(const [key,b]of Object.entries(weatherButtons))b.setAttribute('aria-pressed',String(key===mode));document.body.dataset.weather=mode;ui.classList.toggle('is-night',mode==='rain');ui.classList.toggle('is-snow',mode==='snow');},
    setTour(active,reduced){tour.setAttribute('aria-pressed',String(active));tour.replaceChildren(icon(active?'pause':'rotate-cw'));const label=tr(reduced?'切换45度视角':active?'停止环绕':'环绕街角');tour.setAttribute('aria-label',label);tour.title=label;},
    setCaptureState({state,elapsed,supported,error}){
      const changed=captureState!==state;captureState=state;
      const pending=['photo','starting','processing'].includes(state),recording=state==='recording';
      capture.disabled=(captureLocked&&state!=='ready')||pending;capture.setAttribute('aria-busy',String(pending));capture.classList.toggle('is-recording',recording);capture.dataset.state=state;
      capture.setAttribute('aria-label',tr(recording?'停止录像并预览':pending?'正在生成拍摄文件':'拍照或录像'));capture.title=capture.getAttribute('aria-label');
      capture.replaceChildren(icon(recording?'square':'camera'),element('span','capture-trigger-label',recording?timeLabel(elapsed):'拍摄'));
      captureHint.textContent=tr(supported?'3:4 竖幅 · 左下角 StepFun 标识。视频最长 60 秒，无声。':'可拍摄带 StepFun 标识的 3:4 照片；录像请使用最新版 Chrome、Edge 或 Safari。');
      recordChoice.disabled=!supported||pending||captureLocked;recordChoice.title=tr(supported?'开始录像':'此浏览器暂不支持录像');photoChoice.disabled=pending||captureLocked;
      choices.hidden=state!=='idle';resultBox.hidden=state!=='ready';again.hidden=!['ready','error'].includes(state);again.disabled=captureLocked;
      progress.hidden=!pending&&state!=='error';progress.textContent=tr(state==='photo'?'正在拍照…':state==='starting'?'正在准备录像…':state==='processing'?'正在生成视频…':error||'');
      panelTitle.textContent=tr(state==='ready'?'这一刻，留住了':state==='error'?'再试一次':'留住这一刻');
      if(changed&&state==='recording'){hideCapture();capture.focus({preventScroll:true});announce('正在录像 · 再按一次停止，可继续转动、换天气和进店。');}
      if(changed&&['ready','error'].includes(state)){showCapture();(state==='ready'?saveCapture:again).focus({preventScroll:true});}
      if(state==='idle'){mediaPreview.querySelector('video')?.pause();mediaPreview.replaceChildren();saveCapture.removeAttribute('href');saveCapture.removeAttribute('download');if(changed)photoChoice.focus({preventScroll:true});}
    },
    showCaptureResult(result){
      mediaPreview.querySelector('video')?.pause();
      const preview=element(result.kind==='video'?'video':'img');preview.src=result.url;
      if(result.kind==='video'){preview.controls=true;preview.playsInline=true;preview.muted=true;preview.preload='metadata';preview.setAttribute('aria-label',tr('刚录制的街角视频'));}
      else preview.alt=tr('刚拍下的街角照片');
      mediaPreview.replaceChildren(preview);
      resultDetail.textContent=`${result.format} · ${result.width} × ${result.height}${result.kind==='video'?` · ${timeLabel(result.seconds)}`:''} · ${(result.size/1024/1024).toFixed(1)} MB`;
      saveCapture.href=result.url;saveCapture.download=result.name;saveCapture.replaceChildren(icon('download'),element('span','',`下载${result.kind==='video'?'视频':'照片'} · ${result.format}`));
    },
    disable(){captureLocked=true;ui.querySelectorAll('button').forEach(b=>b.disabled=true);capture.disabled=captureState!=='ready';closeCapture.disabled=false;}
  };
}
