import {CAPTURE_FORMAT,createCaptureBrand} from './corner-capture-brand.js';
import {tr} from './corner-i18n.js';
const MAX_SECONDS=60,FPS=30;
const MIME_TYPES=['video/mp4;codecs=avc1.42001E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
const timestamp=()=>new Date().toISOString().replace(/[:.]/g,'-');

export function createCapture({canvas,renderFrame,releaseFrame,describe,onState,onResult,onNotice}){
  let state='idle',result=null,session=null,generation=0,disposed=false,elapsed=0;
  const brand=createCaptureBrand();
  const supported=()=>typeof MediaRecorder!=='undefined'&&typeof canvas.captureStream==='function'&&MIME_TYPES.some(type=>MediaRecorder.isTypeSupported(type));
  function notify(next,error=''){
    state=next;if(!disposed)onState({state,elapsed,supported:supported(),error:tr(error),maxSeconds:MAX_SECONDS});
  }
  function releaseResult(){if(result)URL.revokeObjectURL(result.url);result=null;}
  function releaseSession(s){
    clearInterval(s.timer);clearTimeout(s.stopTimer);
    s.stream?.getTracks().forEach(track=>track.stop());
    s.output.width=s.output.height=1;
    if(session===s){session=null;releaseFrame();}
  }
  function publish(blob,kind,name,details={}){
    releaseResult();const format=kind==='photo'?'PNG':blob.type.includes('mp4')?'MP4':'WebM';
    result={url:URL.createObjectURL(blob),kind,name:`${name}.${format.toLowerCase()}`,format,size:blob.size,...details};
    onResult(result);notify('ready');
  }
  function reset(){
    if(disposed||['photo','starting','recording','processing'].includes(state))return;
    releaseResult();elapsed=0;notify('idle');
  }
  async function photo(){
    if(disposed||['photo','starting','recording','processing'].includes(state))return;
    const id=++generation,name=`${describe()}-${timestamp()}`;releaseResult();notify('photo');
    try{
      await brand.ready();if(disposed||id!==generation)return;
      const output=document.createElement('canvas');output.width=CAPTURE_FORMAT.width;output.height=CAPTURE_FORMAT.height;
      const ctx=output.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('2D canvas unavailable');
      renderFrame(ctx);brand.draw(ctx);releaseFrame();
      const blob=await new Promise((resolve,reject)=>output.toBlob(b=>b?.size?resolve(b):reject(new Error('Empty photo')),'image/png'));
      if(disposed||id!==generation)return;
      publish(blob,'photo',name,{width:output.width,height:output.height});
    }catch(error){if(!disposed&&id===generation)notify('error','照片暂时没能生成，请重试。');}finally{releaseFrame();}
  }
  function paint(s,now,force=false){
    if(!force&&now-s.lastFrame<1000/FPS)return;
    s.lastFrame=now;
    renderFrame(s.ctx);brand.draw(s.ctx);
  }
  function fail(s,message){
    if(s.failed||disposed||session!==s)return;s.failed=true;s.parts=[];
    try{if(s.recorder?.state!=='inactive')s.recorder?.stop();}catch{}
    releaseSession(s);notify('error',message);
  }
  function stop(reason='manual'){
    const s=session;if(!s){if(state==='starting'){++generation;notify('idle');}return;}if(!['starting','recording'].includes(state))return;
    elapsed=Math.min(MAX_SECONDS,(performance.now()-s.started)/1000);s.seconds=elapsed;s.reason=reason;
    notify('processing');
    // Give even a double-click a real first frame before asking the encoder to flush.
    const finish=()=>{if(disposed||s.failed)return;try{s.recorder.stop();}catch{fail(s,'视频没有保存成功，请重新录制。');}};
    s.stopTimer=setTimeout(finish,Math.max(0,300-(performance.now()-s.started)));
  }
  async function record(){
    if(disposed||['photo','starting','recording','processing'].includes(state))return;
    if(!supported()){notify('error','此浏览器暂不支持录像，可以先拍照，或换用最新版 Chrome、Edge 或 Safari。');return;}
    const id=++generation;releaseResult();elapsed=0;notify('starting');
    try{await brand.ready();}catch{if(!disposed&&id===generation)notify('error','拍摄标识未能加载，请重试。');return;}
    if(disposed||id!==generation)return;
    const output=document.createElement('canvas');output.width=CAPTURE_FORMAT.width;output.height=CAPTURE_FORMAT.height;
    const s={output,ctx:output.getContext('2d',{willReadFrequently:true}),parts:[],bytes:0,lastFrame:0,started:performance.now(),lastSecond:-1,name:`${describe()}-${tr('录像')}-${timestamp()}`,reason:'manual',failed:false};session=s;
    try{
      if(!s.ctx)throw new Error('2D canvas unavailable');paint(s,performance.now(),true);
      s.stream=output.captureStream(FPS);
      // A browser may claim a container but reject its encoder at construction/start.
      let recorder;
      for(const mimeType of MIME_TYPES){
        if(!MediaRecorder.isTypeSupported(mimeType))continue;
        try{const candidate=new MediaRecorder(s.stream,{mimeType,videoBitsPerSecond:6000000});candidate.start(250);recorder=candidate;break;}catch{}
      }
      if(!recorder)throw new Error('No supported encoder');s.recorder=recorder;
      recorder.ondataavailable=event=>{if(!s.failed&&event.data.size){s.parts.push(event.data);s.bytes+=event.data.size;if(s.bytes>64*1024*1024)stop('limit');}};
      recorder.onerror=()=>fail(s,'录像中断了，请重试；也可以先保存一张照片。');
      recorder.onstart=()=>{if(session===s&&state==='starting')notify('recording');};
      recorder.onstop=()=>{
        const width=output.width,height=output.height;
        releaseSession(s);
        if(disposed||s.failed)return;
        const blob=new Blob(s.parts,{type:recorder.mimeType||s.parts[0]?.type});s.parts=[];
        if(!blob.size){notify('error','没有录到画面，请重新录制。');return;}
        publish(blob,'video',s.name,{width,height,seconds:s.seconds??elapsed});
        if(s.reason==='hidden')onNotice('已结束录像，回到页面后可预览并下载。');
        else if(s.reason==='limit')onNotice('已完成这段录像，可以预览并下载。');
        else if(s.reason==='context')onNotice('画面已暂停，已保留此前录到的视频。');
      };
      s.started=performance.now();
      s.timer=setInterval(()=>{
        if(state!=='recording')return;
        elapsed=Math.min(MAX_SECONDS,(performance.now()-s.started)/1000);
        if(elapsed>=MAX_SECONDS){stop('limit');return;}
        if(Math.floor(elapsed)!==s.lastSecond){s.lastSecond=Math.floor(elapsed);notify('recording');}
      },100);
    }catch(error){fail(s,'暂时无法启动录像，请重试；也可以先拍照。');}
  }
  const onHidden=()=>{if(document.hidden)stop('hidden');};
  document.addEventListener('visibilitychange',onHidden);
  function dispose(){
    if(disposed)return;disposed=true;++generation;releaseResult();
    if(session){const s=session;s.failed=true;try{if(s.recorder?.state!=='inactive')s.recorder?.stop();}catch{}releaseSession(s);}
    releaseFrame();document.removeEventListener('visibilitychange',onHidden);removeEventListener('pagehide',dispose);
  }
  addEventListener('pagehide',dispose);notify('idle');
  return {photo,record,stop,reset,dispose,update(now){if(session&&['starting','recording','processing'].includes(state)){try{paint(session,now);}catch{fail(session,'录像画面暂时无法生成，请重试。');}}},get state(){return state;},get elapsed(){return elapsed;},get result(){return result;}};
}
