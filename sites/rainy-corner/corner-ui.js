import {icon} from './icons.js';
import {SHOPS} from './corner-data.js';

function element(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text)e.textContent=text;return e;}
function button(label,glyph,handler,className='tool-button'){
  const b=element('button',className);b.type='button';b.setAttribute('aria-label',label);b.title=label;if(glyph)b.append(icon(glyph));b.addEventListener('click',handler);return b;
}
export function createUI(actions){
  const ui=element('main','corner-ui');ui.setAttribute('aria-label','听雨街角导览');
  const header=element('header','corner-header'),brand=element('div','corner-brand');
  const eyebrow=element('p','eyebrow','TINGYU / NANSHAN NOTES');
  const title=element('h1','','听雨街角'),description=element('p','corner-description','梧桐树下，旧时光与新日常。');brand.append(eyebrow,title,description);
  const tools=element('div','corner-tools');tools.setAttribute('aria-label','视角与画面');
  const weather=element('div','weather-picker');weather.setAttribute('role','group');weather.setAttribute('aria-label','天气');const weatherButtons={};
  for(const [mode,glyph,label]of [['sun','sun','晴天'],['rain','cloud-rain','雨天'],['snow','snowflake','雪天']]){const choice=button(`切换为${label}`,glyph,()=>actions.weather(mode),'weather-button');choice.append(element('span','',label));choice.setAttribute('aria-pressed',String(mode==='rain'));choice.dataset.weather=mode;weather.append(choice);weatherButtons[mode]=choice;}
  const tour=button('环绕街角','rotate-cw',actions.tour),capture=button('保存当前画面','image-down',actions.capture);
  tour.setAttribute('aria-pressed','false');tools.append(weather,tour,capture);header.append(brand,tools);
  const legend=element('div','neighborhood-note');legend.append(element('span','open-dot'),document.createTextNode('转过街角，遇见日常'));
  const back=button('返回街区','arrow-left',actions.exit,'back-button');back.append(document.createTextNode('返回街区'));back.hidden=true;
  const helper=element('p','corner-helper','点击一家店，进去逛逛'),detail=element('p','corner-detail','拖动旋转 · 滚轮缩放');
  const nav=element('nav','shop-nav');nav.setAttribute('aria-label','选择一家店，进入室内');const tabs=[];
  for(const s of SHOPS){
    const tab=button(`进入${s.name}`,null,()=>actions.enter(s.id),'shop-tab');tab.dataset.shop=s.id;tab.style.setProperty('--shop-color',s.color);
    tab.append(element('span','shop-number',s.number),element('span','shop-name',s.short),icon('move-up-right',14));tab.setAttribute('aria-pressed','false');nav.append(tab);tabs.push(tab);
  }
  const markers=element('div','shop-markers');markers.setAttribute('aria-label','场景内店铺入口');const pins=[];
  for(const s of SHOPS){
    const pin=button(`从街角进入${s.name}`,null,()=>actions.enter(s.id),'shop-pin');pin.style.setProperty('--shop-color',s.color);pin.append(element('span','pin-number',s.number),element('span','pin-name',s.short),icon('move-up-right',13));markers.append(pin);pins.push(pin);
  }
  const pad=element('div','walk-pad');pad.setAttribute('aria-label','室内行走方向');pad.hidden=true;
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
  return {
    pins,weather,weatherButtons,tour,capture,
    announce(text,persistent=false){clearTimeout(timer);status.textContent=text;status.hidden=false;if(!persistent)timer=setTimeout(()=>status.hidden=true,4500);},
    setMode(shop,transitioning=false){
      ui.classList.toggle('is-inside',Boolean(shop));ui.classList.toggle('is-transitioning',transitioning);back.hidden=!shop;pad.hidden=!shop||transitioning;reticle.hidden=!shop||transitioning;markers.hidden=Boolean(shop)||transitioning;legend.hidden=Boolean(shop);
      title.textContent=shop?shop.name:'听雨街角';description.textContent=shop?shop.tag:'梧桐树下，旧时光与新日常。';eyebrow.textContent=shop?`TINGYU / ${shop.number} — ${shop.english}`:'TINGYU / NANSHAN NOTES';
      helper.textContent=shop?(transitioning?'正在穿过店门…':'慢慢走，四处看看'):'点击一家店，进去逛逛';
      detail.textContent=shop?'拖动环视 · WASD / 方向键行走 · Esc 返回':'拖动旋转 · 滚轮缩放';tour.disabled=Boolean(shop)||transitioning;
      for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.shop===shop?.id));
    },
    setWeather(mode){for(const [key,b]of Object.entries(weatherButtons))b.setAttribute('aria-pressed',String(key===mode));document.body.dataset.weather=mode;ui.classList.toggle('is-night',mode==='rain');ui.classList.toggle('is-snow',mode==='snow');},
    setTour(active,reduced){tour.setAttribute('aria-pressed',String(active));tour.replaceChildren(icon(active?'pause':'rotate-cw'));tour.setAttribute('aria-label',reduced?'切换45度视角':active?'停止环绕':'环绕街角');},
    setBusy(busy){capture.disabled=busy;capture.setAttribute('aria-busy',String(busy));capture.replaceChildren(icon('image-down'));},
    disable(){ui.querySelectorAll('button').forEach(b=>b.disabled=true);}
  };
}
