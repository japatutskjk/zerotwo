import {ranking,isRankingFrozen} from './rankingService.js';
import {privacyAlias} from './privacyRules.js';

export function topPortraits(event,teamId,{snapshot,admin=false}={}) {
  const visible=snapshot ?? (!admin && isRankingFrozen(event)?event.scoreboard?.snapshot:event);
  return ranking(visible,'membros',teamId).slice(0,5).map(({id})=>privacyAlias(event,id)?null:id);
}

const images=new Map();
async function png(url) {
  if(!url || new URL(url).hostname!=='cdn.discordapp.com')return null;
  if(images.has(url))return images.get(url);
  const task=(async()=>{
    const r=await fetch(url,{signal:AbortSignal.timeout(3500),redirect:'error'});
    if(!r.ok)return null;
    const bytes=Buffer.from(await r.arrayBuffer());
    return bytes.length<=131072 && bytes.readUInt32BE(0)===0x89504e47?'data:image/png;base64,'+bytes.toString('base64'):null;
  })().catch(()=>null);
  if(images.size>=256)images.delete(images.keys().next().value);
  images.set(url,task);
  const result=await task;
  if(!result)images.delete(url);
  return result;
}
export async function resolvePortraits(guild,rows) {
  const size={extension:'png',size:64,forceStatic:true};
  const ids=[...new Set(rows.flatMap(row=>row[2]||[]).filter(Boolean))];
  const icon=png(guild.iconURL?.(size));
  const photos=new Map();
  await Promise.all(ids.map(async id=>{
    try{
      const member=guild.members?.cache?.get(id) ?? await guild.members?.fetch(id);
      photos.set(id,await png(member?.displayAvatarURL(size)));
    }catch{photos.set(id,null);}
  }));
  return {icon:await icon,rows:rows.map(([name,value,users])=>[name,value,users?.map(id=>photos.get(id)||null)])};
}
