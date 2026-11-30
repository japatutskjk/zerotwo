import {randomUUID,randomInt,createHash} from 'node:crypto';
import {changeEvents,readEvents} from '../../services/gincanaStore.js';
import {getEvent,findTeam} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {operation} from './operationContext.js';
import {userError} from '../../services/chatPrompt.js';
import {validateMissionWindow} from './dateValidation.js';

export const eventById=(guildId,eventId)=>readEvents(guildId).find(e=>e.id===eventId);
export const registrationPolicy=guildId=>({channelId:null,limit:200,waitlistEnabled:true,groupsEnabled:false,...readGincanaConfig(guildId).registration});
export const registrationFor=(event,guildId)=>event.registration||{schemaVersion:1,status:'closed',limit:registrationPolicy(guildId).limit,opensAt:null,closesAt:null,rules:'Uma pessoa por equipe. Sorteio individual, sem vantagem por grupo.',entries:[],groups:[],draws:[],nextSequence:1};
const active=entry=>['registered','waitlisted'].includes(entry.status);
const inTeam=(event,id)=>event.teams.find(t=>t.members.includes(id));
export const occupied=(event,registration)=>new Set([...event.teams.flatMap(t=>t.members),...registration.entries.filter(e=>e.status==='registered').map(e=>e.userId)]).size;
export function registrationOpen(event,registration,now=Date.now()){return !event?.emergency?.active&&event?.status==='preparation'&&registration.status==='open'&&!registration.distributed&&(!registration.opensAt||now>=Date.parse(registration.opensAt))&&(!registration.closesAt||now<Date.parse(registration.closesAt));}
function write(guildId,eventId,ctx,fn,{provisioning=false}={}){
 return operation({...ctx,provisioning},()=>changeEvents(guildId,events=>{
  const event=events.find(e=>e.id===eventId);if(!event||getEvent(guildId)?.id!==eventId)throw userError('A edição corrente mudou. Abra o painel novamente.');
  if(!readGincanaConfig(guildId).enabled)throw userError('A gincana está desativada.');
  if(event.emergency?.active)throw userError('Gincana em manutenção.');
  if(event.status!=='preparation')throw userError('Inscrições e sorteio só podem mudar durante a preparação.');
  event.registration??=structuredClone(registrationFor(event,guildId));return fn(event,event.registration,registrationPolicy(guildId));
 }));
}
function staff(ctx){if(!ctx.admin)throw userError('Somente administradores da gincana podem gerenciar inscrições.');}
function requireOpen(event,reg,now){if(!registrationOpen(event,reg,now))throw userError('Inscrições fechadas, fora do período ou já distribuídas.');}
export function configureRegistration(guildId,eventId,patch,ctx){staff(ctx);return write(guildId,eventId,{...ctx,type:'registration-configure'},(event,reg,policy)=>{
 if(reg.distributed)throw userError('Distribuição já confirmada; configuração preservada.');
 const limit=Number(patch.limit);if(!Number.isInteger(limit)||limit<1||limit>Math.min(1250,policy.limit)||limit<occupied(event,reg))throw userError('Limite inválido ou abaixo das vagas já ocupadas; respeite o teto definido pelo dono.');
 validateMissionWindow(patch.opensAt||null,patch.closesAt||null);const rules=String(patch.rules||'').trim();if(rules.length>400)throw userError('Regras limitadas a 400 caracteres.');
 Object.assign(reg,{limit,opensAt:patch.opensAt?new Date(patch.opensAt).toISOString():null,closesAt:patch.closesAt?new Date(patch.closesAt).toISOString():null,rules});
 });}
