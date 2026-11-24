import {T,scene,box,group,cyl,ball,mesh} from './kit.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {SHOPS,STREET,TREE_SITES} from './corner-data.js';
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.append(renderer.domElement);
scene.background=new T.Color('#dce5e7');scene.add(new T.HemisphereLight('#ffffff','#89939d',2));const sun=new T.DirectionalLight('#ffffff',2);sun.position.set(10,20,15);scene.add(sun);
const camera=new T.PerspectiveCamera(40,innerWidth/innerHeight,.1,160);camera.position.set(31,26,37);const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(1,1.5,1);controls.update();
box(STREET.size,.5,STREET.size,STREET.center,-.1,STREET.center,'#8b949b');box(STREET.pavingSize,.18,STREET.pavingSize,STREET.pavingCenter,.23,STREET.pavingCenter,'#bcc4c8');
for(const s of SHOPS){const g=group(s.x,.36,s.z,s.rotation);
  if(s.id==='mart'){
    const shape=new T.Shape();[[-2.96,-2.96],[2.96,-2.96],[2.96,.9],[.9,2.96],[-2.96,2.96]].forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const geo=new T.ExtrudeGeometry(shape,{depth:s.height,bevelEnabled:false});geo.rotateX(-Math.PI/2);mesh(geo,'#a1aab0',0,0,0,g);
    const face=group(1.96,0,1.96,Math.PI/4,g);box(2.92,.68,.18,0,3.22,.05,'#e1e6e9',face);box(2.55,2.65,.2,0,1.35,.05,'#687983',face);
  }else{box(5.9,s.height,5.9,0,s.height/2,0,'#a1aab0',g);box(5.9,.5,.18,0,3.1,3,'#e1e6e9',g);box(1.3,2.5,.2,1.56,1.25,3.1,'#687983',g);}
  if(s.roof==='gable'){for(const side of [-1,1]){const roof=box(3.45,.15,6.25,side*1.5,s.height+.65,0,'#ced5d8',g);roof.rotation.z=-side*Math.atan2(1.3,3);}}else if(s.id!=='mart')box(5.95,.2,5.95,0,s.height+.1,0,'#ced5d8',g);
}
for(const [x,z,,scale]of TREE_SITES){cyl(.19*scale,5.4*scale,x,2.9*scale,z,'#9a9d9d');const crown=ball(2.2*scale,x,6.6*scale,z,'#b1b7b8');crown.scale.y=.75;}
window.__massing={camera,controls,renderer};renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,camera);});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
