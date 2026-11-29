import {createHash} from 'node:crypto';
import {ButtonBuilder,ButtonStyle,MessageFlags,escapeMarkdown} from 'discord.js';
import {container,text,row,payload,privateError} from '../../services/panels.js';
import {emojis,emoji} from '../../services/emojis.js';
import {getEvent} from '../../services/gincanaService.js';
import {readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {requireAccess} from './access.js';
import {joinGame,leaveGame} from './gameService.js';
import {addPublicationGallery,withPublicationMedia} from './publicationMedia.js';
import {userError} from '../../services/chatPrompt.js';
import {requestMissionPublication,deliverMissionPublication} from './missionPublication.js';
import {publicPanelChannel} from './fixedPanels.js';
import {processOutbox} from './outboxService.js';

export const gamePanelToken=(gid,eid,id,generation)=>createHash('sha256').update(`${gid}:${eid}:${id}:${generation}:panel`).digest('hex').slice(0,12);
export const gamePanelRecoveryTag=(gid,eid,id,generation)=>`gp1:${eid}:${id}:join:${gamePanelToken(gid,eid,id,generation)}`;
export async function publishGameNow(guild,eid,id,ctx){
 const config=readGincanaConfig(guild.id),channel=await publicPanelChannel(guild,config.publicPanels?.gameChannelId);await requireAccess(guild,ctx.actorId,channel,true);
 const e=getEvent(guild.id),m=e?.missions.find(m=>m.id===id);if(e?.id!==eid||m?.engineVersion!==3)throw userError('Selecione um mini-jogo atual para publicar.');
 const previous=e.missionPublications?.[id];let repair=false;
 if(previous?.channelId===channel.id&&previous.messageId){try{const message=await channel.messages.fetch(previous.messageId);if(message.author?.id!==guild.client.user.id)throw userError('O painel vinculado não pertence ao bot.');}catch(error){if(Number(error.code)!==10008)throw error;repair=true;}}
 await requireAccess(guild,ctx.actorId,channel,true);if(readGincanaConfig(guild.id).publicPanels?.gameChannelId!==channel.id)throw userError('O canal de jogos mudou. Revise a publicação.');
 requestMissionPublication(guild.id,eid,id,{automatic:true,renew:!repair,repair,actorId:ctx.actorId,username:ctx.username||'Apresentação'});await processOutbox(guild.id,{mission_publication:item=>deliverMissionPublication(guild,item)},{limit:20});return getEvent(guild.id).missionPublications[id];
}
export function gamePublicPayload(e,m,gid,p){
 const token=gamePanelToken(gid,e.id,m.id,p.generation),active=e.status==='running'&&!e.emergency?.active&&m.status==='open',enrolling=['preparation','running'].includes(e.status)&&!e.emergency?.active&&m.status==='draft',count=Object.values(m.game.participants).filter(v=>!v.withdrawnAt&&!v.revokedAt).length,status={draft:'Inscrições abertas',open:'Em andamento',paused:'Pausado',closed:'Encerrado',cancelled:'Cancelado'}[m.status]||'Aguarde a apresentação';
 const box=container(`# ${emoji('trofeurosa')} ${escapeMarkdown(m.title)}`);box.addTextDisplayComponents(text(`> ${escapeMarkdown(m.description||'Participe do desafio da gincana.') }\n**Situação:** ${status} · **Participantes:** ${count}/50\n${m.rules?escapeMarkdown(m.rules):'Leia as regras no seu painel privado antes de participar.'}`));addPublicationGallery(box,m.publicationMedia);
 box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`gp1:${e.id}:${m.id}:join:${token}`).setLabel('Participar').setEmoji(emojis.confirmacao).setStyle(ButtonStyle.Success).setDisabled(!enrolling||count>=50),new ButtonBuilder().setCustomId(`gp1:${e.id}:${m.id}:leave:${token}`).setLabel('Não participar').setEmoji(emojis.unadd).setStyle(ButtonStyle.Secondary).setDisabled(!enrolling),new ButtonBuilder().setCustomId(`gp1:${e.id}:${m.id}:submit:${token}`).setLabel('Entregar resposta').setEmoji(emojis.receipt).setStyle(ButtonStyle.Primary).setDisabled(!active)));
 box.addTextDisplayComponents(text('-# Sua participação e respostas abrem em privado. Somente apresentação/administração recebe as entregas na sala temporária do jogo.'));return withPublicationMedia({...payload(box),flags:MessageFlags.IsComponentsV2},m.publicationMedia,{guildId:gid,eventId:e.id});
}
export async function handleGamePublicInteraction(i){
 if(!i.customId?.startsWith('gp1:'))return false;
 try{
  await i.deferReply({flags:MessageFlags.Ephemeral});const [,eid,id,action,token]=i.customId.split(':'),e=readEvents(i.guildId).find(e=>e.id===eid),m=e?.missions.find(m=>m.id===id),p=e?.missionPublications?.[id],c=readGincanaConfig(i.guildId);
  if(e?.gincanaFlowVersion!==1||m?.engineVersion!==3||!p||p.messageId!==i.message?.id||p.channelId!==i.channelId||c.publicPanels?.gameChannelId!==i.channelId||token!==gamePanelToken(i.guildId,eid,id,p.generation)||getEvent(i.guildId)?.id!==eid)throw userError('Este painel de mini-jogo foi substituído. Use o painel atual ou abra `zero.gincana` → Dias e jogos.');
  if(!['join','leave','submit'].includes(action))throw userError('Ação de mini-jogo inválida.');
  const member=await i.guild.members.fetch({user:i.user.id,force:true});if(!member||member.user.bot||member.pending)throw userError('Somente participantes humanos e atuais do servidor podem jogar.');await requireAccess(i.guild,i.user.id,i.channel,false,member);
  const ctx={actorId:i.user.id,operationId:`int:${i.id}`,receiptId:i.id,now:Date.now()};let notice;
  if(action==='join'){joinGame(i.guildId,eid,id,ctx);notice='Inscrição no mini-jogo confirmada. Aguarde a abertura pela apresentação.';}
  else if(action==='leave'){const previous=m.game.participants[i.user.id];if(previous&&!previous.withdrawnAt)leaveGame(i.guildId,eid,id,ctx);notice='Você não está participando deste mini-jogo.';}
  else if(m.status!=='open'||e.status!=='running'||e.emergency?.active)throw userError('Aguarde a apresentação abrir ou retomar este mini-jogo antes de responder.');
  const {openPrivateGames}=await import('./gamePanels.js');await openPrivateGames(i,{eventId:eid,missionId:id,kindFilter:m.game.kind,notice,page:'play'});
 }catch(error){await privateError(i,error);}return true;
}
