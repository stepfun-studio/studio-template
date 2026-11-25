import {CloudRain,Sun,Snowflake,Play,Pause,ImageDown,RotateCw,ArrowLeft,ArrowUp,ArrowRight,ArrowDown,Moon,MoveUpRight,Store,Camera,Video,Square,Download,X,createElement} from 'lucide';
const GLYPHS=Object.freeze({'cloud-rain':CloudRain,sun:Sun,snowflake:Snowflake,play:Play,pause:Pause,'image-down':ImageDown,'rotate-cw':RotateCw,'arrow-left':ArrowLeft,'arrow-up':ArrowUp,'arrow-right':ArrowRight,'arrow-down':ArrowDown,moon:Moon,'move-up-right':MoveUpRight,store:Store,camera:Camera,video:Video,square:Square,download:Download,x:X});
export function icon(name,size=18){
  if(!Object.hasOwn(GLYPHS,name))throw new Error(`Unknown icon: ${name}`);
  const [tag,attrs,children]=GLYPHS[name];
  return createElement([tag,{...attrs,width:size,height:size,'aria-hidden':'true',focusable:'false','data-icon':name},children]);
}
