import {randomUUID,createHash} from 'node:crypto';
import {ButtonBuilder,ButtonStyle,MessageFlags,MediaGalleryBuilder,PermissionFlagsBits as P} from 'discord.js';
import {jsonStore} from '../../services/jsonStore.js';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {container,text,row,payload} from '../../services/panels.js';
import {reportCommandError} from '../../services/errorReporter.js';
import {operation} from './operationContext.js';
import {processOutbox,mutateEffect} from './outboxService.js';
import {userError} from '../../services/chatPrompt.js';

export const DM_INTERVAL=30_000;
const configStore=jsonStore('config.json');let workerBusy=false;
const current=(gid,eid)=>readEvents(gid).find(e=>e.id===eid);
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,24);
export function changeNotificationPreference(gid,eid,userId,enabled,ctx){
 if(ctx.actorId!==userId||typeof enabled!=='boolean')throw userError('Você só pode alterar os seus próprios avisos.');
 return operation({...ctx,type:'notification-preference'},()=>changeEvents(gid,list=>{const e=list.find(e=>e.id===eid);if(!e)throw userError('Esta gincana não está mais disponível.');if(enabled&&(!readGincanaConfig(gid).enabled||['finished','archived'].includes(e.status)))throw userError('Esta gincana já não recebe novas inscrições em avisos.');e.notificationPreferences??={};const p=e.notificationPreferences[userId]||{};e.notificationPreferences[userId]={...p,enabled,...(enabled?{consentAt:new Date().toISOString(),dmBlockedAt:null}:{revokedAt:new Date().toISOString()})};return enabled;}));
}
export function requestDMTest(gid,eid,userId,ctx,{now=Date.now()}={}){
 if(ctx.actorId!==userId)throw userError('Você só pode testar a sua própria DM.');
 return operation({...ctx,type:'notification-test'},()=>changeEvents(gid,list=>{const e=list.find(e=>e.id===eid);if(!e)throw userError('Abra uma gincana atual para testar os avisos.');
  const pending=e.outbox.find(t=>t.type==='announcement_dm'&&t.test&&t.userId===userId&&['pending','processing','error','waiting_config'].includes(t.status));if(pending)return pending.key;
  e.notificationPreferences??={};e.notificationPreferences[userId]??={enabled:false};const pref=e.notificationPreferences[userId];if(pref.lastTestAt&&now-pref.lastTestAt<60000)throw userError('Aguarde um minuto antes de testar a DM novamente.');pref.lastTestAt=now;
  const key=`dm-test:${eid}:${userId}:${randomUUID()}`;e.outbox.push({id:randomUUID(),key,type:'announcement_dm',test:true,guildId:gid,eventId:eid,userId,actorId:userId,createdAt:new Date(now).toISOString(),status:'pending',attempts:0,nextAttemptAt:0});return key;
 }));
}
function preference(gid,eid,uid,change){return operation({},()=>changeEvents(gid,list=>{const e=list.find(e=>e.id===eid);if(!e)return;e.notificationPreferences??={};e.notificationPreferences[uid]??={enabled:false};change(e.notificationPreferences[uid]);}));}
export function notificationStats(e){const tasks=e.outbox.filter(t=>t.type==='announcement_dm'&&!t.test);return {sent:tasks.filter(t=>t.status==='done').length,blocked:tasks.filter(t=>t.deliveryReason==='dm_blocked').length,pending:tasks.filter(t=>['pending','processing','error','waiting_config'].includes(t.status)).length,uncertain:tasks.filter(t=>t.status==='repair_required').length,limited:Object.values(e.notificationCampaigns||{}).filter(c=>c.status==='recipient_limit').length};}
export function lastDMAttempt(){return Math.max(0,...configStore.keys().map(gid=>{const value=configStore.read(gid,{}).notificationRate?.lastAttemptAt;if(value!=null&&(!Number.isFinite(value)||value<0))throw Error('Marcador de intervalo de DM inválido.');return value||0;}));}
function stamp(gid,now){configStore.change(gid,{},v=>{v.notificationRate={lastAttemptAt:now};});}
function dmPayload(gid,e,record,item){
 const box=container(item.test?'# 🔔 Teste dos avisos':'# 📣 Aviso da gincana');
 box.addTextDisplayComponents(text(item.test?'Você pediu este teste no painel do Zero Two. Sua DM recebeu a mensagem.':`**${record.title}**\n${record.description}`));
 if(item.imageURL)box.addMediaGalleryComponents(new MediaGalleryBuilder({items:[{media:{url:item.imageURL},description:'Imagem do comunicado publicado'}]}));
 if(!item.test&&item.publicMessageURL)box.addTextDisplayComponents(text(`Veja a publicação no servidor: ${item.publicMessageURL}`));
 if(!item.test)box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`nd1:${gid}:${e.id}:${item.userId}:off`).setLabel('Não receber mais avisos').setStyle(ButtonStyle.Secondary)));
 box.addTextDisplayComponents(text(`-# <t:${Math.floor(Date.parse(record?.at||item.createdAt)/1000)}:F> · Você pode desativar os avisos no painel da gincana.`));
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`ndr:${hash(item.key)}`).setLabel(item.test?'Teste solicitado por você':'Aviso solicitado por você').setStyle(ButtonStyle.Secondary).setDisabled(true)));return {...payload(box),flags:MessageFlags.IsComponentsV2};
}
async function resolveUncertain(user,item,botId){const channel=user.dmChannel||await user.createDM(),messages=await channel.messages.fetch({limit:100}),tag=`ndr:${hash(item.key)}`;return messages.find(m=>JSON.stringify(m.components||[]).includes(tag)&&m.author?.id===botId);}
export async function deliverNotification(guild,item,{now=Date.now()}={}){
 const realtime=()=>Math.max(now,Date.now());let e=current(guild.id,item.eventId);if(!e)return {skipped:true};const record=item.test?null:e.announcements.find(a=>a.id===item.announcementId);
 if(!item.test){
  if(!record||!e.notificationPreferences?.[item.userId]?.enabled||e.notificationPreferences[item.userId].dmBlockedAt||!e.teams.some(t=>t.members.includes(item.userId))){mutateEffect(guild.id,item.key,t=>{t.deliveryReason='not_eligible';});return {skipped:true};}
  if(record.missionId){const game=e.missions.find(m=>m.id===record.missionId&&m.engineVersion===3),p=game?.game.participants[item.userId];if(game&&(!p||p.withdrawnAt||p.revokedAt))return {skipped:true};}
  if(realtime()>=Date.parse(record.expiresAt)){mutateEffect(guild.id,item.key,t=>{t.deliveryReason='expired';});return {skipped:true};}
  const publicPost=e.outbox.find(t=>t.type==='announcement'&&t.announcementId===record.id);
  if(publicPost?.status!=='done')return {waiting:true,resetAttempts:true};
  const publicChannel=await guild.channels.fetch(publicPost.channelId),candidate=await guild.members.fetch({user:item.userId,force:true}).catch(error=>{if([10007,10013].includes(Number(error.code)))return null;throw error;});if(!candidate||!publicChannel?.permissionsFor(candidate)?.has(P.ViewChannel)){mutateEffect(guild.id,item.key,t=>{t.deliveryReason='no_channel_access';});return {skipped:true};}
  const posted=await publicChannel.messages.fetch(publicPost.messageId);if(publicPost.webhookId?posted.webhookId!==publicPost.webhookId:posted.author?.id!==guild.client.user.id)throw Error('Publicação vinculada não pertence ao bot.');
  item={...item,imageURL:record.mediaRef?posted.attachments?.first?.()?.url:null,publicMessageURL:`https://discord.com/channels/${guild.id}/${publicPost.channelId}/${publicPost.messageId}`};
 }
 if(!readGincanaConfig(guild.id).enabled||e.emergency?.active)return {waiting:true,resetAttempts:true};
 if(realtime()-lastDMAttempt()<DM_INTERVAL)return {pending:true,nextAttemptAt:lastDMAttempt()+DM_INTERVAL};
 let member;try{member=await guild.members.fetch({user:item.userId,force:true});}catch(error){if([10007,10013].includes(Number(error.code))){mutateEffect(guild.id,item.key,t=>{t.deliveryReason='left_guild';});return {skipped:true};}throw error;}
 if(!member||member.user.bot||member.pending)return {skipped:true};
 const user=await guild.client.users.fetch(item.userId);
 if(item.deliveryStartedAt){const found=await resolveUncertain(user,item,guild.client.user.id);if(found)return {messageId:found.id};mutateEffect(guild.id,item.key,t=>{t.deliveryReason='delivery_uncertain';});return {repair:true};}
 e=current(guild.id,e.id);if(!e)return {skipped:true};if(!item.test&&realtime()>=Date.parse(record.expiresAt))return {skipped:true};if(!item.test&&(!e.notificationPreferences?.[item.userId]?.enabled||e.notificationPreferences[item.userId].dmBlockedAt||!e.teams.some(t=>t.members.includes(item.userId))))return {skipped:true};
 if(!readGincanaConfig(guild.id).enabled||e.emergency?.active)return {waiting:true,resetAttempts:true};
 if(realtime()-lastDMAttempt()<DM_INTERVAL)return {pending:true,nextAttemptAt:lastDMAttempt()+DM_INTERVAL};
 stamp(guild.id,realtime());mutateEffect(guild.id,item.key,t=>{t.deliveryStartedAt=new Date(realtime()).toISOString();});
 try{
  const message=await user.send({...dmPayload(guild.id,e,record,item),nonce:hash(item.key),enforceNonce:true});mutateEffect(guild.id,item.key,t=>{t.dmChannelId=message.channelId||message.channel?.id||null;t.deliveryReason='sent';});preference(guild.id,e.id,item.userId,p=>{p.lastDeliveryAt=new Date(realtime()).toISOString();p.dmBlockedAt=null;});return {messageId:message.id};
 }catch(error){
  if(Number(error.code)===50007){mutateEffect(guild.id,item.key,t=>{t.deliveryReason='dm_blocked';t.deliveryStartedAt=null;});preference(guild.id,e.id,item.userId,p=>{p.dmBlockedAt=new Date(realtime()).toISOString();});void reportCommandError(error,{guild,client:guild.client,actorId:item.actorId},{command:'gincana',action:'notification_dm',subjectId:item.userId});return {skipped:true};}
  if([400,403,404,429].includes(Number(error.status)))mutateEffect(guild.id,item.key,t=>{t.deliveryStartedAt=null;});else{mutateEffect(guild.id,item.key,t=>{t.deliveryReason='delivery_uncertain';});void reportCommandError(error,{guild,client:guild.client,actorId:item.actorId},{command:'gincana',action:'notification_dm',subjectId:item.userId});return {repair:true};}throw error;
 }finally{stamp(guild.id,realtime());}
}
export async function tickNotifications(client,{now=Date.now()}={}){
 if(workerBusy||now-lastDMAttempt()<DM_INTERVAL)return;workerBusy=true;
 try{for(const guild of client.guilds.cache.values()){
  if(now-lastDMAttempt()<DM_INTERVAL)break;
  await processOutbox(guild.id,{announcement_dm:item=>deliverNotification(guild,item,{now})},{now,limit:1});
 }}finally{workerBusy=false;}
}
export function startNotifications(client){const timer=setInterval(()=>void tickNotifications(client).catch(error=>{void reportCommandError(error,{client},{command:'gincana',action:'notification_worker'});}),1000);timer.unref();void tickNotifications(client).catch(error=>{void reportCommandError(error,{client},{command:'gincana',action:'notification_worker'});});return()=>clearInterval(timer);}
