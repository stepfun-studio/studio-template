// Signed distance along the two adjoining faces lets a single living stem
// turn the building corner. Leaves fold off that path and cast their own shade.
function growWallIvy(T,group,homes,groundAt) {
  const positions=[],colors=[];
  let seed=97173;
  const jitter=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tri=(a,b,c,ca,cb,cc)=>{
    for(const p of [a,b,c])positions.push(p.x,p.y,p.z);
    for(const k of [ca,cb,cc])colors.push(k.r,k.g,k.b);
  };
  const stem=new T.Color(0x545246),stemLight=new T.Color(0x777460);
  const palette=[0x3a5244,0x44594b,0x556349,0x49605a,0x526b62,0x727755].map(c=>new T.Color(c));
  const tint=(p,k)=>p.clone().multiplyScalar(k);
  for(const [index,side,front,height] of [[0,1,1,1.42],[1,-1,1,.97],[2,1,-1,1.75],[3,-1,1,1.2],[8,1,1,1.5]]){
    const [x,z,w,d,,angle]=homes[index],base=groundAt(x,z)-.22;
    const ca=Math.cos(angle),sa=Math.sin(angle);
    function where(s,y,offset){
      const ux=side*(w/2+Math.min(0,s)+Math.min(1,Math.max(0,.5+s/.10))*offset);
      const uz=front*(d/2-Math.max(0,s)+Math.min(1,Math.max(0,.5-s/.10))*offset);
      return homes[index].paintFrame?new T.Vector3(...homes[index].paintFrame(ux,y,uz)):new T.Vector3(x+ca*ux+sa*uz,base+y,z-sa*ux+ca*uz);
    }
    function leaf(s,y,o,len,tilt,col){
      const v=(u,vv,k)=>where(s+u,y+vv,o+k);
      const P=v(0,0,0),tip=v(len*tilt,len*.86,-len*.1);
      const heart=v(len*tilt*.45,len*.4,len*.18);
      const left=v(len*(tilt*.34-.27),len*.29,len*.09),right=v(len*(tilt*.48+.28),len*.41,len*.035);
      const edge=tint(col,.65),ridge=tint(col,1.4);
      tri(P,left,heart,edge,col,ridge);tri(left,tip,heart,col,edge,ridge);
      tri(P,heart,right,edge,ridge,col);tri(heart,tip,right,ridge,edge,col);
    }
    function cord(s0,y0,o0,s1,y1,o1,width) {
      const a=where(s0-width,y0,o0),b=where(s0+width,y0,o0),c=where(s1+width*.78,y1,o1),d=where(s1-width*.78,y1,o1);
      const crest0=where(s0,y0,o0+width),crest1=where(s1,y1,o1+width);
      tri(a,crest0,d,stem,stemLight,stem);tri(crest0,crest1,d,stemLight,stemLight,stem);
      tri(crest0,b,c,stemLight,stem,stem);tri(crest0,c,crest1,stemLight,stem,stemLight);
    }
    for(let stalk=0;stalk<5;stalk++){
      const start=(jitter()-.5)*.48,reach=(jitter()-.5)*1.32,h=height*(.42+.58*jitter()),phase=jitter()*6.28;
      const segments=Math.ceil(h*13);
      let s0=start,y0=.18;
      for(let i=1;i<=segments;i++){
        const t=i/segments,y=.18+h*t,s=start+reach*t+.09*Math.sin(phase+t*8)*Math.sin(Math.PI*t);
        const offset=.115+.022*Math.sin(i*.57+phase);
        cord(s0,y0,.085,s,y,offset,.012*(1-t*.72));
        if(i>2){
          const side=i%2===0?1:-1;
          const span=(.11+.21*jitter())*(1-t*.53),ds=side*span;
          const endS=s+ds,endY=y+.05+jitter()*.12;
          cord(s,y,offset,endS,endY,offset+.055,.005);
          for(let j=0;j<4;j++){
            const k=.22+.24*j,dir=(j%2===0?1:-1);
            const col=palette[Math.floor(jitter()*palette.length)];
            leaf(s+ds*k,y+(endY-y)*k,offset+.018+k*.045,(.048+.058*jitter())*(1-.18*t),dir*.73+side*.35,col);
          }
        }
        s0=s;y0=y;
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.name="corner ivy leaves and stems";group.add(mesh);
}
