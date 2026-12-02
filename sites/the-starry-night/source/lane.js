/* Ground-level details share the same pigment, lighting and projection batches as the
   buildings. Positions and dimensions are in metres. */
function dressVillageLane({T,homes,groundAt,roadGap,blocked,localElevation,fieldstone,plain,oak=plain,tri,quad,tint}) {
  let state=88271;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const between=(lo,hi)=>lo+(hi-lo)*random();
  const pick=arr=>arr[Math.floor(random()*arr.length)];
  const TAU=Math.PI*2;
  const vec=p=>new T.Vector3(...p);

  // A worn sloping course at the bend. Shared longitudinal and cross joints keep
  // the stones seated. Outer edges feather back into the original cobblestones.
  const cutStones=["#556374","#586575","#707a83","#606d7b","#607383","#656e7c"];
  const joints=[[-1.02,-.53,.25,.96],[-1.04,-.27,.47,1.02],[-1.06,-.59,.13,.99],
    [-.98,-.29,.48,1.03],[-.94,-.48,.22,.94],[-.98,-.26,.42,.95]];
  const centerline=z=>z>=12?-Math.min(3,(z-12)*.6):0;
  const breaks=[13.55,13.15,12.73,12.36,11.93,11.54,11.21];
  const boundary=(r,u)=>breaks[r]+.085*Math.sin(u*2.39+.95*r)+.062*u;
  function liftedFlag(cx,cz,ring,h,col) {
    const top=[],lip=[],bottom=[];
    for(const [x,z] of ring){
      const y=groundAt(x,z),wear=between(-.008,.007);
      top.push([cx+(x-cx)*.92,y+h+wear,cz+(z-cz)*.92]);
      lip.push([x,y+h-.018+wear,z]);bottom.push([x,y-.036,z]);
    }
    const mid=[cx,groundAt(cx,cz)+h+.004,cz],map=p=>[p[0]*1.7+p[2]*.27,p[2]*1.31];
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length,colour=tint(col,between(.9,1.04));
      tri(fieldstone,top[i],top[j],mid,col,[...map(top[i]),...map(top[j]),...map(mid)],[colour,col,tint(col,1.06)]);
      quad(plain,top[j],top[i],lip[i],lip[j],tint(col,.55));
      quad(plain,lip[j],lip[i],bottom[i],bottom[j],tint(col,.37));
    }
  }
  for(let r=0;r<breaks.length-1;r++)for(let j=0;j<joints[r].length-1;j++){
    if((r===0&&j!==1)||(r===5&&j===2))continue;
    const left=joints[r][j]+.009,right=joints[r][j+1]-.011;
    const raw=[[left+between(.03,.074),0],[right-between(.025,.084),0],[right,between(.07,.22)],[right,between(.72,.93)],[right-between(.032,.081),1],[left+between(.032,.092),1],[left,between(.78,.95)],[left,between(.08,.18)]];
    const ring=raw.map(([u,t])=>{
      const front=boundary(r,u)-.014,back=boundary(r+1,u)+.015,z=front+(back-front)*t;
      return [centerline(z)+u,z];
    });
    const x=ring.reduce((v,p)=>v+p[0],0)/ring.length,z=ring.reduce((v,p)=>v+p[1],0)/ring.length;
    liftedFlag(x,z,ring,between(.025,.042),pick(cutStones));
  }

  // A closed tube swept around a spatial centreline. Supports both the bent
  // blacksmith's iron and the fine round stems of the plants.
  function wire(points,radii,col,n=6){
    const rings=points.map((p,i)=>{
      const direction=vec(points[Math.min(i+1,points.length-1)]).sub(vec(points[Math.max(0,i-1)])).normalize();
      const normal=new T.Vector3(0,1,0);
      if(Math.abs(direction.y)>.89)normal.set(1,0,0);
      normal.cross(direction).normalize();
      const binormal=direction.clone().cross(normal).normalize();
      return Array.from({length:n},(_,j)=>vec(p).addScaledVector(normal,Math.cos(j*TAU/n)*radii[i]).addScaledVector(binormal,Math.sin(j*TAU/n)*radii[i]).toArray());
    });
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;
      quad(plain,rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j],tint(col,.88+.14*Math.cos(j*TAU/n)));
    }
  }

  // Hammered, six-sided lantern, outside the east cottage door. The glass
  // joins the illuminated-pane batch so its actual faces contribute local light.
  const cottage=homes[1],mount=localElevation(cottage.paintFrame,-Math.PI*.5,-cottage[2]*.5,0);
  const iron="#3c464c",brightIron="#62675e";
  const u0=-.10,y0=2.39;
  const at=(x,y,z)=>mount(x+u0,y0+y,z+.105);
  const plate=[[-.057,-.17],[-.083,-.115],[-.065,.09],[0,.15],[.063,.09],[.072,-.11],[.047,-.17]];
  for(let i=0;i<plate.length;i++){
    const a=plate[i],b=plate[(i+1)%plate.length];
    tri(plain,at(...a,.014),at(...b,.014),at(0,-.01,.036),iron);
  }
  const bracket=path=>wire(path.map(([y,z])=>at(0,y,z)),path.map(()=>.013),iron,7);
  bracket([[-.005,0],[.028,.19],[.055,.34],[.055,.46],[.026,.52],[-.041,.529],[-.072,.495],[-.06,.468]]);
  bracket([[-.12,.01],[-.086,.10],[-.021,.19],[.02,.29]]);
  const anchor=vec(at(0,-.04,.497)),out=vec(at(.2,0,.49)).sub(vec(at(0,0,.49)));out.y=0;out.normalize();
  const face=new T.Vector3(-out.z,0,out.x);
  const L=(x,y,z)=>anchor.clone().addScaledVector(out,x).addScaledVector(face,z).add(new T.Vector3(0,y,0)).toArray();
  const rim=(r,h)=>Array.from({length:6},(_,j)=>L(Math.cos(j*TAU/6+.26)*r,h,Math.sin(j*TAU/6+.26)*r));
  const band=(bottom,top,col)=>{
    for(let j=0;j<6;j++){const k=(j+1)%6;quad(plain,bottom[j],top[j],top[k],bottom[k],tint(col,.84+.2*Math.cos(j*1.05)));}
  };
  const ring=[];
  for(let i=0;i<=14;i++){
    const a=i*TAU/14;
    ring.push(L(.038*Math.cos(a),-.044+.052*Math.sin(a),0));
  }
  wire(ring,ring.map(()=>.0075),brightIron,6);
  const base=rim(.085,-.48),shoulder=rim(.142,-.246),cap=rim(.159,-.228);
  band(rim(.029,-.516),base,iron);band(base,rim(.090,-.46),brightIron);
  const panesLow=rim(.081,-.46),panesHigh=rim(.133,-.251);
  for(let j=0;j<6;j++){
    const k=(j+1)%6;
    const shades=["#bc8f52","#ddb876","#efcd8a","#ebbe78","#cba36c","#a9875c"];
    // Gradient across the cylinder keeps the warm lamp legible as a volume.
    tri(plain,panesLow[j],panesHigh[j],panesHigh[k],shades[j],null,[shades[(j+1)%6],shades[j],shades[k]]);
    tri(plain,panesLow[j],panesHigh[k],panesLow[k],shades[j],null,[shades[(j+1)%6],shades[k],shades[k]]);
    wire([base[j],shoulder[j]],[.0075,.0095],brightIron,5);
  }
  band(shoulder,cap,iron);band(cap,rim(.059,-.137),"#535c59");band(rim(.059,-.137),rim(.042,-.112),iron);
  band(rim(.052,-.115),rim(.013,-.091),brightIron);

  // Small clusters of flowering thyme in the mortar verge, silver foliage,
  // folded leaves and two-lipped flowers. Growth stays outside the walk route.
  const herbs=["#4d5c50","#596654","#4e6052","#5b6c5e"],bracts=["#736d78","#827c83","#898e89","#687181"];
  function thyme(x,z) {
    if(roadGap(x,z)<.19 || blocked(x,z,.03))return;
    const y=groundAt(x,z)-.012;
    const stems=3+Math.floor(random()*6),size=between(.64,1.11);
    for(let a=0;a<stems;a++){
      const direction=a*2.4+random()*.45,dx=Math.cos(direction),dz=Math.sin(direction);
      const h=between(.11,.25)*size,lean=between(.045,.15)*size;
      const shoot=t=>[x+dx*lean*t*(.55+.45*t),y+h*t,z+dz*lean*t*(.55+.45*t)];
      wire([shoot(0),shoot(.49),shoot(1)],[.0058,.0037,.0016],"#62614e",4);
      for(let node=1;node<5;node++)for(const side of [-1,1]){
        const t=node*.17,root=vec(shoot(t)),sa=direction+side*1.14+node*.28;
        const along=new T.Vector3(Math.cos(sa),.47,Math.sin(sa)),across=new T.Vector3(-Math.sin(sa),0,Math.cos(sa));
        const len=between(.029,.061),c=pick(herbs),ridge=root.clone().addScaledVector(along,len*.5);ridge.y+=.008;
        const left=root.clone().addScaledVector(along,len*.45).addScaledVector(across,len*.21),right=root.clone().addScaledVector(along,len*.47).addScaledVector(across,-len*.21),end=root.clone().addScaledVector(along,len);
        tri(plain,root.toArray(),left.toArray(),ridge.toArray(),tint(c,1.16));tri(plain,left.toArray(),end.toArray(),ridge.toArray(),c);
        tri(plain,root.toArray(),ridge.toArray(),right.toArray(),tint(c,.83));tri(plain,ridge.toArray(),end.toArray(),right.toArray(),tint(c,.94));
      }
      for(let f=0;f<5;f++){
        const b=vec(shoot(.79+f*.042)),ang=f*2.4+direction;
        const d=new T.Vector3(Math.cos(ang),.26,Math.sin(ang)),s=new T.Vector3(-d.z,0,d.x);
        const cup=b.clone().addScaledVector(d,.013),lip=cup.clone().addScaledVector(d,.012),c=pick(bracts);
        tri(plain,b.toArray(),cup.clone().addScaledVector(s,.009).toArray(),lip.toArray(),c);
        tri(plain,b.toArray(),lip.toArray(),cup.clone().addScaledVector(s,-.008).toArray(),tint(c,.81));
      }
    }
  }
  for(const [a,b] of [[[-3.29,14.58],[-2.30,12.43]],[[-5.79,15.93],[-6.15,18.81]],[[1.34,10.24],[1.50,7.91]],[[-2.2,2.95],[-4.1,3.00]]]){
    for(let i=0;i<12;i++){
      const t=random();thyme(a[0]+(b[0]-a[0])*t+between(-.11,.11),a[1]+(b[1]-a[1])*t+between(-.10,.10));
    }
  }
  // The tools are rigid on the apron, even where the cottage wall bows out.
  // Along and outside are measured from the actual lane-facing wall.
  function apron(home){
    const wall=localElevation(home.paintFrame,Math.PI/2,home[2]/2,0);
    const center=vec(wall(0,0,0)),along=vec(wall(.6,0,0)).sub(center);
    along.y=0;along.normalize();
    const outside=new T.Vector3(-along.z,0,along.x);
    const at=(s,h,q)=>{
      const v=center.clone().addScaledVector(along,s).addScaledVector(outside,q);
      v.y=groundAt(v.x,v.z)+h;return v.toArray();
    };
    function rigid(s,q,height=0){
      const o=vec(at(s,height,q));
      return (x,y,z)=>o.clone().addScaledVector(along,x).addScaledVector(outside,z).add(new T.Vector3(0,y,0)).toArray();
    }
    return {at,wall,rigid,along,outside};
  }
  const obstacles=[];
  function solid(origin,along,outside,hw,hd){
    obstacles.push({origin:vec(origin),along,outside,hw,hd});
  }
  const obstructs=(x,z)=>obstacles.some(o=>{
    const dx=x-o.origin.x,dz=z-o.origin.z;
    return Math.abs(dx*o.along.x+dz*o.along.z)<o.hw+.20&&Math.abs(dx*o.outside.x+dz*o.outside.z)<o.hd+.20;
  });
  function oakFace(points,coords,col) {
    const tone=tint(col,1.30);
    for(const order of [[0,1,2],[0,2,3]]){
      const [i,j,k]=order;
      tri(oak,points[i],points[j],points[k],tone,[...coords[i],...coords[j],...coords[k]]);
    }
  }
  function plinth(f,x,y,z,w,h,d,col){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h;
    function face(vertices,u,v,tone){
      const coords=[[0,0],[u,0],[u,v],[0,v]].map(([s,q])=>w>h?[q+x,s+z]:[s+x,q+z]);
      oakFace(vertices,coords,tone);
    }
    face([f(a,y,r),f(b,y,r),f(b,t,r),f(a,t,r)],w,h,col);
    face([f(b,y,l),f(a,y,l),f(a,t,l),f(b,t,l)],w,h,tint(col,.79));
    face([f(b,y,r),f(b,y,l),f(b,t,l),f(b,t,r)],d,h,tint(col,.87));
    face([f(a,y,l),f(a,y,r),f(a,t,r),f(a,t,l)],d,h,tint(col,.92));
    face([f(a,t,r),f(b,t,r),f(b,t,l),f(a,t,l)],w,d,tint(col,1.1));
  }
  // Coopers work to the swell of the barrel. The stave courses, hoops and
  // grain slivers use the same bulging profile, including on the side cask.
  const yard=apron(homes[2]);
  const stavePalette=["#655845","#77634b","#625646","#8a7053","#716450","#7b6854","#685a4f"];
  function cask(f,height,rad,open,n) {
    const swell=t=>rad*(.79+.21*Math.pow(Math.max(0,Math.sin(t*Math.PI)),.84));
    const position=(a,t,lift=0)=>f(Math.cos(a)*(swell(t)+lift),t*height,Math.sin(a)*(swell(t)+lift));
    const phase=between(0,TAU),cuts=[0,.18,.40,.61,.82,1];
    const golds=[];
    for(let j=0;j<n;j++){
      const a=j/n*TAU+phase+.008,b=(j+1)/n*TAU+phase-.008,mid=(a+b)*.5;
      const colour=pick(stavePalette);golds.push(colour);
      const offset=(j*.381)%1;
      const grainUV=(angle,t)=>[offset+(angle-a)*rad*1.14,t*height*.91+phase*.47+offset*.64];
      for(let k=0;k<cuts.length-1;k++){
        const t=cuts[k],v=cuts[k+1];
        oakFace([position(a,t),position(a,v),position(mid,v,.003),position(mid,t,.003)],[grainUV(a,t),grainUV(a,v),grainUV(mid,v),grainUV(mid,t)],colour);
        oakFace([position(mid,t,.003),position(mid,v,.003),position(b,v),position(b,t)],[grainUV(mid,t),grainUV(mid,v),grainUV(b,v),grainUV(b,t)],tint(colour,1.09));
        quad(plain,position(b,t),position(b,v),position(b+.018,v,-.01),position(b+.018,t,-.01),tint(colour,.48));
      }
      for(let mark=0;mark<3;mark++){
        const theta=between(a+.02,b-.02),lo=between(.07,.67),hi=Math.min(.95,lo+between(.09,.28));
        const k=(lo+hi)/2,drift=between(-.009,.009);
        tri(plain,position(theta,lo,.005),position(theta+drift+.009,k,.006),position(theta+drift,hi,.005),tint(colour,mark%2?.81:1.23));
      }
      quad(plain,position(a,1),position(b,1),position(b,1,-.024),position(a,1,-.024),tint(colour,1.32));
      if(open)quad(plain,position(a,1,-.024),position(b,1,-.024),position(b,.18,-.025),position(a,.18,-.025),tint(colour,.62));
    }
    const ironTones=["#4a5051","#525553","#51575a","#404b50"];
    for(const t of (height>.72?[.052,.25,.73,.91]:[.075,.82])){
      for(let j=0;j<n;j++){
        const a=j/n*TAU+phase,b=(j+1)/n*TAU+phase,h=.031/height;
        quad(plain,position(a,t,.008),position(a,t+h,.009),position(b,t+h,.009),position(b,t,.008),ironTones[(j+1)%4]);
        quad(plain,position(a,t+h,.009),position(a,t+h,.001),position(b,t+h,.001),position(b,t+h,.009),"#686b66");
      }
    }
    const r=swell(open?.19:1)-.024,headY=(open?.19:.989)*height;
    for(let board=0;board<5;board++){
      for(let k=0;k<4;k++){
        const xa=-r+(board+k/4)*2*r/5+(k===0?.002:0);
        const xb=-r+(board+(k+1)/4)*2*r/5-(k===3?.002:0);
        const za=Math.sqrt(Math.max(0,r*r-xa*xa)),zb=Math.sqrt(Math.max(0,r*r-xb*xb));
        const headUV=(x,z)=>[x*1.22+board*.68,z*.88+phase];
        oakFace([f(xa,headY,za),f(xb,headY,zb),f(xb,headY,-zb),f(xa,headY,-za)],[headUV(xa,za),headUV(xb,zb),headUV(xb,-zb),headUV(xa,-za)],tint(golds[board],open?.38:1.15));
      }
    }
    if(!open){const plug=[];for(let i=0;i<9;i++)plug.push(f(r*.38+Math.cos(i*TAU/9)*.023,headY+.003,r*.11+Math.sin(i*TAU/9)*.023));
      for(let i=1;i<plug.length-1;i++)tri(plain,plug[0],plug[i+1],plug[i],"#4d483b");}
  }
  const closed=yard.rigid(-1.02,.53,-.009),tub=yard.rigid(-.40,.57,-.008);
  cask(closed,.94,.326,false,19);cask(tub,.49,.246,true,16);
  solid(closed(0,0,0),yard.along,yard.outside,.309,.31);
  solid(tub(0,0,0),yard.along,yard.outside,.225,.229);
  // A third cask is cradled on two chocks, its headed end facing the lane.
  const horse=yard.rigid(-1.91,.48,0),skew=.38;
  const horizontal=(x,y,z)=>{
    const axis=y-.335;
    return horse(x*Math.cos(skew)+axis*Math.sin(skew),.305+z,-x*Math.sin(skew)+axis*Math.cos(skew));
  };
  plinth(horse,-.13,-.004,0,.096,.10,.46,"#584e42");
  plinth(horse,.13,-.004,0,.096,.10,.46,"#625747");
  cask(horizontal,.67,.263,false,18);
  solid(horse(0,0,0),yard.along,yard.outside,.36,.37);
  // A loose iron hoop leans against the stonework behind the tubs.
  const loose=yard.rigid(-.12,.16,.01),hoop=[];
  for(let j=0;j<=32;j++){const a=j*TAU/32;hoop.push(loose(.298*Math.cos(a),.31+.304*Math.sin(a),.07-.07*Math.sin(a)));}
  wire(hoop,hoop.map(()=>.0115),"#606365",5);

  // At the bakehouse, the split timber presents pale, irregular end grain to
  // the lane. Its dark bark continues around the back of each wedge.
  const bakery=apron(homes[0]),crib=bakery.rigid(-.93,.44,-.012);
  for(const side of [-1,1]){
    plinth(crib,side*.51,0,0,.073,.62,.09,"#655b4c");
    plinth(crib,side*.51,0,.20,.071,.56,.08,"#675c4c");
  }
  plinth(crib,0,.02,.16,1.04,.092,.065,"#766555");
  plinth(crib,0,.02,-.15,1.04,.092,.065,"#766555");
  const bark=["#544c42","#514b46","#645748","#61584c","#685547"];
  const grain=["#9c8162","#a18764","#92765a","#a68c6b"];
  for(let row=0;row<4;row++)for(let i=0;i<6-row;i++){
    const cx=(i-(5-row)*.5)*.157+between(-.01,.01),cy=.161+.105*row+between(-.011,.01);
    const r=between(.079,.093),angle=between(-.55,.55)*Math.PI,front=between(.189,.253),back=between(-.188,-.143);
    const poly=[[-.70,-.43],[-1,.23],[-.57,.77],[.05,1.0],[.79,.63],[.99,-.08],[.52,-.62]];
    const cut=(p,d,k=1)=>crib(cx+(p[0]*Math.cos(angle)-p[1]*Math.sin(angle))*r*k,cy+(p[0]*Math.sin(angle)+p[1]*Math.cos(angle))*r*k,d);
    const faceCol=pick(grain),outer=pick(bark),middle=crib(cx,cy,front+.002);
    for(let j=0;j<poly.length;j++){
      const a=poly[j],b=poly[(j+1)%poly.length];
      const strip=pot=>[j*.082+cx,pot+cy];
      const face=[cut(b,front),cut(a,front),cut(a,back,.93),cut(b,back,.93)];
      const uv=[strip(front),[j*.082+cx-.07,front+cy],[j*.082+cx-.07,back+cy],strip(back)];
      oakFace(face,uv,j===6?tint(faceCol,.81):tint(outer,.99+.10*Math.sin(j)));
      tri(plain,cut(b,front),middle,cut(a,front),tint(faceCol,.88+.09*Math.sin(j+row)));
      if(j<5)for(const scale of [.36,.63,.86])quad(plain,cut(a,front+.003,scale),cut(b,front+.003,scale),cut(b,front+.003,scale-.037),cut(a,front+.003,scale-.035),tint(faceCol,.69+.12*scale));
      if(j===3)tri(plain,cut(a,front+.004,.28),cut(a,front+.004,.91),cut([a[0]+.062,a[1]],front+.004,.77),tint(faceCol,.48));
    }
  }
  solid(crib(0,0,.04),bakery.along,bakery.outside,.55,.25);
  const peel=bakery.rigid(-1.61,.32,.012);
  const P=(x,h,t)=>peel(x+h*.088,h,t+.14-h*.143);
  const blade=[[-.14,.057],[-.157,.17],[-.141,.29],[-.076,.37],[-.035,.413],[.033,.413],[.102,.338],[.148,.28],[.15,.119],[.112,.025],[-.081,.012]];
  for(let i=0;i<blade.length;i++){
    const a=blade[i],b=blade[(i+1)%blade.length];
    tri(oak,P(...a,.023),P(...b,.023),P(.004,.208,.032),tint("#a58c67",1.3+.12*Math.sin(i*.8)),[a[0]+.48,a[1]+.27,b[0]+.48,b[1]+.27,.484,.478]);
    quad(plain,P(...b,.023),P(...a,.023),P(...a,-.004),P(...b,-.004),"#736450");
  }
  for(let j=-1;j<=1;j++){
    const x=j*.069;wire([P(x,.065,.03),P(x+.007,.19,.035),P(x-.003,.335,.03)],[.002,.0035,.001],j===0?"#b6a17e":"#7d705b",4);
  }
  wire([P(0,.37,.014),P(0,.52,.01),P(.009,1.26,.012),P(.004,1.47,.010)],[.026,.018,.014,.024],"#917b5b",8);

  // A forged loaf sign projects out above the tools. Slashes are inset dark
  // creases with a warm lip, visible from either direction of the street.
  const sign=(outward,h,thick)=>bakery.wall(-1.49+thick,2.42+h,.13+outward);
  wire([sign(0,.25,0),sign(.30,.25,0),sign(.65,.28,0),sign(.80,.26,0),sign(.84,.20,0),sign(.81,.17,0)].map(v=>v),[.018,.017,.017,.015,.014,.011],"#4f5553",7);
  wire([sign(.015,.03,0),sign(.15,.055,0),sign(.26,.14,0),sign(.35,.25,0)],[.014,.013,.012,.013],"#575a54",6);
  for(const q of [.29,.68])wire([sign(q,.255,0),sign(q,.106,0)],[.009,.008],"#615e51",6);
  const loaf=[[.20,.028],[.23,.071],[.29,.121],[.38,.151],[.52,.157],[.65,.135],[.73,.097],[.776,.048],[.773,.012],[.72,-.013],[.27,-.017],[.21,-.004]];
  for(const side of [-1,1]){
    for(let j=0;j<loaf.length;j++){
      const a=loaf[j],b=loaf[(j+1)%loaf.length];
      tri(plain,sign(a[0],a[1],side*.017),sign(b[0],b[1],side*.017),sign(.482,.056,side*.044),tint("#a78d60",1+.14*Math.sin(j*.63)));
      if(side===1)quad(plain,sign(a[0],a[1],-.017),sign(b[0],b[1],-.017),sign(b[0],b[1],.017),sign(a[0],a[1],.017),"#665c4b");
    }
    for(const q of [.365,.468,.572]){
      const c=side*.045;
      tri(plain,sign(q,.106,c),sign(q+.052,.033,c),sign(q+.034,.085,c),"#605641");
    }
  }
  return {lantern:vec(L(0,-.34,0)),crossing:new T.Vector3(centerline(12.4),groundAt(centerline(12.4),12.4),12.4),
    cooperage:vec(closed(0,.56,0)),bakehouse:vec(crib(0,.69,0)),
    bakeryFront:bakery.outside,cooperFront:yard.outside,obstructs};
}
