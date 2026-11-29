import {EmbedBuilder,escapeMarkdown} from 'discord.js';
import {readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {requireAccess} from './access.js';
import {can} from './capabilities.js';
import {diagnoseTeam} from './provisioningService.js';
import {mutateEffect} from './outboxService.js';
export async function deliverTeamNotice(guild,item){
 const event=readEvents(guild.id).find(e=>e.id===item.eventId),team=event?.teams.find(t=>t.id===item.teamId);
 if(!team||team.textChannelId!==item.channelId||!team.resources?.managed)return{repair:true};
 const origin=await guild.channels.fetch(item.originChannelId).catch(()=>null);if(!origin)return{repair:true};
 const a=await requireAccess(guild,item.actorId,origin);
 if(!can({action:'team.notice',event,team,userId:item.actorId,admin:a.admin,config:readGincanaConfig(guild.id)}))return{repair:true};
 const report=await diagnoseTeam(guild,event.id,team.id);if(report.issues.length)return{repair:true};
 const channel=await guild.channels.fetch(item.channelId);if(!channel?.send)return{repair:true};
 const marker='kyota-team-notice:'+item.nonce;
 if(item.deliveryStartedAt){
  const recent=await channel.messages.fetch({limit:100}),found=recent.find(m=>m.author?.id===guild.client.user.id&&m.embeds?.some(e=>e.footer?.text===marker));
  if(found)return{messageId:found.id};
  if(Date.now()-Date.parse(item.deliveryStartedAt)>240000)return{repair:true};
 }
 mutateEffect(guild.id,item.key,e=>{e.deliveryStartedAt=new Date().toISOString();});
 const sent=await channel.send({embeds:[new EmbedBuilder().setColor(0xe85d98).setTitle('📢 Aviso da equipe').setDescription(escapeMarkdown(item.body)).setFooter({text:marker})],nonce:item.nonce,enforceNonce:true,allowedMentions:{parse:[]}});
 return{messageId:sent.id};
}
