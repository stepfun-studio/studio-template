import {SSAOPass} from 'three/addons/postprocessing/SSAOPass.js';

// Small, physical-scale contact shadows; enabled only while visiting an interior.
export function interiorOcclusion(scene,camera,width,height){
  const pass=new SSAOPass(scene,camera,width,height,16),resize=pass.setSize.bind(pass);
  pass.setSize=(w,h)=>resize(Math.max(1,Math.round(w*.65)),Math.max(1,Math.round(h*.65)));
  pass.kernelRadius=.32;pass.minDistance=.00005;pass.maxDistance=.008;pass.enabled=false;
  pass.setSize(width,height);return pass;
}
