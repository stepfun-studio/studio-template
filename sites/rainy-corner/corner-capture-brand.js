import wordmarkSVG from './assets/stepfun/wordmark-white.svg';

export const CAPTURE_FORMAT=Object.freeze({width:960,height:1280,aspect:3/4});
const LOGO=Object.freeze({aspect:300.89/84.47,width:.19,inset:.04,bottom:.038,opacity:.94});

export function createCaptureBrand(){
  let loading,image;
  const load=svg=>new Promise((resolve,reject)=>{
    const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('StepFun logo could not be decoded'));
    image.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  function ready(){
    if(!loading)loading=load(wordmarkSVG).then(value=>{image=value;}).catch(error=>{loading=null;throw error;});
    return loading;
  }
  function draw(ctx){
    if(!image)throw new Error('StepFun logo not ready');
    const {width,height}=ctx.canvas,w=width*LOGO.width,h=w/LOGO.aspect,x=width*LOGO.inset,y=height*(1-LOGO.bottom)-h;
    ctx.save();ctx.globalAlpha=LOGO.opacity;ctx.shadowColor='rgba(0,0,0,.42)';ctx.shadowBlur=width*.006;ctx.shadowOffsetY=width*.0025;
    ctx.drawImage(image,x,y,w,h);ctx.restore();
  }
  return {ready,draw};
}
