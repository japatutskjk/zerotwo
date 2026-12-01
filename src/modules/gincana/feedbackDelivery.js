import {createHash} from 'node:crypto';
import {ChannelType,EmbedBuilder,PermissionFlagsBits as P} from 'discord.js';
import {readGincanaConfig,setGincanaConfig} from '../../services/guildConfig.js';
import {readEvents} from '../../services/gincanaStore.js';
import {announcementChoices} from './announcementPanel.js';

export function feedbackRecipients(guild,c){
 const role=c.adminRoleId && guild.roles.cache.get(c.adminRoleId);
 return [...new Set([guild.ownerId,process.env.OWNER_ID,c.adminUserId,...(role?[...role.members.values()].filter(m=>!m.user.bot).map(m=>m.id):[])].filter(Boolean))];
}
async function feedbackRoom(guild,c){
 const accessIds=[...new Set([guild.client.user.id,guild.ownerId,c.adminUserId,c.adminRoleId].filter(id=>id&&id!==guild.id))];
 const overwrites=[{id:guild.id,deny:[P.ViewChannel]},...accessIds.map(id=>({id,allow:[P.ViewChannel,P.ReadMessageHistory,P.SendMessages]}))];
 let room;
 if(c.feedbackChannelId)try{room=await guild.channels.fetch(c.feedbackChannelId);}catch(e){if(e.code!==10003)throw e;}
 if(!room){
  room=await guild.channels.create({name:'📬・respostas-avisos',type:ChannelType.GuildText,parent:c.setup?.publicCategoryId||undefined,permissionOverwrites:overwrites,reason:'Respostas privadas aos avisos da gincana'});
  setGincanaConfig(guild.id,{feedbackChannelId:room.id,...(c.setup?{setup:{...c.setup,resources:{...c.setup.resources,feedback:{id:room.id,created:true,phase:'ready'}}}}:{})});
 }
 if(!room.permissionOverwrites.cache.get(guild.id)?.deny.has(P.ViewChannel)||[...room.permissionOverwrites.cache.values()].some(o=>o.allow.has(P.ViewChannel)&&!accessIds.includes(o.id)))throw Error('Revise a privacidade do canal de respostas aos avisos.');
 for(const id of accessIds)if(!room.permissionOverwrites.cache.get(id)?.allow.has(P.ViewChannel))await room.permissionOverwrites.edit(id,{ViewChannel:true,ReadMessageHistory:true});
 return room;
}
export async function deliverFeedback(guild,item){
 const c=readGincanaConfig(guild.id),event=readEvents(guild.id).find(e=>e.id===item.eventId),notice=event?.announcements.find(a=>a.id===item.announcementId);
 if(!notice)return {skipped:true};
 let target;
 if(item.recipient){
  if(![guild.ownerId,process.env.OWNER_ID,c.adminUserId].includes(item.recipient)){
   const m=await guild.members.fetch(item.recipient);
   if(!c.adminRoleId||!m.roles.cache.has(c.adminRoleId))return {skipped:true};
  }
  target=await guild.client.users.fetch(item.recipient);
 }else target=await feedbackRoom(guild,c);
 const embed=new EmbedBuilder().setColor(0xe85d98).setTitle('Resposta ao aviso').setAuthor({name:item.memberName,...(item.avatar?{iconURL:item.avatar}:{})}).addFields({name:'Membro',value:'<@'+item.userId+'> · '+item.userId},{name:'Aviso',value:notice.title},{name:'Resposta',value:announcementChoices[item.choice].label}).setFooter({text:'Zero Two • '+guild.name}).setTimestamp(new Date(item.at));
 if(item.question)embed.addFields({name:'Dúvida do membro',value:item.question});
 if(item.avatar)embed.setThumbnail(item.avatar);
 const sent=await target.send({embeds:[embed],nonce:createHash('sha256').update(item.key).digest('hex').slice(0,24),enforceNonce:true,allowedMentions:{parse:[]}});
 return {messageId:sent.id};
}
