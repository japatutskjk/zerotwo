import {emojis} from '../../services/emojis.js';
import {createHash} from 'node:crypto';
import {ChannelType} from 'discord.js';
import {announcementWebhook,announcementAuthor} from './announcementWebhook.js';
import {announcementPanel} from './announcementPanel.js';
import {changeEvents,readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {getEvent} from '../../services/gincanaService.js';
import {mutateEffect} from './outboxService.js';
export async function deliverAnnouncement(guild,item,{now=Date.now()}={}){
 const event=readEvents(guild.id).find(e=>e.id===item.eventId),record=event?.announcements?.find(a=>a.id===item.announcementId),cfg=readGincanaConfig(guild.id);if(!record)return {skipped:true};
 if(!cfg.enabled||event.emergency?.active||event.status==='paused')return {waiting:true,resetAttempts:true};if(!record.manual&&!cfg.announcements?.enabled)return {skipped:true};
 const bound=item.channelId||record.channelId||cfg.publicationChannelId;if(!bound)return {waiting:true,resetAttempts:true};if(!item.channelId)mutateEffect(guild.id,item.key,e=>{e.channelId=bound;});
 const channel=await guild.channels.fetch(bound);if(!channel||channel.guildId!==guild.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(channel.type)||!channel.messages?.fetch)throw Error('Canal de anúncio indisponível.');
 const nonce=createHash('sha256').update(`${guild.id}:${event.id}:${record.key}`).digest('hex').slice(0,24),marker=`kyota-ann:${nonce}`;
 if(item.deliveryStartedAt){const messages=await channel.messages.fetch({limit:100}),tag=`za1:${event.id}:${record.id}:`,found=messages.find(m=>item.webhookId?m.webhookId===item.webhookId&&JSON.stringify(m.components||[]).includes(tag):m.author?.id===guild.client.user.id&&(m.embeds?.some(e=>e.footer?.text===marker)||JSON.stringify(m.components||[]).includes(marker)));if(found)return {messageId:found.id};return {repair:true};}

 const fresh=readEvents(guild.id).find(e=>e.id===event.id),policy=readGincanaConfig(guild.id),m=record.missionId?fresh.missions.find(m=>m.id===record.missionId):null;
 if(!policy.enabled||fresh.emergency?.active||fresh.status==='paused')return {waiting:true,resetAttempts:true};if(getEvent(guild.id)?.id!==fresh.id||now>=Date.parse(record.expiresAt)||(!record.manual&&!policy.announcements?.enabled))return {skipped:true};
 if(policy.publicationChannelId!==bound)return {repair:true};
 if(['mission_open','mission_reminder'].includes(record.kind)&&(m?.automation?.generation||null)!==record.missionGeneration)return {skipped:true};
 if(record.kind==='mission_reminder'&&m?.closesAt&&now>=Date.parse(m.closesAt))return {skipped:true};
 if(['mission_open','mission_reminder'].includes(record.kind)&&(!m||m.status==='paused'||['closed','cancelled'].includes(m.status)||(record.kind==='mission_open'&&m.status!=='open')))return {skipped:true};
 if(record.kind==='registration_open'&&(fresh.status!=='preparation'||(fresh.gincanaFlowVersion===1?!fresh.enrollment?.open:fresh.registration?.status!=='open')||(fresh.registration?.closesAt&&now>=Date.parse(fresh.registration?.closesAt))))return {skipped:true};
 if(record.kind==='event_start'&&fresh.status!=='running')return {skipped:true};
 const hook=await announcementWebhook(guild,channel,{boundId:item.webhookId}),author=await announcementAuthor(guild,record),current=readEvents(guild.id).find(e=>e.id===event.id),currentConfig=readGincanaConfig(guild.id);
 if(!currentConfig.enabled||current.emergency?.active||current.status==='paused')return {waiting:true,resetAttempts:true};
 if(currentConfig.publicationChannelId!==bound||getEvent(guild.id)?.id!==event.id||now>=Date.parse(record.expiresAt))return {repair:true};
 if(!record.manual&&!currentConfig.announcements?.enabled)return {skipped:true};
 const cm=record.missionId?current.missions.find(v=>v.id===record.missionId):null;
 if(['mission_open','mission_reminder'].includes(record.kind)&&((cm?.automation?.generation||null)!==record.missionGeneration||!cm||cm.status==='paused'||['closed','cancelled'].includes(cm.status)||(record.kind==='mission_open'&&cm.status!=='open')||(record.kind==='mission_reminder'&&cm.closesAt&&now>=Date.parse(cm.closesAt))))return {skipped:true};
 if(record.kind==='registration_open'&&(current.status!=='preparation'||(current.gincanaFlowVersion===1?!current.enrollment?.open:current.registration?.status!=='open')||(current.registration?.closesAt&&now>=Date.parse(current.registration?.closesAt))))return {skipped:true};
 if(record.kind==='event_start'&&current.status!=='running')return {skipped:true};
 mutateEffect(guild.id,item.key,e=>{e.webhookId=hook.id;e.deliveryStartedAt=new Date(now).toISOString();});
 try{const message=await hook.send({...announcementPanel(guild,current,record,author),username:author.name,...(author.avatar?{avatarURL:author.avatar}:{}),withComponents:true});return {messageId:message.id};}
 catch(error){if([400,403,404,429].includes(error.status))mutateEffect(guild.id,item.key,e=>{e.deliveryStartedAt=null;});throw error;}
}

export function scheduleAnnouncementButtons(gid){
 const needs=e=>e.outbox.filter(o=>o.type==='announcement'&&o.status==='done'&&o.messageId&&o.webhookId&&!e.outbox.some(t=>t.key==='buttons4:'+o.messageId));
 if(!readEvents(gid).some(e=>needs(e).length))return;
 changeEvents(gid,events=>{for(const e of events)for(const o of needs(e)){
  const key='buttons4:'+o.messageId;
  e.outbox.push({key,id:key,type:'announcement_buttons',eventId:e.id,guildId:gid,channelId:o.channelId,announcementId:o.announcementId,sourceId:o.messageId,webhookId:o.webhookId,status:'pending',attempts:0,nextAttemptAt:0});
 }});
}
export async function updateAnnouncementButtons(guild,item){
 const channel=await guild.channels.fetch(item.channelId);
 const hook=await announcementWebhook(guild,channel,{boundId:item.webhookId});
 let msg;try{msg=await hook.fetchMessage(item.sourceId);}catch(err){if(err.code===10008)return {skipped:true};throw err;}
 const components=msg.components.map(c=>c.toJSON());
 const prefix='za1:'+item.eventId+':'+item.announcementId+':';
 const row=components.flatMap(c=>c.components||[]).find(r=>r.type===1&&r.components?.some(b=>b.custom_id===prefix+'understood'));
 if(!row)return {skipped:true};
 if(!row.components.some(b=>b.custom_id===prefix+'ask')){
  row.components.push({type:2,style:2,label:'Tirar dúvida',custom_id:prefix+'ask',emoji:emojis.duvida});
  await hook.editMessage(item.sourceId,{components,withComponents:true,allowedMentions:{parse:[]}});
 }
 return {messageId:item.sourceId};
}
