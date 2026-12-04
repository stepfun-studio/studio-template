// Incoming links may select a room or freeze a cinematic. Once the user navigates
// elsewhere, those directives must not send a reload back to the old room.
const ENTRY_KEYS=['room','mode','view','walk','t','yaw','compile','design','game','music','director','a701','w101','s801','tele'];
export function clearEntryView(hash){
  const params=new URLSearchParams(hash.replace(/^#/,''));
  if(!ENTRY_KEYS.some(key=>params.has(key)))return hash;
  for(const key of ENTRY_KEYS)params.delete(key);
  const rest=params.toString();return rest?'#'+rest:'';
}
