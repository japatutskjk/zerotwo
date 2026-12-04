import {syncFunctionRoles} from './functionRoles.js';
import {positionCreatedChannel} from './channelPosition.js';
import {ensureTeamCategory} from './setupInfrastructure.js';
import {createHash} from 'node:crypto';
import {AuditLogEvent,ChannelType,PermissionFlagsBits as P,MessageFlags,ButtonBuilder,ButtonStyle,StringSelectMenuBuilder} from 'discord.js';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {getEvent} from '../../services/gincanaService.js';
import {readGincanaConfig,isGincanaAdmin} from '../../services/guildConfig.js';
import {fiveWrite} from './gincanaFiveService.js';
import {operation} from './operationContext.js';
import {processOutbox,mutateEffect} from './outboxService.js';
import {provisionTeam,diagnoseTeam} from './provisioningService.js';
import {container,text,row,payload,separator} from '../../services/panels.js';
import {emoji,emojis} from '../../services/emojis.js';
import {userError} from '../../services/chatPrompt.js';
import {enqueueReviewSync} from './gincanaFiveState.js';

const digest=v=>createHash('sha256').update(v).digest('hex').slice(0,24);
const current=(gid,eid)=>readEvents(gid).find(e=>e.id===eid);
const teamState=(gid,eid,tid)=>{const e=current(gid,eid),t=[...(e?.teams||[]),...(e?.deletedTeams||[])].find(t=>t.id===tid);if(!t)throw userError('Equipe indisponível.');return {e,t};};
const saveTeam=(gid,eid,tid,fn)=>operation({type:'five-team-resource'},()=>changeEvents(gid,list=>{const e=list.find(v=>v.id===eid),t=[...e.teams,...e.deletedTeams].find(v=>v.id===tid);fn(t);}));
const channelFetch=async(g,id)=>{try{return id?await g.channels.fetch(id):null;}catch(error){if(Number(error.code)===10003)return null;throw error;}};
const active=new Map();
async function reviewOverwrites(g,e,t){
 const c=readGincanaConfig(g.id),deleted=e.deletedTeams.some(v=>v.id===t.id),users=[g.ownerId,c.adminUserId,...(c.presenterIds||[]),...(deleted?[]:[t.leaderId,t.viceId])].filter(Boolean),owner=process.env.OWNER_ID?.trim();
 if(owner){try{await g.members.fetch({user:owner,force:true});users.push(owner);}catch(error){if(Number(error.code)!==10007)throw error;}}
 const allow=[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks],entries=[{id:g.id,type:0,allow:[],deny:[P.ViewChannel]}];
 for(const id of new Set([c.adminRoleId,...c.teamProvisioning.staffRoleIds].filter(Boolean)))entries.push({id,type:0,allow});
 for(const id of new Set(users))entries.push({id,type:1,allow});entries.push({id:g.client.user.id,type:1,allow:[...allow,P.ManageChannels]});return [...new Map(entries.map(v=>[v.id,v])).values()];
}
export async function ensureFiveReviewChannel(g,eid,tid){
 const key=`${g.id}:${eid}:${tid}`;if(active.has(key))return active.get(key);
 const work=(async()=>{
  let {e,t}=teamState(g.id,eid,tid);if(e.gincanaFlowVersion!==1)throw userError('Esta equipe não pertence ao novo modelo da gincana.');
  if(!e.deletedTeams.some(v=>v.id===tid))await ensureTeamCategory(g);
  const c=readGincanaConfig(g.id),me=await g.members.fetchMe({force:true});if(!me.permissions.has([P.ManageChannels,P.ViewChannel]))throw userError('O bot precisa Gerenciar canais e Ver canal para preparar as solicitações.');
  let ch=await channelFetch(g,t.reviewChannelId);
  if(t.reviewChannelId&&!ch)throw userError('O canal de solicitações foi removido. A administração precisa revisar os recursos da equipe antes de publicar novos pedidos.');
  if(ch&&(ch.guildId!==g.id||ch.type!==ChannelType.GuildText||t.reviewOwnerKey!==`${eid}:${tid}`))throw userError('O canal não tem um vínculo válido com esta equipe. Nenhuma permissão foi alterada.');
  if(!ch){
   if(e.deletedTeams.some(v=>v.id===tid))return null;
   if(t.reviewClaim){const logs=await g.fetchAuditLogs({type:AuditLogEvent.ChannelCreate,limit:100}),matches=[...logs.entries.values()].filter(v=>v.reason===t.reviewClaim.marker&&v.executorId===g.client.user.id),found=[];for(const log of matches){const candidate=await channelFetch(g,log.targetId);if(candidate?.guildId===g.id&&candidate.type===ChannelType.GuildText)found.push(candidate);}if(found.length!==1)throw userError('A criação do canal de solicitações ficou incerta. Confira a auditoria; nenhum canal será duplicado.');ch=found[0];}
   else{const marker=`zero-two-review:${g.id}:${eid}:${tid}`;saveTeam(g.id,eid,tid,v=>{v.reviewClaim={marker,at:new Date().toISOString()};});
    try{ch=await g.channels.create({name:`📋・pedidos-${t.name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-')}`.slice(0,100),type:ChannelType.GuildText,position:0,...(c.teamProvisioning.categoryId?{parent:c.teamProvisioning.categoryId}:{}),topic:`Solicitações da Equipe ${t.name} • Liderança e administração`,permissionOverwrites:await reviewOverwrites(g,e,t),reason:marker});}
    catch(error){if([400,403,429].includes(error.status))saveTeam(g.id,eid,tid,v=>{v.reviewClaim=null;});throw error;}}
   saveTeam(g.id,eid,tid,v=>{v.reviewChannelId=ch.id;v.reviewOwnerKey=`${eid}:${tid}`;v.reviewClaim=null;v.reviewPositionPending=true;});
  }
  ({e,t}=teamState(g.id,eid,tid));if(t.reviewPositionPending){await positionCreatedChannel(g,ch);saveTeam(g.id,eid,tid,v=>{v.reviewPositionPending=false;});}const signature=()=>JSON.stringify([teamState(g.id,eid,tid).t.leaderId,teamState(g.id,eid,tid).t.viceId,teamState(g.id,eid,tid).e.deletedTeams.some(t=>t.id===tid),readGincanaConfig(g.id)]),expected=signature(),overwrites=await reviewOverwrites(g,e,t);
  if(signature()!==expected)throw userError('A liderança ou configuração mudou. A sincronização será repetida antes de liberar o canal.');
  await ch.permissionOverwrites.set(overwrites,'Zero Two: sincronizar liderança e administração da equipe');return ch;
 })();active.set(key,work);try{return await work;}finally{active.delete(key);}
}
export function fiveSignupPayload(e,gid){
 const open=['preparation','running'].includes(e.status)&&e.enrollment.open,leaders=e.teams.filter(t=>t.leaderId).length,box=container(`# ${emoji('friends')} Inscrições • ${e.name}`);
 box.addTextDisplayComponents(text(`> Escolha a equipe em que deseja participar. A liderança ou administração vai analisar sua solicitação.\n\n**Equipes:** ${e.teams.length}/${e.teamCountLimit??5} · **Líderes escolhidos:** ${leaders}/${e.teamCountLimit??5}\n**Inscrições:** ${open?'Abertas':'Fechadas'}`));separator(box);
 box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`s5p:${e.id}:team:${e.enrollment.generation}`).setPlaceholder('Escolha sua equipe').setDisabled(!open).addOptions(e.teams.map(t=>({label:`Equipe ${t.name}`,value:t.id,description:`${t.members.length} integrante(s) · ${t.leaderId?'líder definido':'vaga de líder disponível'}`,emoji:emojis.friends})))));
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`s5p:${e.id}:leader:${e.enrollment.generation}`).setLabel('Quero ser líder').setEmoji(emojis.adminpink).setStyle(ButtonStyle.Secondary).setDisabled(!open||leaders>=e.teams.length),new ButtonBuilder().setCustomId(`s5p:${e.id}:mine:${e.enrollment.generation}`).setLabel('Minha inscrição').setEmoji(emojis.user).setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId(`s5p:${e.id}:home:${e.enrollment.generation}`).setLabel('Explorar a gincana').setEmoji(emojis.trofeurosa).setStyle(ButtonStyle.Primary)));
 box.addTextDisplayComponents(text('-# Uma equipe por pessoa. Há uma vaga de liderança por equipe; administradores avaliam esses pedidos.'));return {...payload(box),flags:MessageFlags.IsComponentsV2};
}
export function fiveRequestPayload(e,t,r){
 const pending=r.status==='pending'&&['preparation','running'].includes(e.status)&&e.enrollment.open,status={pending:'Aguardando avaliação',accepted:'Aceito',rejected:'Recusado',closed:r.reason||'Vaga encerrada',cancelled:'Cancelado pela pessoa'}[r.status],box=container(`# ${emoji('receipt')} Solicitação • Equipe ${t.name}`);
 box.addTextDisplayComponents(text(`**Pessoa:** <@${r.userId}>\n**Pedido:** ${r.kind==='leader'?'Quero ser líder':'Entrada na equipe'}\n**Situação:** ${status}\n> ${r.kind==='leader'?'Somente administradores podem escolher um líder.':'Líder, vice ou administradores podem avaliar este pedido.'}`));separator(box);
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`r5p:${e.id}:${r.id}:accept`).setLabel('Aceitar').setEmoji(emojis.confirmacao).setStyle(ButtonStyle.Success).setDisabled(!pending),new ButtonBuilder().setCustomId(`r5p:${e.id}:${r.id}:reject`).setLabel('Recusar').setEmoji(emojis.x2).setStyle(ButtonStyle.Secondary).setDisabled(!pending)));
 return {...payload(box),flags:MessageFlags.IsComponentsV2};
}
export async function validateFivePublicChannel(g,id){
 const channel=await channelFetch(g,id),me=await g.members.fetchMe({force:true}),everyone=g.roles.everyone||await g.roles.fetch(g.id);
 if(!channel?.send||channel.guildId!==g.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(channel.type))throw userError('Escolha o canal público em `zero.gincana canais` → Inscrições públicas → Salvar canais.');
 if(!channel.permissionsFor(everyone)?.has(P.ViewChannel))throw userError('O canal de inscrições precisa ser visível para os membros. Escolha outro em `zero.gincana canais`.');
 if(!channel.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks]))throw userError('O bot precisa Ver canal, Enviar mensagens, Ler histórico e Inserir links no canal de inscrições.');return channel;
}
async function messageFetch(ch,id){try{return id?await ch.messages.fetch(id):null;}catch(error){if(Number(error.code)===10008)return null;throw error;}}
async function deliverCard(g,item,{channel,body,tag}){
 let message=await messageFetch(channel,item.messageId);
 if(message&&message.author?.id!==g.client.user.id)throw userError('A mensagem vinculada não pertence ao Zero Two.');
 if(!message&&item.deliveryStartedAt){const recent=await channel.messages.fetch({limit:100});message=recent.find(v=>v.author?.id===g.client.user.id&&JSON.stringify(v.components||[]).includes(tag));if(!message&&Date.now()-Date.parse(item.deliveryStartedAt)>240000)return {repair:true};}
 if(message)await message.edit(body);else{mutateEffect(g.id,item.key,v=>{v.deliveryStartedAt??=new Date().toISOString();v.channelId=channel.id;});try{message=await channel.send({...body,nonce:digest(item.key),enforceNonce:true});}catch(error){if(!item.deliveryStartedAt&&[400,403,404,429].includes(error.status))mutateEffect(g.id,item.key,v=>{v.deliveryStartedAt=null;});throw error;}}
 const currentTask=current(g.id,item.eventId)?.outbox.find(v=>v.key===item.key);return {messageId:message.id,pending:currentTask?.revision!==item.revision,nextAttemptAt:Date.now()+1000};
}
export async function deliverFiveSignup(g,item){const e=current(g.id,item.eventId),c=readGincanaConfig(g.id);if(e?.gincanaFlowVersion!==1||!e.enrollment.publicationEnabled||item.generation!==e.enrollment.generation)return {skipped:true};if(!c.enabled)return {waiting:true,resetAttempts:true};const id=item.channelId||c.registration.channelId;if(!id)return {waiting:true,resetAttempts:true};if(id!==c.registration.channelId)return {repair:true};const channel=await validateFivePublicChannel(g,id);if(readGincanaConfig(g.id).registration.channelId!==id)return {repair:true};const fresh=current(g.id,item.eventId);if(!readGincanaConfig(g.id).enabled)return {waiting:true,resetAttempts:true};if(fresh?.enrollment.generation!==item.generation)return {skipped:true};return deliverCard(g,item,{channel,body:fiveSignupPayload(fresh,g.id),tag:`s5p:${e.id}:team:${e.enrollment.generation}`});}
export async function deliverFiveRequest(g,item){if(!readGincanaConfig(g.id).enabled||current(g.id,item.eventId)?.emergency?.active)return {waiting:true,resetAttempts:true};const e=current(g.id,item.eventId),r=e?.enrollment?.requests.find(v=>v.id===item.requestId),t=r&&[...e.teams,...e.deletedTeams].find(t=>t.id===r.teamId);if(!r||!t)return {skipped:true};const channel=await ensureFiveReviewChannel(g,e.id,t.id);if(!channel)return {skipped:true};const fresh=current(g.id,e.id),request=fresh.enrollment.requests.find(v=>v.id===r.id),team=[...fresh.teams,...fresh.deletedTeams].find(v=>v.id===t.id);return deliverCard(g,item,{channel,body:fiveRequestPayload(fresh,team,request),tag:`r5p:${e.id}:${r.id}:`});}
export async function deliverFiveReview(g,item){await ensureFiveReviewChannel(g,item.eventId,item.teamId);const task=current(g.id,item.eventId)?.outbox.find(v=>v.key===item.key);return task?.revision!==item.revision?{pending:true,nextAttemptAt:Date.now()+1000}:{};}
export const fiveHandlers=g=>({five_signup:item=>deliverFiveSignup(g,item),five_request:item=>deliverFiveRequest(g,item),five_review_sync:item=>deliverFiveReview(g,item)});
export const flushFive=g=>{ return syncFunctionRoles(g).then(() => processOutbox(g.id,{team_sync:item=>provisionTeam(g,item),...fiveHandlers(g)},{limit:50})); };
const aclVersions=new Map();
export function refreshFiveAccess(g){const c=readGincanaConfig(g.id),signature=JSON.stringify([g.ownerId,c.adminUserId,c.adminRoleId,c.presenterIds,c.teamProvisioning.staffRoleIds]);if(aclVersions.get(g.id)===signature)return;operation({},()=>changeEvents(g.id,list=>{for(const e of list)if(e.gincanaFlowVersion===1)for(const t of [...e.teams,...e.deletedTeams])if(t.reviewChannelId)enqueueReviewSync(e,g.id,t.id);}));aclVersions.set(g.id,signature);}
export async function repairFiveResources(g,eid,tid,ctx){
 const {t}=teamState(g.id,eid,tid),known=t.reviewChannelId,room=await channelFetch(g,known);
 if(room&&(room.guildId!==g.id||room.type!==ChannelType.GuildText||t.reviewOwnerKey!==`${eid}:${tid}`))throw userError('O canal de solicitações não tem um vínculo válido. Nenhuma permissão foi alterada.');
 const member=await g.members.fetch({user:ctx.actorId,force:true});if(!member||member.user.bot||!await isGincanaAdmin(g,ctx.actorId))throw userError('Somente administradores atuais podem reparar os recursos.');
 return fiveWrite(g.id,eid,{...ctx,admin:true,provisioning:true,type:'five-team-repair'},e=>{const team=e.teams.find(t=>t.id===tid);if(!team||team.reviewChannelId!==known)throw userError('Os recursos mudaram. Revise antes de reparar.');
  if(known&&!room){team.reviewChannelId=null;team.reviewOwnerKey=null;team.reviewClaim=null;}
  team.repairRevision=(team.repairRevision||0)+1;enqueueReviewSync(e,g.id,tid);
  for(const task of e.outbox.filter(o=>o.type==='five_request'&&e.enrollment.requests.some(r=>r.id===o.requestId&&r.teamId===tid))){if(known&&!room){task.messageId=null;task.channelId=null;task.deliveryStartedAt=null;}if(task.status!=='processing'){task.status='pending';task.attempts=0;task.nextAttemptAt=0;}task.revision=(task.revision||0)+1;}
 });
}

