import * as THREE from './vendor/three.module.js';
import {C,V,mesh,box,material,rock,grass,mergeStatic} from './architecture.js';

function taperedBranch(g,points,radius){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p))),n=18,pos=[],index=[];
 for(let i=0;i<=n;i++){const t=i/n,p=curve.getPoint(t),tangent=curve.getTangent(t),side=V(0,0,1).cross(tangent).normalize(),up=tangent.clone().cross(side).normalize(),r=radius*(1-.80*t);
  for(let j=0;j<7;j++){const a=j/7*Math.PI*2,v=p.clone().addScaledVector(side,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r);pos.push(...v.toArray());}
 }
 for(let i=0;i<n;i++)for(let j=0;j<7;j++){const a=i*7+j,b=i*7+(j+1)%7;index.push(a,b,a+7,b,b+7,a+7);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(index);geo.computeVertexNormals();mesh(g,geo,material(0x807159,{flatShading:true}));
}

function canopy(g,x,y,z,w,d,seed){
 const points=[],random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;},ring=[];
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2,r=.79+random()*.21;ring.push([Math.cos(a)*w*r,Math.sin(a)*d*r]);}
 const p=[],colors=[],palette=[0x686764,0x797671,0x89847c,0x5d5d5b].map(c=>new THREE.Color(c));
 function tri(a,b,c,color){for(const q of [a,b,c]){p.push(q[0]+x,q[1]+y,q[2]+z);colors.push(color.r,color.g,color.b);}}
 const snow=new THREE.Color(0xe8e2ce);
 for(let i=0;i<9;i++){const a=ring[i],b=ring[(i+1)%9];tri([0,.30,0],[a[0],.025,a[1]],[b[0],.025,b[1]],palette[i%4]);tri([0,-.25,0],[b[0],.025,b[1]],[a[0],.025,a[1]],palette[(i+2)%4]);
  // Irregular patches lie on the branch mass, rather than separate white spheres.
  const ax=a[0]*.72,az=a[1]*.72,bx=b[0]*.72,bz=b[1]*.72;tri([-.07,.33,.01],[ax,.12+random()*.035,az],[bx,.12+random()*.035,bz],snow);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();mesh(g,geo,material(0xffffff,{vertexColors:true,flatShading:true,side:THREE.DoubleSide}));
}

function pine(g,x,y,z,scale=1,turn=0){
 const tree=new THREE.Group();tree.position.set(x,y,z);tree.scale.setScalar(scale);tree.rotation.y=turn;g.add(tree);
 taperedBranch(tree,[[0,0,0],[.10,.70,.03],[-.12,1.35,.03],[.15,2.20,0]],.11);
 const branches=[[-.68,.78,.12,.92,.45],[.58,1.08,-.13,.83,.46],[-.44,1.51,-.06,.67,.38],[.27,1.93,.08,.58,.35],[.12,2.23,0,.38,.27]];
 branches.forEach(([xx,yy,zz,w,d],i)=>{taperedBranch(tree,[[.02,yy-.38,0],[xx*.45,yy-.12,zz*.6],[xx,yy,zz]],.055);canopy(tree,xx,yy+.07,zz,w,d,i*47+11);});
 return tree;
}

function mountainBelt(g){
 const geo=new THREE.PlaneGeometry(49,38,94,72),pos=geo.attributes.position,colors=[],mask=[];
 const peaks=[[-2.7,5.8,.30],[-2.15,7.0,.28],[-1.55,5.9,.30],[-.85,5.5,.28],[2.9,6.9,.32],[2.25,6.3,.30],[1.75,5.7,.28],[1.1,2.8,.30]],stone=new THREE.Color(0xa99d85),snow=new THREE.Color(0xd5d2c3);
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=-pos.getY(i)-2,rx=x/17.2,rz=(z+2)/11.8,r=Math.hypot(rx,rz),a=Math.atan2(rx,rz),front=.5+.5*Math.cos(a-.6);let h=1.6;
  for(const [angle,height,width]of peaks){let da=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));h+=height*Math.exp(-da*da/(width*width));}
  const mass=Math.exp(-Math.pow((r-1.06)/.28,2)),y=-2.4+h*mass;
  pos.setXYZ(i,x,y,z);const snowLine=.67+.08*Math.sin(a*9+r*11),white=THREE.MathUtils.smoothstep(mass,snowLine,snowLine+.12),color=stone.clone().lerp(snow,white).multiplyScalar(.96+.035*Math.sin(x*.65+z*.45));colors.push(color.r,color.g,color.b);mask.push(THREE.MathUtils.smoothstep(r,.76,.95)*(1-THREE.MathUtils.smoothstep(r,1.20,1.6))*(.022+.028*(1-front)));
 }
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setAttribute('aMist',new THREE.Float32BufferAttribute(mask,1));geo.computeVertexNormals();
 const mat=new THREE.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'attribute float aMist;varying vec3 vColor;varying float vY;varying float vMist;varying float vFacing;void main(){vFacing=abs(normalize(normalMatrix*normal).z);float shade=.82+.18*max(dot(normal,normalize(vec3(-.4,1.,.25))),0.);vColor=color*shade;vY=position.y;vMist=aMist;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 vColor;varying float vY;varying float vMist;varying float vFacing;void main(){float alpha=smoothstep(-.3,3.8,vY)*vMist*smoothstep(.03,.45,vFacing);gl_FragColor=vec4(vColor,alpha);}'});const belt=mesh(g,geo,mat);belt.castShadow=false;belt.receiveShadow=false;
}

