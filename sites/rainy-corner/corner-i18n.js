// One live scene; locale changes update text and texture pixels without reloading.
const initialLocale=(()=>{try{const query=new URLSearchParams(location.search).get('lang');if(['en','zh-CN'].includes(query))return query;const stored=localStorage.getItem('tingyu-language');if(['en','zh-CN'].includes(stored))return stored;}catch{}return typeof __TINGYU_EN__!=='undefined'&&__TINGYU_EN__?'en':'zh-CN';})();
export let EN=initialLocale==='en';
const listeners=new Set();
export function onLocaleChange(listener){listeners.add(listener);return ()=>listeners.delete(listener);}
export function setLocale(language){
  if(!['en','zh-CN'].includes(language)||EN===(language==='en'))return;
  EN=language==='en';try{localStorage.setItem('tingyu-language',language);}catch{}
  updateMetadata();for(const listener of listeners)listener();
}
export function updateMetadata(){
  document.documentElement.lang=EN?'en':'zh-CN';document.title=EN?'Curator’s House':'主理人小屋';
  document.querySelector('meta[name="description"]')?.setAttribute('content',EN?'Explore five vintage shops, switch between Chinese and English, change the weather and capture the moment.':'走进五家复古小店，随时切换中英文、晴雨雪与拍照录像。');
}
export const missingTranslations=new Set();
const english={
  '切换为英文':'Switch to English','切换为中文':'Switch to Chinese',
  '主理人小屋':'Curator’s House',
  '主理人小屋导览':'Curator’s House guide',
  '梧桐树下，旧时光与新日常。':'Old streets. Everyday stories.',
  '视角与画面':'View and capture',
  '天气':'Weather','晴天':'Sun','雨天':'Rain','雪天':'Snow',
  '环绕街角':'Tour the neighborhood','停止环绕':'Stop the tour','切换45度视角':'Rotate view by 45 degrees',
  '拍照或录像':'Take a photo or record a video','拍摄':'Capture','拍照与录像':'Photo and video',
  '留住这一刻':'Keep this moment','关闭拍摄面板':'Close capture panel',
  '3:4 竖幅 · 左下角 StepFun 标识。视频最长 60 秒，无声。':'Portrait 3:4 · StepFun watermark included. Silent video, up to 60 seconds.',
  '拍照':'Photo','开始录像':'Start recording','录像':'Video','3:4 · 60 秒':'3:4 · 60 sec',
  '下载':'Download','已发起下载 · 请查看浏览器下载列表':'Download started · Check your browser downloads',
  '重新拍摄':'Capture again','转过街角，遇见日常':'Every corner has a story',
  '返回街区':'Back to street','点击一家店，进去逛逛':'Pick a shop and step inside',
  '拖动旋转 · 滚轮缩放':'Drag to orbit · Scroll to zoom',
  '选择一家店，进入室内':'Choose a shop to explore',
  '场景内店铺入口':'Shop entrances in the scene','室内行走方向':'Indoor walking controls',
  '向前行走':'Walk forward','向左行走':'Walk left','向后行走':'Walk backward','向右行走':'Walk right',
  '正在穿过店门…':'Stepping inside…','慢慢走，四处看看':'Take your time. Look around.',
  '拖动环视 · WASD / 方向键行走 · Esc 返回':'Drag to look · WASD / arrows to walk · Esc to return',
  '停止录像并预览':'Stop recording and preview','正在生成拍摄文件':'Preparing your capture',
  '可拍摄带 StepFun 标识的 3:4 照片；录像请使用最新版 Chrome、Edge 或 Safari。':'3:4 photos include the StepFun watermark. For video, use a recent Chrome, Edge or Safari browser.',
  '此浏览器暂不支持录像':'Video recording is not supported in this browser',
  '正在拍照…':'Taking your photo…','正在准备录像…':'Getting ready to record…','正在生成视频…':'Preparing your video…',
  '这一刻，留住了':'A moment to keep','再试一次':'Try again',
  '正在录像 · 再按一次停止，可继续转动、换天气和进店。':'Recording · Press again to stop. You can orbit, change weather and enter shops.',
  '刚录制的街角视频':'Your recorded neighborhood video','刚拍下的街角照片':'Your neighborhood photo',
  '照片暂时没能生成，请重试。':'Your photo could not be created. Please try again.',
  '视频没有保存成功，请重新录制。':'Your video could not be saved. Please record again.',
  '此浏览器暂不支持录像，可以先拍照，或换用最新版 Chrome、Edge 或 Safari。':'Video recording is unavailable here. You can take a photo, or use a recent Chrome, Edge or Safari browser.',
  '拍摄标识未能加载，请重试。':'The capture watermark could not load. Please try again.',
  '录像中断了，请重试；也可以先保存一张照片。':'Recording was interrupted. Please try again, or take a photo.',
  '没有录到画面，请重新录制。':'No frames were recorded. Please try again.',
  '已结束录像，回到页面后可预览并下载。':'Recording ended. Return to preview and download your video.',
  '已完成这段录像，可以预览并下载。':'Your recording is ready to preview and download.',
  '画面已暂停，已保留此前录到的视频。':'The scene paused. Your recorded video has been kept.',
  '暂时无法启动录像，请重试；也可以先拍照。':'Recording could not start. Please try again, or take a photo.',
  '录像画面暂时无法生成，请重试。':'Video frames could not be created. Please try again.',
  '正在点亮这一条小街…':'Lighting up the neighborhood…',
  '三维街角暂时无法打开。请开启浏览器图形加速后重新打开。':'The 3D neighborhood could not load. Enable browser graphics acceleration and reopen this page.',
  '主理人小屋三维场景。点击店铺进入，拖动旋转，室内使用 WASD 行走。':'Curator’s House 3D scene. Click a shop to enter, drag to look around, and use WASD to walk inside.',
  '三维画面已暂停，请重新打开页面恢复街角。':'The 3D scene has paused. Reopen the page to restore the neighborhood.',
  '全景':'Overview',
  '听雨便利店':'Tingyu Mart','便利店':'Mart','总有一盏灯，为你亮着。':'Always a light on for you.',
  '日常咖啡':'Daily Coffee','咖啡店':'Café','把时间，留给一杯咖啡。':'Time for a good coffee.',
  '夜半食堂':'After Hours','深夜食堂':'Diner','晚一点，也有热乎的一餐。':'A warm meal, even late.',
  '微醺俱乐部':'Blue Hour','酒吧':'Bar','今晚的故事，慢慢说。':'Good stories take their time.',
  '下一间 · 留白':'The Next Room','待装修':'To Renovate','留一间空房，等一个好点子。':'Room for your next big idea.',
  '等待一个好点子':'IDEAS','下一间，等你来':'YOUR NEXT IDEA','南山里':'NANSHAN LANE',
  '浙 A · 0526':'ZJ A · 0526','日常咖啡  /  今日手冲':'DAILY COFFEE / POUR-OVER',
  '夜半食堂  /  一碗热汤':'AFTER HOURS / WARM SOUP','慢行  SLOW':'SLOW',
  '冷藏好物  /  KEEP IT FRESH':'CHILLED GOODS / KEEP IT FRESH','欢迎光临':'WELCOME',
  '好好吃饭 · 好好生活':'EAT WELL · LIVE WELL','日常，值得一杯。':'Every day deserves a good cup.',
  '拉面 28':'RAMEN 28','饭团 12':'ONIGIRI 12','关东煮 18':'ODEN 18','热茶 8':'TEA 8',
  '深夜，也要好好吃饭':'GOOD FOOD, EVEN AFTER HOURS',
  '下一间，会是什么？':'What will this room become?',
  '留一间空房，等你的好点子。':'A blank room for your next big idea.'
};
const chinese=new Map(Object.entries(english).map(([zh,en])=>[en,zh]));

