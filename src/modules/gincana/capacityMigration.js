import {ActionRowBuilder,StringSelectMenuBuilder,MessageFlags} from 'discord.js';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig,setGincanaConfig} from '../../services/guildConfig.js';
import {operation} from './operationContext.js';
import {requestFiveTeam} from './gincanaFiveService.js';
import {emoji,emojis} from '../../services/emojis.js';
import {privateError} from '../../services/panels.js';
import {userError} from '../../services/chatPrompt.js';

const guildId='1488578511563395194',eventId='f63893e6-d4d4-4af3-ab3f-4143467bd8a2';
export function migrateMyrothCapacity(guild){
 if(guild.id!==guildId)return;
 const event=readEvents(guildId).find(e=>e.id===eventId);
 if(!event||event.capacityMigration===1||!['running','preparation','paused'].includes(event.status))return;
 const config=readGincanaConfig(guildId);
 operation({type:'team-capacity',operationId:'myroth-five-default'},()=>setGincanaConfig(guildId,{maxMembersPerTeam:5}));
 operation({type:'team-capacity',operationId:'myroth-five-teams',provisioning:true},()=>changeEvents(guildId,events=>{
  const e=events.find(v=>v.id===eventId);
  for(const team of e.teams){
   const keep=new Set([team.leaderId,team.viceId].filter(Boolean));
   for(const id of team.members)if(keep.size<5)keep.add(id);
   for(const id of team.members.filter(v=>!keep.has(v))){
    const key='capacity:'+e.id+':'+id;
    e.outbox.push({type:'capacity_notice',key,id:key,eventId:e.id,guildId,userId:id,channelId:config.publicationChannelId,status:'pending',attempts:0,nextAttemptAt:0});
   }
   team.members=team.members.filter(id=>keep.has(id));team.maxMembers=5;
  }
  e.capacityMigration=1;
 }));
}
export async function sendCapacityNotice(guild,item){
 const e=readEvents(guild.id).find(e=>e.id===item.eventId);
 if(!e||e.teams.some(t=>t.members.includes(item.userId)))return {skipped:true};
 const channelId=readGincanaConfig(guild.id).publicationChannelId;
 if(!channelId)return {waiting:true};
 const ch=await guild.channels.fetch(channelId);
 const teams=e.teams.filter(t=>t.members.length<t.maxMembers);
 const menu=new StringSelectMenuBuilder().setCustomId('tc5:'+e.id+':'+item.userId).setPlaceholder('Escolha uma equipe com vaga');
 for(const t of teams)menu.addOptions({value:t.id,label:t.name,emoji:emojis.friends,description:(t.maxMembers-t.members.length)+' vaga(s)'});
 const m=await ch.send({content:emoji('friends')+' <@'+item.userId+'> O limite máximo por equipe é de 5 pessoas. Por favor, faça a troca da sua equipe o mais rápido possível para participar da gincana.',components:teams.length?[new ActionRowBuilder().addComponents(menu)]:[],nonce:item.userId,enforceNonce:true,allowedMentions:{users:[item.userId]}});
 return {messageId:m.id};
}
export async function handleCapacitySelect(i){
 if(!i.customId?.startsWith('tc5:'))return false;
 try{
  await i.deferReply({flags:MessageFlags.Ephemeral});
  const [,eid,id]=i.customId.split(':');
  const e=readEvents(i.guildId).find(e=>e.id===eid);
  if(i.user.id!==id||!e?.outbox.some(t=>t.type==='capacity_notice'&&t.userId===id&&t.messageId===i.message.id))throw userError('Este convite pertence à pessoa mencionada.');
  requestFiveTeam(i.guildId,eid,i.values[0],id,'member',{actorId:id,operationId:'int:'+i.id});
  await i.editReply(emoji('confirmacao')+' Solicitação enviada à liderança da equipe.');
 }catch(error){await privateError(i,error);}
 return true;
}
