import {positionCreatedChannel} from './channelPosition.js';
import {createHash} from 'node:crypto';
import {ChannelType,AuditLogEvent,PermissionFlagsBits as P,ButtonBuilder,ButtonStyle,MessageFlags,escapeMarkdown,TextDisplayBuilder} from 'discord.js';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig,isGincanaAdmin} from '../../services/guildConfig.js';
import {container,text,row,payload,separator} from '../../services/panels.js';
import {operation} from './operationContext.js';
import {openPrivateResponse} from './privateResponseVault.js';
import {enqueueGameEffect} from './gameDeliveryState.js';
import {mutateEffect} from './outboxService.js';
import {userError} from '../../services/chatPrompt.js';
import {emoji} from '../../services/emojis.js';

const locks=new Map(),digest=s=>createHash('sha256').update(s).digest('hex').slice(0,24);
const current=(gid,eid)=>readEvents(gid).find(e=>e.id===eid);
const state=(gid,eid,id)=>{const e=current(gid,eid),m=e?.missions.find(m=>m.id===id),room=e?.gameRooms?.[id];if(!m||!room||room.ownerKey!==`${gid}:${eid}:${id}`)throw userError('Sala não vinculada a este mini-jogo.');return {e,m,room};};
const save=(gid,eid,id,change)=>operation({},()=>changeEvents(gid,list=>{const e=list.find(e=>e.id===eid);if(e?.gameRooms?.[id])change(e.gameRooms[id],e);}));
const marker=(g,e,m,r)=>`zero-two-game-room:${g.id}:${e.id}:${m.id}:${r.generation}`;
const topic=(e,m,r)=>`Respostas privadas • ${m.title}\nZero Two • ${digest(r.ownerKey+':'+r.generation)}`;
async function fetchChannel(g,id){try{return id?await g.channels.fetch(id):null;}catch(error){if(Number(error.code)===10003)return null;throw error;}}
async function acl(g){
 const c=readGincanaConfig(g.id),users=[g.ownerId,c.adminUserId,...(c.presenterIds||[])].filter(Boolean),owner=process.env.OWNER_ID?.trim();
 if(owner&&!users.includes(owner)){try{const m=await g.members.fetch({user:owner,force:true});if(m&&!m.user.bot)users.push(owner);}catch(error){if(Number(error.code)!==10007)throw error;}}
 const allow=[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks],result=[{id:g.id,type:0,deny:[P.ViewChannel],allow:[]}];
 if(c.adminRoleId)result.push({id:c.adminRoleId,type:0,allow});for(const id of new Set(users))result.push({id,type:1,allow});result.push({id:g.client.user.id,type:1,allow:[...allow,P.ManageChannels]});return [...new Map(result.map(v=>[v.id,v])).values()];
}
function assertOwned(g,e,m,r,ch){if(ch.guildId!==g.id||ch.type!==ChannelType.GuildText||r.ownerKey!==`${g.id}:${e.id}:${m.id}`||ch.topic!==topic(e,m,r))throw userError('A sala de respostas foi alterada ou não pertence a este jogo. Nenhum canal será apagado ou adotado pelo nome.');}
async function reconcile(g,e,m,r){const logs=await g.fetchAuditLogs({type:AuditLogEvent.ChannelCreate,limit:100}),found=[];for(const entry of logs.entries.values())if(entry.reason===marker(g,e,m,r)&&entry.executorId===g.client.user.id){const ch=await fetchChannel(g,entry.targetId);if(ch){assertOwned(g,e,m,r,ch);found.push(ch);}}if(found.length!==1)throw userError('Criação da sala incerta. Conceda Ver registro de auditoria e use Reparar sala; nenhum canal será duplicado.');return found[0];}
export async function ensureGameRoom(g,eid,id){
 const key=`${g.id}:${eid}:${id}`;if(locks.has(key))return locks.get(key);
 const work=(async()=>{
  let {e,m,room}=state(g.id,eid,id);if(!readGincanaConfig(g.id).enabled)return null;if(!['open','paused'].includes(m.status)||['finished','archived'].includes(e.status))return null;
  let channel=await fetchChannel(g,room.channelId);
  if(room.channelId&&!channel){if(!room.repairRequested)throw userError('A sala de respostas foi apagada. Abra o jogo → Gerenciar jogo → Partida → Reparar sala.');save(g.id,eid,id,r=>{r.channelId=null;r.claim=null;r.phase='pending';});({e,m,room}=state(g.id,eid,id));}
  if(!channel){
   if(room.claim)channel=await reconcile(g,e,m,room);
   else{const me=await g.members.fetchMe({force:true});if(!me.permissions.has(P.ManageChannels))throw userError('O bot precisa Gerenciar canais para criar a sala de respostas.');const c=readGincanaConfig(g.id),overwrites=await acl(g);if(!['open','paused'].includes(state(g.id,eid,id).m.status))return null;
    save(g.id,eid,id,r=>{r.phase='creating';r.claim=new Date().toISOString();});
    try{channel=await g.channels.create({name:`📝・respostas-${m.game.kind}`.slice(0,100),type:ChannelType.GuildText,position:0,...(c.teamProvisioning.categoryId?{parent:c.teamProvisioning.categoryId}:{}),topic:topic(e,m,room),permissionOverwrites:overwrites,reason:marker(g,e,m,room)});}catch(error){if([400,403,429].includes(Number(error.status)))save(g.id,eid,id,r=>{r.claim=null;r.phase='pending';});throw error;}
   }
   save(g.id,eid,id,r=>{r.channelId=channel.id;r.phase='ready';r.claim=null;r.repairRequested=false;r.positionPending=true;});
  }
  ({e,m,room}=state(g.id,eid,id));assertOwned(g,e,m,room,channel);
  if(room.positionPending){await positionCreatedChannel(g,channel);save(g.id,eid,id,r=>{r.positionPending=false;});}
  const categoryId=readGincanaConfig(g.id).teamProvisioning.categoryId;if(categoryId&&channel.parentId!==categoryId){const category=await fetchChannel(g,categoryId);if(category?.guildId!==g.id||category.type!==ChannelType.GuildCategory)throw userError('A categoria dos recursos não está disponível. Configure outra em `zero.config gincana`.');await channel.setParent(categoryId,{lockPermissions:false,reason:'Zero Two: organizar sala temporária de respostas'});}
  if(!['open','paused'].includes(m.status)||['finished','archived'].includes(e.status)){save(g.id,eid,id,(_r,event)=>enqueueGameEffect(event,g.id,'game_room_delete',`game-room-delete:${eid}:${id}`,{missionId:id}));return null;}
  const signature=JSON.stringify([readGincanaConfig(g.id).adminRoleId,readGincanaConfig(g.id).adminUserId,readGincanaConfig(g.id).presenterIds]),overwrites=await acl(g);
  if(signature!==JSON.stringify([readGincanaConfig(g.id).adminRoleId,readGincanaConfig(g.id).adminUserId,readGincanaConfig(g.id).presenterIds]))throw userError('A administração mudou durante a preparação da sala. A sincronização será repetida.');
  await channel.permissionOverwrites.set(overwrites,'Zero Two: respostas visíveis somente à apresentação e administração');
  if(signature!==JSON.stringify([readGincanaConfig(g.id).adminRoleId,readGincanaConfig(g.id).adminUserId,readGincanaConfig(g.id).presenterIds]))throw userError('A apresentação mudou durante a atualização das permissões. Aguarde a nova sincronização.');return channel;
 })();locks.set(key,work);try{return await work;}finally{locks.delete(key);}
}
export async function repairGameRoom(g,eid,id,ctx){if(!await isGincanaAdmin(g,ctx.actorId))throw userError('Somente administradores e apresentadores podem reparar a sala.');const {m}=state(g.id,eid,id);if(!['open','paused'].includes(m.status))throw userError('A sala é preparada quando o mini-jogo está aberto.');save(g.id,eid,id,(room,e)=>{room.repairRequested=true;enqueueGameEffect(e,g.id,'game_room_sync',`game-room:${eid}:${id}`,{missionId:id});});return ensureGameRoom(g,eid,id);}
export async function deleteGameRoom(g,item){
 const {e,m,room}=state(g.id,item.eventId,item.missionId);if(!['closed','cancelled'].includes(m.status)&&!['finished','archived'].includes(e.status))return {skipped:true};if(room.phase==='deleted')return {};
 if(locks.has(`${g.id}:${e.id}:${m.id}`))return {pending:true,nextAttemptAt:Date.now()+2000};
 const channel=room.channelId?await fetchChannel(g,room.channelId):room.claim?await reconcile(g,e,m,room):null;
 if(channel){assertOwned(g,e,m,room,channel);await channel.delete('Zero Two: mini-jogo encerrado; remover somente a sala temporária vinculada');}
 save(g.id,e.id,m.id,r=>{r.phase='deleted';r.deletedAt=new Date().toISOString();});return {};
}
function receiptPayload(e,m,r,body){const box=container('# 📨 Resposta do mini-jogo');box.addTextDisplayComponents(text(`**Jogo:** ${escapeMarkdown(m.title)}\n**Quem enviou:** <@${r.userId}>\n**Equipe:** ${escapeMarkdown([...e.teams,...e.deletedTeams].find(t=>t.id===r.teamId)?.name||'Equipe arquivada')}`));separator(box);box.addTextDisplayComponents(new TextDisplayBuilder().setContent('**'+emoji('receipt')+' Resposta recebida**\n'+'```text\n'+body.replaceAll('```','ˋˋˋ')+'\n```'));box.addTextDisplayComponents(text(`-# <t:${Math.floor(Date.parse(r.at)/1000)}:F> · Entrega privada`));box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`gr1:${r.id}`).setLabel('Resposta recebida').setStyle(ButtonStyle.Secondary).setDisabled(true)));return {...payload(box),flags:MessageFlags.IsComponentsV2};}
export async function deliverGameReceipt(g,item){
 let e=current(g.id,item.eventId),m=e?.missions.find(m=>m.id===item.missionId),r=e?.gameReceipts?.find(r=>r.id===item.receiptId);if(!r||!m||['closed','cancelled'].includes(m.status)||['finished','archived'].includes(e.status))return {skipped:true};if(!readGincanaConfig(g.id).enabled||e.emergency?.active)return {waiting:true,resetAttempts:true};
 const channel=await ensureGameRoom(g,e.id,m.id);if(!channel)return {skipped:true};e=current(g.id,e.id);m=e.missions.find(v=>v.id===m.id);if(!['open','paused'].includes(m.status)||['finished','archived'].includes(e.status))return {skipped:true};if(!readGincanaConfig(g.id).enabled||e.emergency?.active)return {waiting:true,resetAttempts:true};
 const tag=`gr1:${r.id}`;if(item.messageId)return {messageId:item.messageId};if(item.deliveryStartedAt){const recent=await channel.messages.fetch({limit:100}),found=recent.find(v=>v.author?.id===g.client.user.id&&JSON.stringify(v.components||[]).includes(tag));if(found)return {messageId:found.id};return {repair:true};}
 const body=openPrivateResponse(g.id,e.id,r.sealed);mutateEffect(g.id,item.key,v=>{v.channelId=channel.id;v.deliveryStartedAt=new Date().toISOString();});
 try{const message=await channel.send({...receiptPayload(e,m,r,body),nonce:digest(item.key),enforceNonce:true});return {messageId:message.id};}catch(error){if([400,403,404,429].includes(Number(error.status)))mutateEffect(g.id,item.key,v=>{v.deliveryStartedAt=null;});throw error;}
}
export const gameDeliveryHandlers=g=>({game_room_sync:async item=>{if(!readGincanaConfig(g.id).enabled)return {waiting:true,resetAttempts:true};await ensureGameRoom(g,item.eventId,item.missionId);return {};},game_room_delete:item=>deleteGameRoom(g,item),game_response:item=>deliverGameReceipt(g,item)});
const staffVersions=new Map();
export function refreshGameRoomAccess(g){const c=readGincanaConfig(g.id),signature=JSON.stringify([g.ownerId,c.adminRoleId,c.adminUserId,c.presenterIds,c.teamProvisioning.categoryId]);if(staffVersions.get(g.id)===signature)return;const events=readEvents(g.id);if(events.some(e=>Object.keys(e.gameRooms||{}).length))operation({},()=>changeEvents(g.id,list=>{for(const e of list)for(const m of e.missions)if(e.gameRooms?.[m.id]&&['open','paused'].includes(m.status))enqueueGameEffect(e,g.id,'game_room_sync',`game-room:${e.id}:${m.id}`,{missionId:m.id});}));staffVersions.set(g.id,signature);}