function sourceText(value){
  if(chinese.has(value))return chinese.get(value);
  if(value.startsWith('Enter ')&&value.endsWith(' from the street'))return '从街角进入'+sourceText(value.slice(6,-16));
  if(value.startsWith('Enter '))return '进入'+sourceText(value.slice(6));
  if(value.startsWith('Switch to ')){const name={sun:'晴天',rain:'雨天',snow:'雪天'}[value.slice(10)];if(name)return '切换为'+name;}
  if(/^NANSHAN \d+$/.test(value))return value.replace('NANSHAN','南山里');
  if(value.startsWith('Download photo'))return value.replace('Download photo','下载照片');
  if(value.startsWith('Download video'))return value.replace('Download video','下载视频');
  return value;
}

export function translateDOM(root){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;
  while((node=walker.nextNode()))if(node.nodeValue.trim())node.nodeValue=tr(node.nodeValue);
  for(const element of [root,...root.querySelectorAll('*')])for(const key of ['aria-label','title','alt'])if(element.hasAttribute?.(key))element.setAttribute(key,tr(element.getAttribute(key)));
}

export function tr(value){
  if(typeof value!=='string')return value;
  value=sourceText(value);if(!EN)return value;
  if(Object.hasOwn(english,value))return english[value];
  if(value.startsWith('从街角进入'))return `Enter ${tr(value.slice(5))} from the street`;
  if(value.startsWith('进入'))return `Enter ${tr(value.slice(2))}`;
  if(value.startsWith('切换为'))return `Switch to ${tr(value.slice(3)).toLowerCase()}`;
  if(/^南山里 \d+$/.test(value))return value.replace('南山里','NANSHAN');
  if(value.startsWith('下载照片'))return value.replace('下载照片','Download photo');
  if(value.startsWith('下载视频'))return value.replace('下载视频','Download video');
  if(/[\u3400-\u9fff]/.test(value))missingTranslations.add(value);
  return value;
}
