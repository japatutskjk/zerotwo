import {guildEventsVersion} from '../../services/gincanaStore.js';
import {deliverFeedback} from './feedbackDelivery.js';
import {migrateMyrothCapacity,sendCapacityNotice} from './capacityMigration.js';
import {syncFunctionRoles} from './functionRoles.js';
import {guildResetting} from '../../services/guildActivity.js';
import {gameDeliveryHandlers,refreshGameRoomAccess} from './gameRooms.js';
import {reportCommandError} from '../../services/errorReporter.js';
import {commandAuditPayload} from '../../services/commandAudit.js';
import {fiveHandlers,refreshFiveAccess} from './gincanaFiveDelivery.js';
import {deliverPrize} from './prizeDelivery.js';
import {deliverHall} from './hallService.js';
import {deliverArchive} from './historyService.js';
import {deliverAnnouncement,scheduleAnnouncementButtons,updateAnnouncementButtons} from './announcementsService.js';
import {deliverMissionPublication} from './missionPublication.js';
import {getEvent as registrationEvent} from '../../services/gincanaService.js';
import {reconcileQueue,occupied} from './registrationService.js';
import {deliverRegistrationPost} from './registrationPublisher.js';
import {deliverScoreboardNotice} from './scoreboardService.js';
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, escapeMarkdown } from 'discord.js';
import { readGincanaConfig } from '../../services/guildConfig.js';
import { readEvents } from '../../services/gincanaStore.js';
import { transactionSummary } from './pointsService.js';
import{createHash}from'node:crypto';
import{normalizeOperationId}from'./operationContext.js';
import{mutateEffect,processOutbox,recoverOutbox}from'./outboxService.js';
import { provisionTeam } from './provisioningService.js';
import { deliverTeamNotice } from './leadershipDelivery.js';
const sent = new Map();
const inFlight = new Set();
export async function notify(guild, result, { publication = false, operationId, auditRecord } = {}) {
  operationId=normalizeOperationId(operationId);
  const key = operationId && `${guild.id}:${publication}:${operationId}`;
  if (key && (sent.has(key) || inFlight.has(key))) return null;
  const config = readGincanaConfig(guild.id);
  const id = publication ? config.publicationChannelId : config.auditChannelId;
  if (!id) return null;
  let effect;
  for(const event of readEvents(guild.id))effect ||= event.outbox?.find(item=>item.type===(publication?'publication':'audit')&&(item.operationId===operationId||event.transactions.find(tx=>tx.id===item.transactionId)?.operationId===operationId));
  if(effect?.status==='done')return null;
  if(effect?.channelId&&effect.channelId!==id)return 'Canal de publicação mudou; entrega pendente de revisão.';
  if (key) inFlight.add(key);
  try {
    let channel;if(config.gincanaFlowVersion===1&&!publication){const {validateSetupChannel}=await import('./setupInfrastructure.js');channel=await validateSetupChannel(guild,'audit',id);}else channel=await guild.channels.fetch(id);
    if (!channel?.isTextBased() || typeof channel.send !== 'function') throw new Error('Canal indisponível');
    const nonce=key?createHash('sha256').update(key).digest('hex').slice(0,24):undefined,marker=nonce?`kyota-op:${nonce}`:undefined;
    if(effect?.deliveryStartedAt&&channel.messages?.fetch){
      const recent=await channel.messages.fetch({limit:100});const found=recent.find(message=>message.author?.id===guild.client?.user?.id&&(message.embeds?.some(embed=>embed.footer?.text===marker)||JSON.stringify(message.components||[]).includes(marker)));
      if(found){mutateEffect(guild.id,effect.key,item=>{item.status='done';item.messageId=found.id;});return null;}
      if(Date.now()-Date.parse(effect.deliveryStartedAt)>240000){mutateEffect(guild.id,effect.key,item=>{item.status='repair_required';item.lastError='Entrega externa incerta fora da janela de nonce.';});return 'Entrega externa incerta: revisão necessária para evitar duplicação.';}
    }
    if(effect)mutateEffect(guild.id,effect.key,item=>{item.deliveryStartedAt=new Date().toISOString();});
    const embed=new EmbedBuilder().setColor(0xe85d98).setTitle(publication ? '🏆 Zero Two • Evento' : '🛡️ Zero Two • Auditoria').setDescription(result.slice(0,3800)).setTimestamp();embed.setFooter({text:'Zero Two • '+(publication?'Evento':'Logs do sistema')});
    const base=config.gincanaFlowVersion===1&&auditRecord?commandAuditPayload(auditRecord):{embeds:[embed]},controls=marker?[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(marker).setLabel('Registro do sistema').setStyle(ButtonStyle.Secondary).setDisabled(true))]:[];
    const message=await channel.send({...base,...(controls.length?{components:[...(base.components||[]),...controls]}:{}),nonce,enforceNonce:!!nonce,allowedMentions:{parse:[]}});
    if(effect)mutateEffect(guild.id,effect.key,item=>{item.status='done';item.messageId=message?.id||null;item.completedAt=new Date().toISOString();});
    if (key) { sent.set(key, Date.now()); if (sent.size > 2000) sent.delete(sent.keys().next().value); }
    return null;
  } catch(error) { void reportCommandError(error,{guild,client:guild.client},{command:'gincana',action:publication?'publication':'audit',operationId}); return 'Os dados foram salvos, mas não consegui publicar no canal configurado. Confira canal e permissões.'; }
  finally { if (key) inFlight.delete(key); }
}
export async function auditOperation(guild, operationId) {
  if (!operationId) return null;
  const found=readEvents(guild.id).flatMap(event=>(event.transactions||[]).map(tx=>({event,tx}))).find(item=>item.tx.id===operationId||item.tx.transactionId===operationId||item.tx.operationId===normalizeOperationId(operationId));
  if (!found) return null;
  const {event,tx}=found;
  const auditRecord={at:tx.at,actorId:tx.actorId,actorName:tx.actorName,command:tx.command||'Ação interna da gincana',status:'ok',summary:transactionSummary(tx).slice(0,600),eventName:event.name};
  return notify(guild,`**${tx.type}** · ${escapeMarkdown(event.name)}\nEvento: \`${event.id}\`\nPor ${tx.actorId?`<@${tx.actorId}>`:'sistema'}\n${transactionSummary(tx)}\nID: \`${tx.id}\``,{operationId,auditRecord});
}
export function startOutbox(client){
 const recovered=new Set(),queueChecks=new Map();let busy=false;
 const tick=async()=>{if(busy)return;busy=true;try{for(const guild of client.guilds.cache.values()){if(guildResetting(guild.id))continue;
   if(!recovered.has(guild.id)){migrateMyrothCapacity(guild);scheduleAnnouncementButtons(guild.id);recoverOutbox(guild.id);recovered.add(guild.id);}
   try { await syncFunctionRoles(guild); } catch (error) { console.error('Sincronização de cargos da gincana pendente', guild.id, error.code || error.name); }
   refreshFiveAccess(guild);refreshGameRoomAccess(guild);
   const current=registrationEvent(guild.id),r=current?.registration;if(readGincanaConfig(guild.id).enabled&&!current?.emergency?.active&&current?.status==='preparation'&&r&&!r.distributed&&r.entries.some(e=>e.status==='waitlisted')&&occupied(current,r)<r.limit&&(queueChecks.get(guild.id)||0)<Date.now()){queueChecks.set(guild.id,Date.now()+30000);await reconcileQueue(guild,current.id,{type:'registration-queue-recovery'});}
   const beforeVersion=guildEventsVersion(guild.id);
   await processOutbox(guild.id,{
    announcement_buttons:item=>updateAnnouncementButtons(guild,item),notice_feedback:item=>deliverFeedback(guild,item),capacity_notice:item=>sendCapacityNotice(guild,item),...fiveHandlers(guild),...gameDeliveryHandlers(guild),
    prize_delivery:item=>deliverPrize(guild,item),
    hall_publication:item=>deliverHall(guild,item),
    event_archive:item=>deliverArchive(guild,item),
    announcement:item=>deliverAnnouncement(guild,item),
    mission_publication:item=>deliverMissionPublication(guild,item),
    registration_panel:item=>deliverRegistrationPost(guild,item),
    team_sync:item=>provisionTeam(guild,item),
    scoreboard_notice:item=>deliverScoreboardNotice(guild,item),
    team_notice:item=>deliverTeamNotice(guild,item),
    audit:async item=>{if(!readGincanaConfig(guild.id).auditChannelId)return{waiting:true};const warning=await auditOperation(guild,item.transactionId);if(warning)throw Error(warning);},
    publication:async item=>{const warning=await notify(guild,item.description,{publication:true,operationId:item.operationId});if(warning)throw Error(warning);}
   });
   if(guildEventsVersion(guild.id)!==beforeVersion){const {refreshScreens}=await import('./session.js');await refreshScreens(guild.id);}
 }}catch{console.error('Outbox pendente: conferir diagnóstico e disponibilidade.');}finally{busy=false;}};
 const timer=setInterval(tick,5000);timer.unref();void tick();return()=>clearInterval(timer);
}
