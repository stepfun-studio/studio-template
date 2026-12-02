// A tile of ridged oil laid down in one direction. The material bends it into
// the local flow of plaster or chiselled stone before lighting the ridges.
function makePigmentRidges(T) {
  const size=512,board=document.createElement("canvas");
  board.width=board.height=size;
  const g=board.getContext("2d");
  g.fillStyle="rgb(122,125,125)";g.fillRect(0,0,size,size);
  let seed=68472;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let pass=0;pass<3;pass++){
    const count=[860,2700,3600][pass];
    for(let i=0;i<count;i++){
      const x=r()*size,y=r()*size,l=([53,26,14][pass])*(.36+.98*r());
      const w=[7.1,3.4,.98][pass]*(.46+r());
      const drift=(r()-.5)*l*.58,bend=(r()-.5)*l*.22;
      const mid=78+Math.floor(104*r()), chroma=Math.floor(64+132*r());
      const glint=mid+Math.floor(10+42*r());
      const stroke=(ox,oy)=>{
        g.save();g.translate(x+ox,y+oy);
        g.fillStyle="rgb("+mid+","+chroma+","+mid+")";
        g.beginPath();g.moveTo(-w*.48,0);
        g.quadraticCurveTo(bend-w,l*.56,drift-w*.34,l);
        g.lineTo(drift+w*.46,l*.975);
        g.quadraticCurveTo(bend+w*.79,l*.48,w*.52,l*.052);
        g.closePath();g.fill();
        g.lineWidth=Math.max(.55,w*.17);
        g.strokeStyle="rgb("+glint+","+chroma+","+mid+")";
        g.beginPath();g.moveTo(w*.14,l*.11);
        g.quadraticCurveTo(bend+w*.74,l*.49,drift+w*.13,l*.91);g.stroke();
        g.restore();
      };
      stroke(0,0);
      if(x<24)stroke(size,0);if(x>size-24)stroke(-size,0);
      if(y+l>size-1){
        stroke(0,-size);
        if(x<24)stroke(size,-size);if(x>size-24)stroke(-size,-size);
      }
    }
  }
  const texture=new T.CanvasTexture(board);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}
