export function snapshotSize(){const factor=3840/Math.max(innerWidth,innerHeight);return{width:Math.round(innerWidth*factor),height:Math.round(innerHeight*factor)}}
export async function downloadSnapshot(canvas,label){
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG capture failed');
 const now=new Date(),pad=n=>String(n).padStart(2,'0'),stamp=`${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${String(now.getMilliseconds()).padStart(3,'0')}`;
 const filename=`羚迁浮境-${label}-${stamp}.png`,url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.hidden=true;document.body.appendChild(link);
 try{link.click()}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 return{filename,width:canvas.width,height:canvas.height,bytes:blob.size};
}