function terrainVeil(g,x,z,w,d,color,phase){
 const geo=new THREE.PlaneGeometry(w,d,32,20),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const xx=p.getX(i),zz=-p.getY(i),u=xx/w+.5,v=zz/d+.5;const y=-.9+Math.sin(u*5+phase)*Math.sin(v*3)*.55+Math.sin(u*10+v*4)*.17;p.setXYZ(i,xx,y,zz);}geo.computeVertexNormals();
 const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{tint:{value:new THREE.Color(color)},fog:{value:new THREE.Color(C.fog)}},vertexShader:'varying vec2 vUv;varying float vY;void main(){vUv=uv;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 tint;uniform vec3 fog;varying vec2 vUv;varying float vY;void main(){vec2 p=(vUv-.5)*2.;float edge=pow(1.-smoothstep(.18,1.,length(p)),1.6);float wave=.5+.5*sin(vUv.x*7.+vUv.y*3.);vec3 c=mix(fog,tint,.35+wave*.25);gl_FragColor=vec4(c,edge*.50);}'});
 const plane=mesh(g,geo,mat,x,0,z);plane.castShadow=false;plane.receiveShadow=false;
}

export function buildLandscape(scene){
 const near=new THREE.Group(),far=new THREE.Group();scene.add(far,near);
 // Separate rocky ledges keep the architecture floating above the environment.
 const islands=[[-10.4,-1.8,5.1,1.20,4.1,.85,81],[-8.8,-1.8,-2.2,.95,3.5,.72,99],[11.2,-1.7,-2.9,1.20,4.1,.85,73],[12.1,-1.8,3.2,.85,3.2,.65,56],[-4.3,-1.8,7.3,.85,2.9,.66,15]];
 for(const a of islands)rock(near,...a);
 pine(near,-10.12,2.23,5.10,1.22,.4);pine(near,-8.50,1.65,-2.20,.92,1.2);
 pine(near,11.45,2.32,-2.85,1.12,-.5);pine(near,12.42,1.36,3.20,.82,1.8);
 pine(near,-4.05,1.04,7.28,.65,.7);
 for(const [i,a]of islands.entries()){const [x,y,z,w,h]=a;for(let j=0;j<4;j++){const angle=j*1.85+.4;grass(near,x+.32+Math.cos(angle)*w*.33,y+h-.03,z+Math.sin(angle)*.25,.65+(j%2)*.25,i*37+j+9);}}
 // Natural small tufts in the architecture's planting pockets, away from the walking route.
 for(const [x,y,z,s]of [[-8.1,6.02,1.22,.60],[10.62,6.02,.85,.62],[-4.93,7.51,-3.43,.68],[-2.03,7.52,-3.52,.45],[-1.54,10.72,-4.77,.43]]){box(near,.43,.14,.43,x,y-.08,z,material(C.stone));box(near,.47,.04,.47,x,y+.005,z,material(C.snow));grass(near,x,y+.025,z,s,Math.floor((x+20)*123));}
 mountainBelt(far);
 terrainVeil(far,-8.8,7.8,19,13,0xa79b91,.2);terrainVeil(far,11.5,-.5,15,15,0x8f8985,2.3);terrainVeil(far,-5,-7.0,22,15,0xbab5af,1.4);
 mergeStatic(near,new Set());return{near,far};
}
