/* Register pigment on optical rays and estimate the three covariance axes
   of each Gaussian from the local paint flow and the depth of its surface. */
function sampleGaussianPigment(options){
  const {T,compact,aspect,image,pixels,healedImage,membership,sw,sh,srgb,
    right,up,direction,frontPosition,halfWidth,halfHeight,axialAt,alongRay,projector,observations}=options;
  const cols=compact?218:324,rows=Math.round(cols/aspect);
  const capacity=3*cols*rows+observations.reduce((sum,view)=>sum+view.width*view.height,0);
  const centers=new Float32Array(3*capacity),axesU=new Float32Array(3*capacity),axesV=new Float32Array(3*capacity);
  const axesN=new Float32Array(3*capacity),colors=new Float32Array(3*capacity),uv=new Float32Array(2*capacity);
  const opacity=new Float32Array(capacity),sideOnly=new Float32Array(capacity);
  const prominence=new Float32Array(capacity);
  const {clamp}=T.MathUtils;
  let seed=1831989,count=0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function jitter(key){
    const h=Math.imul(key^(key>>>16),0x45d9f3b);
    return ((Math.imul(h^(h>>>16),0x45d9f3b)>>>0)/4294967296)*2-1;
  }
  const iw=image.width,ih=image.height;
  const index=(x,y,w,h)=>4*(clamp(y|0,0,h-1)*w+clamp(x|0,0,w-1));
  function luminance(x,y){
    const n=index(x,y,iw,ih);
    return .23*pixels[n]+.62*pixels[n+1]+.15*pixels[n+2];
  }
  const gridDepth=new Float32Array(cols*rows),vaultPixel=new Uint8Array(cols*rows);
  const fieldIndex=(u,v)=>clamp(Math.floor(v*rows),0,rows-1)*cols+clamp(Math.floor(u*cols),0,cols-1);
  // The depth capture resolves fine holes in the actual canopy. Restore
  // continuous pigment depth where the painted silhouette extends beyond
  // a twig, and keep exposed portions of the sky on the distant vault.
  function vault(u,v){
    return 103/Math.hypot(1,(2*u-1)*halfWidth,(1-2*v)*halfHeight);
  }
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const u=(c+.5)/cols,v=(r+.5)/rows;
    let z=axialAt(u,v);
    const mi=index(u*sw,v*sh,sw,sh),pi=index(u*iw,v*ih,iw,ih);
    const warm=pixels[pi]+19>pixels[pi+2];
    const tree=membership[mi+1]>180 && (warm||pixels[pi+1]<77);
    if(tree && z>44){
      let valid=0,total=0;
      for(const d of [.007,.016,.033,.061]){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4,other=axialAt(u+d*Math.cos(a),v+d*Math.sin(a));
          if(other>5&&other<40){total+=other;valid++;}
        }
        if(valid>1)break;
      }
      z=valid?total/valid:21.3+1.8*Math.sin(v*8.2);
    }else if(!tree && membership[mi]>160){
      z=vault(u,v);vaultPixel[r*cols+c]=1;
    }
    gridDepth[r*cols+c]=z;
  }
  function registeredDepth(u,v){
    const k=fieldIndex(u,v);
    if(vaultPixel[k])return vault(u,v);
    const z=gridDepth[k],actual=axialAt(u,v);
    return Math.abs(actual-z)<Math.max(.48,z*.043)?(actual*.66+z*.34):z;
  }
  const center=new T.Vector3(),ray=new T.Vector3(),du=new T.Vector3(),dv=new T.Vector3();
  const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),col=new T.Vector3();
  const projected=new T.Vector3();
  function emit(u,v,angle,major,minor,thickness,alpha,viewClass,accent){
    const ca=Math.cos(angle),sa=Math.sin(angle);
    a.copy(du).multiplyScalar(ca).addScaledVector(dv,sa);
    b.copy(dv).multiplyScalar(ca).addScaledVector(du,-sa);
    n.crossVectors(a,b).normalize().multiplyScalar(thickness);
    center.toArray(centers,3*count);
    a.multiplyScalar(major).toArray(axesU,3*count);
    b.multiplyScalar(minor).toArray(axesV,3*count);
    n.toArray(axesN,3*count);col.toArray(colors,3*count);
    uv[2*count]=u;uv[2*count+1]=1-v;sideOnly[count]=viewClass;
    prominence[count]=accent;opacity[count++]=alpha;
  }
  // Bottom-up light gradients define the least-changing direction of pigment.
  // Accumulating an orientation tensor prevents noisy changes at brush edges.
  const taps=[[0,0],[.62,.35],[-.45,.76]];
  function deposit(u,v,detail){
    const x=u*iw,y=v*ih,z=registeredDepth(u,v),pixelStep=compact?2.35:1.75;
    let gxx=0,gyy=0,gxy=0;
    for(const [dx,dy] of taps){
      const xx=x+dx*pixelStep,yy=y+dy*pixelStep;
      const gx=luminance(xx+pixelStep,yy)-luminance(xx-pixelStep,yy);
      const gy=luminance(xx,yy-pixelStep)-luminance(xx,yy+pixelStep);
      gxx+=gx*gx;gyy+=gy*gy;gxy+=gx*gy;
    }
    const contrast=Math.min(1,Math.sqrt(gxx+gyy)/117);
    // Coordinates span one sample cell in each direction, evaluated on
    // the neighbouring surface. A depth jump is a contour, not a slope.
    const span=2*z*halfWidth/cols,step=1/cols,ystep=1/rows;
    function slope(zp,zm){
      const limit=Math.max(span*2.8,.13);
      const hi=Math.abs(zp-z)<limit,lo=Math.abs(zm-z)<limit;
      return hi&&lo?(zp-zm)*.5:hi?zp-z:lo?z-zm:0;
    }
    const zp=registeredDepth(u+step,v),zm=registeredDepth(u-step,v);
    const zt=registeredDepth(u,v-ystep),zb=registeredDepth(u,v+ystep);
    const dzx=slope(zp,zm),dzy=slope(zt,zb);
    ray.copy(direction).addScaledVector(right,(2*u-1)*halfWidth).addScaledVector(up,(1-2*v)*halfHeight);
    du.copy(right).multiplyScalar(span).addScaledVector(ray,dzx);
    dv.copy(up).multiplyScalar(2*z*halfHeight/rows).addScaledVector(ray,dzy);
    const ix=index(x,y,iw,ih),lift=(detail?.028:.004)*span;
    alongRay(u,v,z-lift,center);
    col.set(srgb[pixels[ix]],srgb[pixels[ix+1]],srgb[pixels[ix+2]]);
    const angle=.5*Math.atan2(2*gxy,gxx-gyy)+Math.PI*.5+(rand()-.5)*.31;
    const scale=detail?.64+.14*rand():.94+.12*rand();
    // Trace features in the pigment itself: cold highlights on an edge,
    // warm star centres and the near side of a genuine depth discontinuity.
    const light=luminance(x,y),ring=6*pixelStep;
    const surround=.25*(luminance(x-ring,y)+luminance(x+ring,y)+luminance(x,y+ring)+luminance(x,y-ring));
    const ridge=clamp((light-surround-2)/58,0,1);
    const gold=clamp((pixels[ix]-.92*pixels[ix+2]-13)/92,0,1)*clamp((light-86)/104,0,1);
    const rim=clamp((Math.max(zp,zm,zt,zb)-z)/(.15*z),0,1);
    const accent=clamp(.04+.27*contrast*contrast+.37*ridge+.57*gold+.42*rim*(.32+.68*contrast),0,1);
    emit(u,v,angle,(.92+.46*contrast)*scale,(.80-.24*contrast)*scale,
      span*(.24+.12*contrast)*scale,detail?.79:.95,-1,accent);
    return contrast;
  }
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const u=(c+.5+(r%2===0?.09:-.09)+(rand()-.5)*.54)/cols;
    const v=(r+.5+(rand()-.5)*.60)/rows;
    const contrast=deposit(u,v,false);
    if(rand()<.05+.27*contrast){
      deposit((c+.12+.76*rand())/cols,(r+.12+.76*rand())/rows,true);
    }
    const mi=index(u*sw,v*sh,sw,sh);
    if(v<.73 && gridDepth[r*cols+c]<69 && (membership[mi+1]>125||membership[mi]>150)){
      const z=vault(u,v)+1.2,span=2*z*halfWidth/cols;
      col.set(srgb[healedImage.data[mi]],srgb[healedImage.data[mi+1]],srgb[healedImage.data[mi+2]]);
      alongRay(u,v,z,center);du.copy(right).multiplyScalar(span);dv.copy(up).multiplyScalar(span);
      emit(u,v,Math.sin(v*12+u*14)*.9,1.08,.90,span*.27,.93,1,.07);
    }
  }
  const primaryCount=count;
  // Each oblique survey records newly exposed walls, the far side of
  // branches and sky outside the original aperture. Its view class
  // controls how much this observation contributes from a new direction.
  for(const [observation,view] of observations.entries()){
    const {width,height,rgb,zrgba,camera}=view;
    const sx=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
    const sy=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    const fwd=camera.getWorldDirection(new T.Vector3());
    const hh=Math.tan(camera.fov*Math.PI/360),hw=hh*aspect;
    const depthAt=(i,j)=>{
      const k=index(i,j,width,height);
      return 235*(zrgba[k]/255+zrgba[k+1]/65025);
    };
    const luma=k=>.23*rgb[k]+.62*rgb[k+1]+.15*rgb[k+2];
    for(let row=1;row<height-1;row++)for(let c=1;c<width-1;c++){
      const z=depthAt(c,row);if(z<1.2||z>139)continue;
      const u=(c+.5)/width,v=(row+.5)/height;
      ray.copy(fwd).addScaledVector(sx,(2*u-1)*hw).addScaledVector(sy,(2*v-1)*hh);
      center.copy(camera.position).addScaledVector(ray,z);
      const axial=(center.x-frontPosition.x)*direction.x+(center.y-frontPosition.y)*direction.y+(center.z-frontPosition.z)*direction.z;
      projected.copy(center).project(projector);
      const inside=axial>0&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1;
      const ix=4*(row*width+c);
      const flank=Math.abs(u-.5)>.42||v>.92;
      const stride=z>70?(view.outer?2:(compact||flank)?2:1):z>54||view.outer?2:inside||z<39?1:2;
      if((row+Math.floor(c/stride)%2)%stride!==0||c%stride!==0)continue;
      col.set(srgb[rgb[ix]],srgb[rgb[ix+1]],srgb[rgb[ix+2]]);
      const span=2*z*hw/width;
      const zp=depthAt(c+1,row),zm=depthAt(c-1,row),zt=depthAt(c,row+1),zb=depthAt(c,row-1);
      const dx=(zp-zm)*.5,dy=(zt-zb)*.5;
      du.copy(sx).multiplyScalar(span).addScaledVector(ray,Math.abs(dx)<2.4*span?dx:0);
      dv.copy(sy).multiplyScalar(span).addScaledVector(ray,Math.abs(dy)<2.4*span?dy:0);
      const light=luma(ix),west=luma(ix-4),east=luma(ix+4);
      const north=luma(ix+4*width),south=luma(ix-4*width);
      const edge=clamp(Math.hypot(east-west,north-south)/47,0,1);
      const ridge=clamp((light-(west+east+north+south)*.25)/20,0,1);
      const gold=clamp((rgb[ix]-.92*rgb[ix+2]-13)/92,0,1)*clamp((light-70)/85,0,1);
      const rim=clamp((Math.max(zp,zm,zt,zb)-z)/(.15*z),0,1);
      const accent=clamp(.04+.28*edge*edge+.35*ridge+.58*gold+.45*rim*(.32+.68*edge),0,1);
      // A captured pixel represents a small patch on this surface. Place
      // its sample within that patch and preserve sharp silhouette edges.
      const key=(row*width+c)*11+observation*298183;
      const shift=(.30-.10*rim)*stride;
      center.addScaledVector(du,jitter(key+117)*shift).addScaledVector(dv,jitter(key+392817)*shift);
      projected.copy(center).project(projector);
      const pu=clamp(.5+.5*projected.x,0,1),pv=clamp(.5-.5*projected.y,0,1);
      emit(pu,pv,(rand()-.5)*2.3,.98*stride,.78*stride,.33*span*stride,.94,2+observation,accent);
    }
  }
  const trim=(array,n)=>array.slice(0,count*n);
  return {count,primaryCount,centers:trim(centers,3),axesU:trim(axesU,3),axesV:trim(axesV,3),
    axesN:trim(axesN,3),colors:trim(colors,3),opacity:trim(opacity,1),uv:trim(uv,2),sideOnly:trim(sideOnly,1),
    prominence:trim(prominence,1)};
}