export function setRegistrationState(guildId,eventId,status,ctx){staff(ctx);if(!['open','closed'].includes(status))throw userError('Estado inválido.');return write(guildId,eventId,{...ctx,type:'registration-'+status},(event,reg)=>{if(reg.distributed&&status==='open')throw userError('Distribuição oficial já concluída; não reabrir inscrições silenciosamente.');reg.status=status;});}
function addEntry(event,reg,policy,userId,preferences={},now){
 if(inTeam(event,userId))throw userError('Você já pertence a uma equipe desta edição.');
 if(reg.entries.some(e=>e.userId===userId&&(active(e)||e.status==='assigned')))throw userError('Já existe inscrição ou distribuição para esta pessoa.');
 const waiting=occupied(event,reg)>=reg.limit||reg.entries.some(e=>e.status==='waitlisted');
 if(waiting&&!policy.waitlistEnabled)throw userError('Vagas esgotadas e fila de espera desativada.');
 const availability=String(preferences.availability||'').trim();if(availability.length>200)throw userError('Disponibilidade limitada a 200 caracteres.');
 const entry={id:randomUUID(),userId,sequence:reg.nextSequence++,status:waiting?'waitlisted':'registered',at:new Date(now).toISOString(),leadershipInterest:preferences.leadershipInterest===true,availability,pinnedTeamId:null};reg.entries.push(entry);return entry.id;
}
export function joinRegistration(guildId,eventId,ctx,preferences={}, {now=Date.now()}={}){return write(guildId,eventId,{...ctx,type:'registration-join'},(event,reg,policy)=>{requireOpen(event,reg,now);return addEntry(event,reg,policy,ctx.actorId,preferences,now);});}
export function updateRegistrationPreferences(guildId,eventId,preferences,ctx){return write(guildId,eventId,{...ctx,type:'registration-preferences'},(event,reg)=>{const entry=reg.entries.find(e=>e.userId===ctx.actorId&&active(e));if(!entry)throw userError('Inscreva-se antes de atualizar preferências.');const availability=String(preferences.availability||'').trim();if(availability.length>200)throw userError('Disponibilidade limitada a 200 caracteres.');entry.availability=availability;entry.leadershipInterest=preferences.leadershipInterest===true;});}
export function withdrawRegistration(guildId,eventId,ctx){return write(guildId,eventId,{...ctx,type:'registration-withdraw'},(event,reg)=>{const entry=reg.entries.find(e=>e.userId===ctx.actorId&&active(e));if(!entry)throw userError('Nenhuma inscrição pendente para desistir.');entry.status='withdrawn';entry.withdrawnAt=new Date().toISOString();});}
export async function eligibleMembers(guild,ids){
 const result=new Set(),queue=[...new Set(ids)];let cursor=0;
 await Promise.all(Array.from({length:Math.min(6,queue.length)},async()=>{while(cursor<queue.length){const id=queue[cursor++];try{const m=await guild.members.fetch({user:id,force:true});if(m&&!m.user.bot)result.add(id);}catch(error){if(Number(error.code)!==10007)throw error;}}}));return result;
}
export function reconcileRegistrations(guildId,eventId,eligible,ctx,{now=Date.now(),reviewedIds=null}={}){return write(guildId,eventId,{...ctx,type:'registration-reconcile'},(event,reg)=>{
 if(reg.distributed)return;
 for(const entry of reg.entries.filter(active)){
  if(reviewedIds&&!reviewedIds.has(entry.userId))continue;
  const team=inTeam(event,entry.userId);if(team){entry.status='assigned';entry.teamId=team.id;}
  else if(!eligible.has(entry.userId)){entry.status='ineligible';entry.reviewedAt=new Date(now).toISOString();}
 }
 const promoted=[];for(const entry of reg.entries.filter(e=>e.status==='waitlisted').sort((a,b)=>a.sequence-b.sequence)){if(occupied(event,reg)>=reg.limit)break;if(eligible.has(entry.userId)&&!inTeam(event,entry.userId)){entry.status='registered';entry.promotedAt=new Date(now).toISOString();promoted.push(entry.userId);}}
 return promoted;
 });}
export async function reconcileQueue(guild,eventId,ctx){const event=eventById(guild.id,eventId);if(!event?.registration||event.status!=='preparation'||event.registration.distributed)return[];const candidates=event.registration.entries.filter(active).map(e=>e.userId),eligible=await eligibleMembers(guild,candidates);return reconcileRegistrations(guild.id,eventId,eligible,ctx,{reviewedIds:new Set(candidates)});}
export function pinRegistration(guildId,eventId,userId,teamId,ctx){staff(ctx);return write(guildId,eventId,{...ctx,type:'registration-pin'},(event,reg)=>{
 const entry=reg.entries.find(e=>e.userId===userId&&e.status==='registered');if(!entry)throw userError('Pessoa precisa estar inscrita com vaga confirmada.');
 if(teamId)findTeam(event,teamId);entry.pinnedTeamId=teamId||null;
 });}
