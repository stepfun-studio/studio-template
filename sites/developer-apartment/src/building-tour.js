import { ROOMS } from './data.js';

// One clip, nine continuous room paths. The camera changes rooms only while a
// short paper-coloured transition fully covers the frame (never a visible teleport).
export function planBuildingTour(routes){
  const intro=4,fade=.45;let cursor=intro;
  const chapters=routes.map((route,index)=>{
    const duration=Math.max(index===8?20:14,route.duration*.46)+fade*2;
    const chapter={index,route,start:cursor,end:cursor+duration,duration};cursor+=duration;return chapter;
  });
  const stops=ROOMS.map(r=>({name:[`${r.no} · ${r.name}`,`${r.no} · ${r.name}`]}));
  return {scope:'building',duration:cursor,intro,chapters,stops,
    sample(seconds){
      const t=Math.max(0,Math.min(cursor,seconds));
      if(t<intro)return {floor:-1,stop:0,progress:t/cursor,introProgress:t/intro,fade:Math.max(0,(t-intro+fade)/fade)};
      const c=chapters.find(c=>t<c.end)||chapters.at(-1),elapsed=t-c.start;
      const u=Math.max(0,Math.min(1,(elapsed-fade)/(c.duration-fade*2)));
      const pose=c.route.sample(u*c.route.duration);
      const opacity=Math.max(0,1-elapsed/fade,c.index<8?(elapsed-c.duration+fade)/fade:0);
      return {...pose,floor:c.index,localStop:pose.stop,stop:c.index,progress:t/cursor,fade:Math.min(1,opacity)};
    },
  };
}