// Reconcile saved guild bindings before publishing; never adopt resources by name.
export async function validateFiveResources(g,eid){
 const event=current(g.id,eid),configStamp=JSON.stringify(readGincanaConfig(g.id));
 if(!event)throw userError('A gincana não está disponível. Abra o painel novamente.');
 for(const saved of event.teams){
  const signature=t=>JSON.stringify([t.roleId,t.textChannelId,t.reviewChannelId,t.provisionRevision,t.members,t.resources,t.reviewOwnerKey]);
  const expected=signature(saved);
  if(saved.resources?.ownerKey!==`${eid}:${saved.id}`)throw userError(`Equipe ${saved.name}: vínculo dos recursos não confirmado. Use \`zero.gincana\` → Equipes → Preparar recursos novamente.`);
  const diagnosis=await diagnoseTeam(g,eid,saved.id),review=await channelFetch(g,saved.reviewChannelId);
  if(!review)diagnosis.issues.push('Canal de solicitações ausente.');
  else if(review.guildId!==g.id||review.type!==ChannelType.GuildText||saved.reviewOwnerKey!==`${eid}:${saved.id}`||(!review.permissionOverwrites.cache.get(g.id)?.deny.has(P.ViewChannel)||review.permissionOverwrites.cache.get(g.id)?.allow.has(P.ViewChannel)))diagnosis.issues.push('Vínculo ou privacidade do canal de solicitações inválido.');
  if(diagnosis.issues.length)throw userError(`Equipe ${saved.name}: ${diagnosis.issues.join(' ')} Use \`zero.gincana\` → Equipes → Preparar recursos novamente. Os recursos já vinculados serão reaproveitados.`);
  saveTeam(g.id,eid,saved.id,t=>{if(signature(t)!==expected||JSON.stringify(readGincanaConfig(g.id))!==configStamp)throw userError('A equipe ou configuração mudou durante a conferência. Publique novamente.');t.provisionStatus='ready';t.provisionError=null;});
 }
}
