import {queueAnnouncement} from './announcementState.js';
import {queueHallRefresh} from './recognitionViewState.js';
import {randomUUID} from 'node:crypto';
import {AuditLogEvent,PermissionFlagsBits as P} from 'discord.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig,isOwner} from '../../services/guildConfig.js';
import {recognitionEvent,recognitionWrite} from './recognitionDomain.js';
import {operation} from './operationContext.js';
import {proofHash} from './championRules.js';
import {userError} from '../../services/chatPrompt.js';
const update=(gid,eid,sid,fn)=>operation({},()=>changeEvents(gid,es=>{const e=es.find(e=>e.id===eid),d=e?.prizeDelivery?.[sid];if(d)return fn(d,e);}));
export function enqueueFinalPrizes(e,before,gid){
 for(const s of e.history||[]){if(before?.history?.some(v=>v.snapshotId===s.snapshotId)||s.prizes?.status!=='authorized'||s.champion.status!=='determined')continue;
  const plan=s.prizes.plan,team=s.teams.find(t=>t.id===s.champion.teamId);e.prizeDelivery??={};if(e.prizeDelivery[s.snapshotId])continue;
  e.prizeDelivery[s.snapshotId]={snapshotId:s.snapshotId,planId:plan.id,recipients:[...team.members],roleId:plan.roleId||null,roleClaim:null,memberStates:{},status:'pending',receipts:[]};
  e.outbox.push({id:randomUUID(),key:`prize:${s.snapshotId}:${plan.id}`,type:'prize_delivery',guildId:gid,eventId:e.id,snapshotId:s.snapshotId,planId:plan.id,status:'pending',attempts:0,nextAttemptAt:0});
 }
}
export async function assertSymbolicRole(guild,role){const me=await guild.members.fetchMe({force:true});if(!me.permissions.has(P.ManageRoles)||!role||role.guild?.id!==guild.id||role.id===guild.id||role.managed||role.permissions.bitfield!==0n||me.roles.highest.comparePositionTo(role)<=0)throw userError('Cargo simbólico precisa zero permissões, não gerenciado e abaixo do bot com Gerenciar cargos.');return me;}

