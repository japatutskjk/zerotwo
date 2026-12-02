import {Routes,PermissionFlagsBits} from 'discord.js';
import {getEvent,ownTeam,findTeam} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {userError} from '../../services/chatPrompt.js';
import {updateMember} from './teamService.js';
import {requireAccess} from './access.js';

const changes=new Map(),scans=new Set();
export async function recruitmentTeam(m,e,role){
 const staff=(await requireAccess(m.guild,m.author.id,m.channel)).admin||m.member?.permissions?.has(PermissionFlagsBits.Administrator);
 const team=role?findTeam(e,role):ownTeam(e,m.author.id);
 if(!team){throw userError(staff?'Informe o cargo da equipe. Use zero.gincana recrutar @cargo ou zero.gincana adicionar @membro @cargo.':'Você precisa liderar uma equipe.');}
 if(!staff&&team.leaderId!==m.author.id)throw userError('Você só pode recrutar para a equipe que lidera.');
 return team;
}
export async function leaveWithRole(guild,eid,tid,uid,commit){
 const key=guild.id+':'+uid;
 if(changes.has(key))throw userError('Já existe uma alteração de equipe em andamento para esta pessoa.');
 changes.set(key,tid);
 try{
  const e=getEvent(guild.id),team=e?.teams.find(t=>t.id===tid);
  if(!team||e.id!==eid||!team.members.includes(uid))throw userError('A pessoa já não pertence a esta equipe.');
  if(!team.roleId)return commit();
  const member=await guild.members.fetch({user:uid,force:true}).catch(err=>{if(Number(err.code)!==10007)throw err;return null;});
  const had=member?.roles.cache.has(team.roleId);
  if(had)await member.roles.remove(team.roleId,'Saída confirmada da equipe');
  try{return await commit();}catch(err){if(had&&getEvent(guild.id)?.teams.find(t=>t.id===tid)?.members.includes(uid))await member.roles.add(team.roleId,'Saída não concluída');throw err;}
 }finally{changes.delete(key);}
}
export async function joinWithRole(guild,eid,tid,uid,commit,{existing=false}={}){
 const key=guild.id+':'+uid;if(changes.has(key))throw userError('Esta entrada já está sendo processada.');changes.set(key,tid);
 try{
  const member=await guild.members.fetch({user:uid,force:true});
  const e=getEvent(guild.id),t=e?.teams.find(t=>t.id===tid);
  if(e?.id!==eid||!t?.roleId||!readGincanaConfig(guild.id).enabled||e.emergency?.active||['finished','archived'].includes(e.status))throw userError('Equipe indisponível para entrada.');
  if(member.user.bot)throw userError('Bots não podem participar da gincana.');
  const other=e.teams.find(x=>x.id!==tid&&(x.members.includes(uid)||member.roles.cache.has(x.roleId)));
  if(other)throw userError('A pessoa ainda pertence à equipe '+other.name+'. Para mover diretamente, use zero.gincana equipe #'+other.number+' transferir <@'+uid+'> #'+t.number+'.');
  if(!existing&&t.members.includes(uid))throw userError('Essa pessoa já pertence à equipe.');
  if(!t.members.includes(uid)&&t.members.length>=(t.maxMembers??readGincanaConfig(guild.id).maxMembersPerTeam))throw userError('A equipe está cheia.');
  const had=member.roles.cache.has(t.roleId);
  if(!had)await member.roles.add(t.roleId,'Entrada aprovada na gincana');
  try{return await commit();}catch(error){if(!had&&!getEvent(guild.id)?.teams.find(x=>x.id===tid)?.members.includes(uid))await member.roles.remove(t.roleId,'Entrada não confirmada');throw error;}
 }finally{changes.delete(key);}
}
export async function addByRole(m,args){
 if(args.length<2)throw userError('Use zero.gincana adicionar @membro @cargoDaEquipe.');
 const uid=/^(?:<@!?(\d{17,20})>|(\d{17,20}))$/.exec(args[0]);
 if(!uid)throw userError('Mencione o membro ou envie seu ID.');
 const e=getEvent(m.guildId);if(!e)throw userError('Abra uma gincana primeiro.');
 const t=await recruitmentTeam(m,e,args.slice(1).join(' ')),id=uid[1]||uid[2];
 await joinWithRole(m.guild,e.id,t.id,id,async()=>{const fresh=getEvent(m.guildId);if(fresh?.id!==e.id)throw userError('A gincana mudou.');await recruitmentTeam(m,fresh,args.slice(1).join(' '));return updateMember(m.guildId,e.id,t.id,'add',id);});
 await m.reply({content:'<@'+id+'> entrou na equipe **'+t.name+'** e recebeu o cargo.',allowedMentions:{parse:[]}});
}
const fingerprint=e=>JSON.stringify(e.teams.map(t=>[t.id,t.roleId,t.members,t.leaderId,t.viceId,t.provisionRevision]));
export async function reconcileRoster(guild){
 const gid=guild.id,e=getEvent(gid);
 if(scans.has(gid)||!e||['finished','archived'].includes(e.status)||!readGincanaConfig(gid).enabled||!e.teams.length||e.teams.some(t=>!t.roleId))return;
 const busy=()=>[...changes.keys()].some(k=>k.startsWith(gid+':'));
 if(busy())return;scans.add(gid);
 try{
  const before=fingerprint(e),roles=await guild.roles.fetch();if(e.teams.some(t=>!roles.has(t.roleId)))return;
  const present=new Set(),byTeam=new Map(e.teams.map(t=>[t.id,new Set()]));let after='0';
  for(;;){const batch=await guild.client.rest.get(Routes.guildMembers(gid),{query:new URLSearchParams({after,limit:'1000'})});for(const m of batch){if(m.user.bot)continue;present.add(m.user.id);const teams=e.teams.filter(t=>m.roles.includes(t.roleId));const team=teams.length>1?teams.find(t=>t.members.includes(m.user.id)):teams[0];if(team)byTeam.get(team.id).add(m.user.id);}if(batch.length<1000)break;after=batch.at(-1).user.id;}
  const live=getEvent(gid);if(!live||live.id!==e.id||fingerprint(live)!==before||busy())return;
  const updated=new Map();
  for(const t of live.teams){
   const ids=byTeam.get(t.id);
   const pending=live.outbox.some(j=>j.type==='team_sync'&&j.teamId===t.id&&j.revision===t.provisionRevision&&['processing','pending'].includes(j.status));
   if(pending){
    // Preserve additions/removals that the bot still has to deliver, without blocking unrelated departures.
    const job=live.outbox.find(j=>j.type==='team_sync'&&j.teamId===t.id&&j.revision===t.provisionRevision&&['processing','pending'].includes(j.status));
    for(const id of job.memberAdds||[])if(present.has(id)&&t.members.includes(id)&&!live.teams.some(other=>other.id!==t.id&&byTeam.get(other.id).has(id)))ids.add(id);
    for(const id of job.memberRemoves||[])if(!t.members.includes(id))ids.delete(id);
   }
   if(ids.size!==t.members.length||t.members.some(id=>!ids.has(id)))updated.set(t.id,[...ids]);
  }
  if(updated.size)changeEvents(gid,events=>{const target=events.find(v=>v.id===e.id);for(const t of target.teams){if(!updated.has(t.id))continue;t.members=updated.get(t.id);if(!t.members.includes(t.leaderId))t.leaderId=null;if(!t.members.includes(t.viceId))t.viceId=null;}});
 }finally{scans.delete(gid);}
}
export function startRosterSync(client){const scan=async()=>{for(const guild of client.guilds.cache.values())try{await reconcileRoster(guild);}catch(err){console.error('Falha ao conferir cargos da gincana',guild.id,err.code||err.name);}};void scan();setInterval(scan,60000).unref();}
