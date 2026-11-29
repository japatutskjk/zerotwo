import {randomUUID,createHash} from 'node:crypto';
import {ButtonBuilder,ButtonStyle,MessageFlags,ChannelType,escapeMarkdown} from 'discord.js';
import {getEvent} from '../../services/gincanaService.js';
import {changeEvents} from '../../services/gincanaStore.js';
import {operation} from './operationContext.js';
import {eventById,registrationFor,registrationPolicy,occupied,registrationOpen} from './registrationService.js';
import {enqueueRegistration} from './registrationState.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {container,text,row,payload} from '../../services/panels.js';
import {userError} from '../../services/chatPrompt.js';
const mutate=(gid,eid,fn)=>operation({},()=>changeEvents(gid,events=>{const e=events.find(e=>e.id===eid);if(e)return fn(e);}));
const marker=(gid,eid,generation)=>`Zero Two • inscrições ${createHash('sha256').update(`${gid}:${eid}:${generation}`).digest('hex').slice(0,24)}`;
export function buildRegistrationPost(event,guildId,{now=Date.now()}={}){
 const reg=registrationFor(event,guildId),open=getEvent(guildId)?.id===event.id&&registrationOpen(event,reg,now),safe=s=>escapeMarkdown(String(s));
 const box=container(`## 📝 ${safe(event.name)} • Inscrições`);
 box.addTextDisplayComponents(text(`**${open?'Abertas':'Fechadas'}** · ${occupied(event,reg)}/${reg.limit} vagas ocupadas\nFila: ${reg.entries.filter(e=>e.status==='waitlisted').length}\nPeríodo: ${reg.opensAt?`<t:${Math.floor(Date.parse(reg.opensAt)/1000)}:f>`:'Abertura manual'} → ${reg.closesAt?`<t:${Math.floor(Date.parse(reg.closesAt)/1000)}:f>`:'Fechamento manual'}\n${safe(reg.rules||'Consulte a staff para as regras.')}\nCada botão abre uma resposta privada. Grupos não garantem vagas nem a mesma equipe.`));
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`rfp1:${event.id}:join:${marker(guildId,event.id,event.registrationPanel.generation)}`).setLabel('✅ Participar').setStyle(ButtonStyle.Success).setDisabled(!open),new ButtonBuilder().setCustomId(`rfp1:${event.id}:withdraw`).setLabel('❌ Desistir / minha inscrição').setStyle(ButtonStyle.Secondary)));
 box.addTextDisplayComponents(text('-# Zero Two • Inscrições individuais e privadas')); return {...payload(box),flags:MessageFlags.IsComponentsV2};
}
export function requestRegistrationPost(guildId,eventId,{repair=false,renew=false}={}){
 const channelId=registrationPolicy(guildId).channelId;if(!channelId)throw userError('O dono precisa salvar o canal em zero.config gincana → Inscrições.');
 return mutate(guildId,eventId,event=>{
  if(renew&&event.registrationPanel){const old=event.registrationPanel;if(old.claimedAt&&!old.messageId||event.outbox.some(t=>t.type==='registration_panel'&&t.generation===old.generation&&t.status==='processing'))throw userError('O envio anterior ainda precisa ser confirmado. Aguarde antes de publicar novamente.');(event.previousRegistrationPanels??=[]).push({...old});event.registrationPanel=null;}
  if(event.registrationPanel&&event.registrationPanel.channelId!==channelId)throw userError('Publique novamente para usar o canal configurado.');
  event.registrationPanel??={enabled:true,channelId,generation:randomUUID(),messageId:null,desiredVersion:event.version,renderedVersion:-1};
  const p=event.registrationPanel;if(repair){if(!p.messageId&&p.claimedAt)throw userError('Envio incerto: reconcilie a mensagem antes de recriar.');p.repair=true;}
  enqueueRegistration(event,guildId);const task=event.outbox.find(t=>t.key===`registration-panel:${event.id}:${p.generation}`);
  if(repair){task.status='pending';task.attempts=0;task.nextAttemptAt=0;}return task.key;
 });
}
export async function deliverRegistrationPost(guild,item,{now=Date.now()}={}){
 let event=eventById(guild.id,item.eventId),p=event?.registrationPanel;
 if(!p?.enabled||p.generation!==item.generation)return;
 if(!readGincanaConfig(guild.id).enabled)return {waiting:true};
 const channel=await guild.channels.fetch(p.channelId);
 if(!channel||channel.guildId!==guild.id||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(channel.type)||!channel.messages?.fetch)throw Error('Canal de inscrições indisponível.');
 let message;
 if(p.messageId){try{message=await channel.messages.fetch(p.messageId);}catch(error){if(Number(error.code)!==10008)throw error;if(!p.repair)return{repair:true};}}
 else if(p.claimedAt){
  const recent=await channel.messages.fetch({limit:100}),ref=marker(guild.id,event.id,p.generation);
  message=recent.find(m=>m.author?.id===guild.client.user.id&&JSON.stringify(m.components||[]).includes(ref));
  if(!message&&now-Date.parse(p.claimedAt)>240000)return{repair:true};
 }
 event=eventById(guild.id,item.eventId);p=event.registrationPanel;const version=p.desiredVersion,body=buildRegistrationPost(event,guild.id,{now});
 if(message){if(message.author?.id!==guild.client.user.id)throw Error('Mensagem não pertence ao bot.');await message.edit(body);}
 else{const hadClaim=!!p.claimedAt;mutate(guild.id,event.id,e=>{e.registrationPanel.claimedAt??=new Date(now).toISOString();});try{message=await channel.send({...body,nonce:createHash('sha256').update(`${guild.id}:${event.id}:${p.generation}`).digest('hex').slice(0,24),enforceNonce:true});}catch(error){if(!hadClaim&&[400,403,404,429].includes(error.status))mutate(guild.id,event.id,e=>{e.registrationPanel.claimedAt=null;});throw error;}}
 mutate(guild.id,event.id,e=>{Object.assign(e.registrationPanel,{messageId:message.id,renderedVersion:version,repair:false,lastError:null});});
 const fresh=eventById(guild.id,event.id),reg=registrationFor(fresh,guild.id),next=[reg.opensAt,reg.closesAt].filter(Boolean).map(Date.parse).filter(t=>t>now).sort((a,b)=>a-b)[0];
 return {messageId:message.id,resetAttempts:true,pending:fresh.registrationPanel.desiredVersion>version||!!next,nextAttemptAt:fresh.registrationPanel.desiredVersion>version?now+1000:next};
}