async function safeRole(guild,id){const role=await guild.roles.fetch(id,{force:true});await assertSymbolicRole(guild,role);return role;}
export async function deliverPrize(guild,item){
 let e=recognitionEvent(guild.id,item.eventId),s=e?.history.find(s=>s.snapshotId===item.snapshotId),d=e?.prizeDelivery?.[item.snapshotId],plan=s?.prizes.plan;
 if(!d||!plan||d.planId!==item.planId)return {skipped:true};
 if(!readGincanaConfig(guild.id).enabled||e.emergency?.active)return {waiting:true,resetAttempts:true};
 if(!['finished','archived'].includes(e.status)||e.history.at(-1)?.snapshotId!==s.snapshotId||!isOwner(guild,plan.authorizedBy))return {repair:true};
 let role;
 if(d.roleId)role=await safeRole(guild,d.roleId);
 else{
  const me=await guild.members.fetchMe({force:true});if(!me.permissions.has(P.ManageRoles))throw userError('Bot sem Gerenciar cargos.');
  if(d.roleClaim){let logs;try{logs=await guild.fetchAuditLogs({type:AuditLogEvent.RoleCreate,limit:100});}catch{return {repair:true};}const entries=[...logs.entries.values()].filter(v=>v.executorId===guild.client.user.id&&v.reason===d.roleClaim.marker);if(entries.length!==1)return {repair:true};role=await safeRole(guild,entries[0].targetId);}
  else{
   const marker=`Zero Two prêmio ${proofHash([guild.id,e.id,s.snapshotId,plan.id]).slice(0,24)}`;update(guild.id,e.id,s.snapshotId,d=>{d.roleClaim={marker,at:new Date().toISOString()};d.status='creating_role';});
   try{role=await guild.roles.create({name:plan.name,permissions:[],mentionable:false,hoist:false,reason:marker});}
   catch(error){if([400,403,429].includes(Number(error.status))||[50013,50001].includes(Number(error.code)))update(guild.id,e.id,s.snapshotId,d=>{d.roleClaim=null;});throw error;}
   await assertSymbolicRole(guild,role);
  }
  update(guild.id,e.id,s.snapshotId,d=>{d.roleId=role.id;d.status='syncing_members';});
 }
 for(const uid of d.recipients){
  e=recognitionEvent(guild.id,e.id);d=e.prizeDelivery[s.snapshotId];
  if(['added','absent','bot'].includes(d.memberStates[uid]))continue;
  if(e.emergency?.active||!readGincanaConfig(guild.id).enabled)return {waiting:true,resetAttempts:true};
  if(e.history.at(-1)?.snapshotId!==s.snapshotId||!['finished','archived'].includes(e.status)||!isOwner(guild,plan.authorizedBy))return {repair:true};
  role=await safeRole(guild,d.roleId);let member;try{member=await guild.members.fetch({user:uid,force:true});}catch(error){if(Number(error.code)===10007){update(guild.id,e.id,s.snapshotId,d=>{d.memberStates[uid]='absent';d.receipts.push({userId:uid,result:'absent',at:new Date().toISOString()});});continue;}throw error;}
  if(member.user.bot){update(guild.id,e.id,s.snapshotId,d=>{d.memberStates[uid]='bot';});continue;}
  await assertSymbolicRole(guild,role);
  const current=recognitionEvent(guild.id,e.id);if(current.emergency?.active||!readGincanaConfig(guild.id).enabled)return {waiting:true,resetAttempts:true};if(current.history.at(-1)?.snapshotId!==s.snapshotId||!['finished','archived'].includes(current.status)||!isOwner(guild,plan.authorizedBy))return {repair:true};
  if(!member.roles.cache.has(role.id))await member.roles.add(role.id,`Zero Two: prêmio autorizado ${plan.id}`);
  update(guild.id,e.id,s.snapshotId,d=>{d.memberStates[uid]='added';d.receipts.push({userId:uid,result:'added',at:new Date().toISOString()});});
 }
 update(guild.id,e.id,s.snapshotId,(d,event)=>{if(d.status==='delivered')return;d.status='delivered';queueHallRefresh(event,guild.id,'prize:'+plan.id);queueAnnouncement(event,guild.id,'custom',{detail:`Cargo simbólico da edição ${event.name}: confirmado para ${Object.values(d.memberStates).filter(v=>v==='added').length} integrante(s); ${Object.values(d.memberStates).filter(v=>v==='absent').length} ausente(s). Resultado preservado no snapshot final.`},readGincanaConfig(guild.id),{key:`prize-confirmed:${s.snapshotId}:${plan.id}`,now:Date.now()});});return {};
}
export async function repairPrize(guild,eid,sid,roleId,reason,ctx){if(!String(reason||'').trim()||reason.length>400)throw userError('Reparação exige motivo privado.');if(roleId){if(!ctx.owner||!isOwner(guild,ctx.actorId))throw userError('Somente dono pode vincular cargo existente.');await safeRole(guild,roleId);}
 return recognitionWrite(guild.id,eid,{...ctx,type:'prize-repair',reason},(e,r)=>{const d=e.prizeDelivery?.[sid],job=e.outbox.find(j=>j.type==='prize_delivery'&&j.snapshotId===sid);if(!d||!job||job.status==='processing'||job.status==='done')throw userError('Prêmio ausente, em processamento ou já entregue.');if(roleId&&d.roleId!==roleId&&Object.values(d.memberStates).includes('added'))throw userError('Parte já recebeu cargo diferente; revisão do dono antes de nova autorização.');if(roleId)d.roleId=roleId;job.status='pending';job.attempts=0;job.nextAttemptAt=0;r.history.push({id:randomUUID(),kind:'prize-repair',snapshotId:sid,roleId:roleId||d.roleId,reason,actorId:ctx.actorId,at:new Date(ctx.now??Date.now()).toISOString()});},{ended:true});
}