export function drawFingerprint(event,guildId){const reg=registrationFor(event,guildId);return createHash('sha256').update(JSON.stringify({status:event.status,cap:readGincanaConfig(guildId).maxMembersPerTeam,limit:reg.limit,distributed:!!reg.distributed,entries:reg.entries.map(e=>({id:e.id,userId:e.userId,sequence:e.sequence,status:e.status,pinnedTeamId:e.pinnedTeamId})),teams:event.teams.map(t=>({id:t.id,number:t.number,members:t.members,leaderId:t.leaderId,viceId:t.viceId}))})).digest('hex');}
export function previewDraw(guildId,eventId,eligible,ctx,{now=Date.now(),random=()=>randomInt(0x100000000)/0x100000000}={}){staff(ctx);return write(guildId,eventId,{...ctx,type:'registration-draw-preview'},(event,reg)=>{
 if(reg.status!=='closed'||reg.distributed)throw userError('Feche as inscrições antes do sorteio; distribuição não pode ser repetida.');
 if(event.teams.length<2)throw userError('Crie pelo menos duas equipes antes de sortear.');
 const entries=reg.entries.filter(e=>e.status==='registered');if(!entries.length)throw userError('Nenhum inscrito elegível com vaga.');
 if(entries.some(e=>!eligible.has(e.userId)||inTeam(event,e.userId)))throw userError('Elegibilidade mudou. Reconcilie a fila e gere nova prévia.');
 const cap=Math.min(50,readGincanaConfig(guildId).maxMembersPerTeam||50),sizes=new Map(event.teams.map(t=>[t.id,t.members.length])),assignments=[];
 if(entries.length>event.teams.reduce((n,t)=>n+Math.max(0,(t.maxMembers??cap)-t.members.length),0))throw userError('Não há vagas nas equipes para todos os inscritos confirmados.');
 for(const entry of entries.filter(e=>e.pinnedTeamId)){if(!sizes.has(entry.pinnedTeamId)||sizes.get(entry.pinnedTeamId)>=(event.teams.find(t=>t.id===entry.pinnedTeamId)?.maxMembers??cap))throw userError('Inscrição fixada em equipe inválida/lotada.');sizes.set(entry.pinnedTeamId,sizes.get(entry.pinnedTeamId)+1);assignments.push({entryId:entry.id,userId:entry.userId,teamId:entry.pinnedTeamId,pinned:true});}
 const shuffled=entries.filter(e=>!e.pinnedTeamId);for(let i=shuffled.length-1;i>0;i--){const value=random();if(!Number.isFinite(value)||value<0||value>=1)throw userError('Aleatoriedade inválida.');const j=Math.floor(value*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 for(const entry of shuffled){const target=event.teams.filter(t=>sizes.get(t.id)<(t.maxMembers??cap)).sort((a,b)=>sizes.get(a.id)-sizes.get(b.id)||a.number-b.number)[0];sizes.set(target.id,sizes.get(target.id)+1);assignments.push({entryId:entry.id,userId:entry.userId,teamId:target.id,pinned:false});}
 const id=randomUUID();reg.drawPreview={id,actorId:ctx.actorId,at:new Date(now).toISOString(),expiresAt:new Date(now+600000).toISOString(),expected:drawFingerprint(event,guildId),assignments,sizes:Object.fromEntries(sizes),status:'preview'};return id;
 });}
export function applyDraw(guildId,eventId,previewId,eligible,ctx,{now=Date.now()}={}){staff(ctx);return write(guildId,eventId,{...ctx,type:'registration-draw-confirm'},(event,reg)=>{
 const p=reg.drawPreview;if(!p||p.id!==previewId||p.actorId!==ctx.actorId||p.status!=='preview'||Date.parse(p.expiresAt)<=now)throw userError('Prévia expirada, já confirmada ou de outra pessoa.');
 if(reg.status!=='closed'||reg.distributed||p.expected!==drawFingerprint(event,guildId))throw userError('Equipe, inscritos ou política mudou. Gere nova prévia.');
 if(p.assignments.some(a=>!eligible.has(a.userId)))throw userError('Participante saiu ou não é elegível; refaça a prévia.');
 const cap=Math.min(50,readGincanaConfig(guildId).maxMembersPerTeam||50);
 for(const a of p.assignments){const team=findTeam(event,a.teamId),entry=reg.entries.find(e=>e.id===a.entryId);if(!entry||entry.status!=='registered'||inTeam(event,a.userId)||team.members.length>=(team.maxMembers??cap))throw userError('Vínculo ou capacidade mudou. Nada será distribuído.');team.members.push(a.userId);event.scores[a.userId]??=0;entry.status='assigned';entry.teamId=team.id;entry.assignedAt=new Date(now).toISOString();}
 p.status='applied';reg.distributed=true;reg.status='closed';reg.draws.push({id:p.id,actorId:ctx.actorId,at:new Date(now).toISOString(),assignments:structuredClone(p.assignments),sizes:structuredClone(p.sizes)});
 event.officialDistribution={drawId:p.id,actorId:ctx.actorId,at:new Date(now).toISOString()};if(event.edition?.template==='myroth'){event.transferLocked=true;event.lastTeamIds=Object.fromEntries(event.teams.flatMap(t=>t.members.map(id=>[id,t.id])));}
 return p.id;
 },{provisioning:true});}
export function requestGroup(guildId,eventId,userIds,ctx,{now=Date.now()}={}){return write(guildId,eventId,{...ctx,type:'registration-group-request'},(event,reg,policy)=>{
 requireOpen(event,reg,now);if(!policy.groupsEnabled)throw userError('Inscrição em grupo não foi habilitada pelo dono.');
 const ids=[...new Set([ctx.actorId,...userIds])];if(ids.length<2||ids.length>10||ids.some(id=>inTeam(event,id)))throw userError('Grupo precisa de 2–10 pessoas sem equipe nesta edição.');
 if(reg.groups.filter(g=>g.status==='pending').length>=100)throw userError('Limite de pedidos em grupo atingido.');
 const id=randomUUID();reg.groups.push({id,actorId:ctx.actorId,userIds:ids,consents:[ctx.actorId],status:'pending',at:new Date(now).toISOString()});return id;
 });}
export function consentGroup(guildId,eventId,groupId,accept,ctx,{now=Date.now()}={}){return write(guildId,eventId,{...ctx,type:'registration-group-consent'},(event,reg,policy)=>{
 const group=reg.groups.find(g=>g.id===groupId&&g.status==='pending');if(!group||!group.userIds.includes(ctx.actorId))throw userError('Convite não encontrado.');
 if(!accept){group.status='declined';group.declinedBy=ctx.actorId;return;}
 requireOpen(event,reg,now);if(!policy.groupsEnabled)throw userError('Grupos foram desativados pelo dono.');if(inTeam(event,ctx.actorId))throw userError('Você já pertence a uma equipe.');if(!group.consents.includes(ctx.actorId))group.consents.push(ctx.actorId);
 });}
export function decideGroup(guildId,eventId,groupId,approve,eligible,ctx,{now=Date.now()}={}){staff(ctx);return write(guildId,eventId,{...ctx,type:'registration-group-review'},(event,reg,policy)=>{
 const group=reg.groups.find(g=>g.id===groupId&&g.status==='pending');if(!group)throw userError('Pedido já decidido ou inexistente.');
 if(approve){requireOpen(event,reg,now);if(!policy.groupsEnabled||group.userIds.some(id=>!group.consents.includes(id)||!eligible.has(id)||inTeam(event,id)))throw userError('Falta consentimento/elegibilidade ou política foi revogada.');
  for(const id of group.userIds)if(!reg.entries.some(e=>e.userId===id&&active(e)))addEntry(event,reg,policy,id,{},now);
 }
 group.status=approve?'approved':'denied';group.decidedBy=ctx.actorId;group.decidedAt=new Date(now).toISOString();
 });}
export function registrationCsv(event,guildId){const reg=registrationFor(event,guildId),cell=value=>{let s=String(value??'');if(/^[=+\-@\t\r]/.test(s)||/^\d{17,20}$/.test(s))s="'"+s;return'"'+s.replaceAll('"','""')+'"';};return '\uFEFF'+[['user_id','status','sequence','team_number','leadership_interest'],...reg.entries.map(e=>[e.userId,e.status,e.sequence,event.teams.find(t=>t.id===(e.teamId||e.pinnedTeamId))?.number||'',e.leadershipInterest?'sim':'nao'])].map(r=>r.map(cell).join(',')).join('\r\n');}
