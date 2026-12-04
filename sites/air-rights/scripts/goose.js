function createPassageGoose(T){
 const root=new T.Group();root.name='Goose';
 const mats={};
 for(const [name,color] of Object.entries({ivory:0xf0e8d8,mantle:0xaaa8a0,wing:0x908f8b,coverts:0xbab5a9,primaries:0x44474b,bars:0x353639,bill:0xd19754,foot:0xc78b49,eye:0x191c20})){
   mats[name]=new T.MeshStandardMaterial({name,color,roughness:.88});
 }
 function joint(parent,name,x,y,z){const node=new T.Group();node.name=name;node.position.set(x,y,z);parent.add(node);return node;}
 function shape(parent,name,geo,color,x=0,y=0,z=0){const mesh=new T.Mesh(geo,mats[color]);mesh.name=name;mesh.position.set(x,y,z);mesh.castShadow=!/Feather|Glint|Seam|ToeRidge/.test(name);mesh.receiveShadow=true;parent.add(mesh);return mesh;}
 function oval(parent,name,color,x,y,z,width,height,depth,tilt=0){
   const mesh=shape(parent,name,new T.SphereGeometry(1,26,16),color,x,y,z);mesh.scale.set(width,height,depth);mesh.rotation.z=tilt;return mesh;
 }
 function sections(parent,name,color,rings,segments=24){
   const pos=[],idx=[];
   for(const [x,y,ry,rz] of rings)for(let k=0;k<segments;k++){const angle=k*2*Math.PI/segments;pos.push(x,y+ry*Math.cos(angle),rz*Math.sin(angle));}
   for(let row=1;row<rings.length;row++)for(let i=0;i<segments;i++){const a=(row-1)*segments+i,b=(row-1)*segments+(i+1)%segments,c=a+segments,d=b+segments;idx.push(a,b,c,b,d,c);}
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setIndex(idx);geometry.computeVertexNormals();return shape(parent,name,geometry,color);
 }
 const trunk=joint(root,'BreastPivot',0,.41,0);
 sections(trunk,'Body','mantle',[[-.61,.04,.005,.005],[-.49,.01,.10,.12],[-.29,.01,.19,.178],[-.02,.012,.225,.20],[.16,.055,.197,.172],[.24,.11,.125,.124],[.28,.14,.005,.005]]);
 for(let j=-1;j<=1;j++)oval(trunk,'TailFeather'+j,'primaries',-.63-.02*Math.abs(j),.015,j*.035,.16,.035,.028,.12*j);
 const neck=joint(trunk,'NeckPivot',.13,.065,0);
 const curve=new T.CatmullRomCurve3([[0,0,0],[.065,.13,0],[.101,.27,0],[.09,.40,0],[.14,.50,0]].map(p=>new T.Vector3(...p)));
 const verts=[],inds=[];
 for(let k=0;k<=22;k++){const t=k/22,p=curve.getPoint(t),dir=curve.getTangent(t),rad=.120-.057*Math.sin(t*Math.PI*.81);for(let j=0;j<24;j++){const a=j*Math.PI/12;verts.push(p.x+dir.y*rad*Math.cos(a),p.y-dir.x*rad*Math.cos(a),rad*.93*Math.sin(a));}}
 for(let k=0;k<22;k++)for(let j=0;j<24;j++){const a=k*24+j,b=k*24+(j+1)%24;inds.push(a,a+24,b,b,a+24,b+24);}
 const throat=new T.BufferGeometry();throat.setAttribute('position',new T.Float32BufferAttribute(verts,3));throat.setIndex(inds);throat.computeVertexNormals();shape(neck,'Neck',throat,'ivory');
 const head=joint(neck,'HeadPivot',.148,.50,0);
 oval(head,'Crown','ivory',.012,0,0,.145,.113,.099);
 for(const [i,angle] of [[0,2.02],[1,2.71]]){
   const points=[],tri=[];
   for(let u=0;u<=22;u++){const phi=-1.23+2.46*u/22;
     for(const side of [-1,1]){const theta=angle+.12*side+.16*Math.sin(phi)**2;
       points.push(.012+.147*Math.cos(theta)*Math.cos(phi),.115*Math.sin(theta)*Math.cos(phi),.101*Math.sin(phi));}
     if(u){const a=2*u-2;tri.push(a,a+2,a+1,a+1,a+2,a+3);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(tri);g.computeVertexNormals();mats.bars.side=T.DoubleSide;shape(head,'NuchalBar'+i,g,'bars');
 }
 sections(head,'Bill','bill',[[.112,-.015,.045,.065],[.155,-.024,.044,.062],[.233,-.044,.027,.048],[.279,-.054,.012,.023],[.285,-.054,.002,.002]]);
 oval(head,'BillNail','bars',.268,-.051,0,.018,.012,.026);
 // Fine bill seam and eye catchlight keep the face readable at close range.
 const wings=[],feet=[];
 for(const sign of [-1,1]){
  oval(head,'Eye'+sign,'eye',.063,.022,sign*.088,.018,.018,.008);
  oval(head,'EyeGlint'+sign,'ivory',.067,.028,sign*.095,.004,.004,.003);
  oval(head,'BillSeam'+sign,'bars',.205,-.052,sign*.052,.068,.0035,.0035);
  const wing=joint(trunk,'Wing'+sign,.035,.098,.131*sign);wings.push(wing);
  oval(wing,'FoldedWing'+sign,'wing',-.19,-.019,.023*sign,.36,.121,.076,.085);
  for(let j=0;j<6;j++)oval(wing,'Primary'+sign+'_'+j,'primaries',-.38+.024*j,-.052+.019*j,(.016+.01*j)*sign,.158-.008*j,.027,.016,.07+.04*j);
  oval(wing,'Coverts'+sign,'coverts',-.12,.012,.084*sign,.206,.085,.021,.18);
  for(let row=0;row<2;row++)for(let j=0;j<5;j++)oval(wing,'CovertFeather'+sign+'_'+row+'_'+j,row?'coverts':'wing',-.29+j*.068,.045-row*.045,(.099+.004*row)*sign,.052,.026,.012,.18);
  for(let j=0;j<4;j++)oval(trunk,'FlankFeather'+sign+'_'+j,'coverts',-.26+j*.09,-.055+j*.008,sign*.185,.058,.026,.012,.12);
  const foot=joint(root,'Leg'+sign,-.06,.315,sign*.088);feet.push(foot);
  oval(foot,'Shank'+sign,'foot',0,-.148,0,.022,.143,.021);
  const web=new T.Shape();web.moveTo(-.031,0);web.lineTo(.048,-.065);web.lineTo(.104,-.052);web.lineTo(.084,-.014);web.lineTo(.134,0);web.lineTo(.085,.022);web.lineTo(.097,.052);web.lineTo(.05,.048);web.closePath();
  const sole=new T.ExtrudeGeometry(web,{depth:.009,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2,steps:1});sole.rotateX(-Math.PI/2);shape(foot,'Web'+sign,sole,'foot',0,-.303,0);
  for(let j=-1;j<=1;j++)oval(foot,'ToeRidge'+sign+'_'+j,'bill',.055,-.301,j*.022,.043,.0025,.0035,-.12*j);
 }
 let walkBlend=0,lastPoseTime=null;
 function pose(mode,time,distance=0){
  const walk=mode==='walk',stride=Math.sin(distance*10),reach=mode==='bell'?Math.min(1,Math.max(0,Math.sin(Math.min(time,1.6)*Math.PI/1.6))):0;
  // Distance drives the alternating feet; a short exponential settle avoids snapping on arrival.
  const dt=lastPoseTime!==null&&time>=lastPoseTime?Math.min(.1,Math.max(.001,time-lastPoseTime)):1/60;lastPoseTime=time;
  walkBlend=lerp(walkBlend,walk?1:0,1-Math.exp(-dt*10));
  trunk.position.y=.41+walkBlend*.018*Math.abs(stride)+(1-walkBlend)*.003*Math.sin(time*2);
  trunk.rotation.x=walkBlend*.033*stride;
  neck.rotation.z=walk?-.14+.075*stride:-.015*Math.cos(time*1.7)-.43*reach;
  head.rotation.y=walk?.027*stride:.13*Math.sin(time*.64)*(1-reach);
  head.rotation.z=.05*reach+walkBlend*.035*stride;
  feet.forEach((foot,index)=>{const swing=(index?1:-1)*stride;foot.rotation.z=walkBlend*swing*.53;foot.position.y=.315+walkBlend*.045*Math.max(0,swing);});
  wings.forEach((wing,index)=>{wing.rotation.x=(index?1:-1)*(walkBlend>.001?walkBlend*.035*Math.abs(stride):.012*(1+Math.sin(time*1.5)));});
 }
 function lerp(a,b,t){return a+(b-a)*t;}
 return {root,pose};
}
