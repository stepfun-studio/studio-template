import {T} from './kit.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {CAPTURE_FORMAT} from './corner-capture-brand.js';
import {interiorOcclusion} from './interior-occlusion.js';

// A separate portrait camera and targets, sharing the existing GPU context/assets.
export function createCaptureRenderer({renderer,scene,camera,bloom,getView}){
  const {width,height,aspect}=CAPTURE_FORMAT,portrait=camera.clone();
  let resources;
  function allocate(){
    if(resources)return resources;
    const hdr=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
    const composer=new EffectComposer(renderer,hdr);composer.setPixelRatio(1);composer.renderToScreen=false;
    const renderPass=new RenderPass(scene,portrait),glow=new UnrealBloomPass(new T.Vector2(width,height),bloom.strength,bloom.radius,bloom.threshold),output=new OutputPass();
    const occlusion=interiorOcclusion(scene,portrait,width,height);composer.addPass(renderPass);composer.addPass(occlusion);composer.addPass(glow);
    const target=new T.WebGLRenderTarget(width,height,{type:T.UnsignedByteType,depthBuffer:false});
    resources={composer,glow,occlusion,output,target,pixels:new Uint8Array(width*height*4),image:new ImageData(width,height)};
    return resources;
  }
  function draw(ctx){
    if(renderer.getContext().isContextLost())throw new Error('WebGL context lost');
    const r=allocate(),view=getView();
    r.occlusion.enabled=view.inside;
    const insideFov=camera.aspect<.8?92:68;
    const blend=view.transitioning?T.MathUtils.clamp((camera.fov-view.overviewFov)/(insideFov-view.overviewFov),0,1):view.inside?1:0;
    portrait.copy(camera,false);portrait.aspect=aspect;portrait.fov=T.MathUtils.lerp(49,92,blend);
    // Keep the user's orbit/zoom, normalized across desktop and mobile fit distances.
    portrait.position.copy(camera.position).sub(view.target).multiplyScalar(74/view.baseDistance).add(view.target).lerp(camera.position,blend);
    portrait.updateProjectionMatrix();portrait.updateMatrixWorld(true);
    r.glow.strength=bloom.strength;r.glow.radius=bloom.radius;r.glow.threshold=bloom.threshold;
    const target=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest();
    try{
      renderer.setScissorTest(false);r.composer.render(0);
      r.output.render(renderer,r.target,r.composer.readBuffer);
      renderer.readRenderTargetPixels(r.target,0,0,width,height,r.pixels);
      const stride=width*4;
      for(let y=0;y<height;y++)r.image.data.set(r.pixels.subarray((height-1-y)*stride,(height-y)*stride),y*stride);
      ctx.putImageData(r.image,0,0);
    }finally{
      renderer.setRenderTarget(target);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
    }
  }
  function release(){
    if(!resources)return;
    resources.glow.dispose();resources.occlusion.dispose();resources.output.dispose();resources.composer.dispose();resources.target.dispose();resources=null;
  }
  return {draw,release,get allocated(){return Boolean(resources);}};
}
