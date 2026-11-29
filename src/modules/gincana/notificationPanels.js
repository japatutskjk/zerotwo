import {newSession,getSession,container,text,row,button,payload,footer,MessageFlags,privateError} from '../../services/panels.js';
import {getEvent} from '../../services/gincanaService.js';
import {readEvents} from '../../services/gincanaStore.js';
import {changeNotificationPreference,requestDMTest,DM_INTERVAL} from './notificationService.js';
import {userError} from '../../services/chatPrompt.js';

function build(s){const e=readEvents(s.guildId).find(e=>e.id===s.eventId),p=e?.notificationPreferences?.[s.ownerId],box=container('# 🔔 Avisos no seu privado');if(!e)throw userError('Esta gincana não está mais disponível.');
 box.addTextDisplayComponents(text(`**Receber avisos desta gincana:** ${p?.enabled?'Ativado':'Desativado'}\n> Ao ativar, você autoriza os comunicados da gincana na sua DM. Você pode desativar aqui ou pelo botão de qualquer aviso recebido.\n-# A fila envia uma mensagem por vez, com pelo menos ${DM_INTERVAL/1000} segundos entre tentativas. O teste não ativa os avisos automaticamente.`));
 if(p?.dmBlockedAt)box.addTextDisplayComponents(text('**DM bloqueada ou indisponível.** Permita mensagens diretas de membros deste servidor nas configurações de privacidade do Discord e desbloqueie o bot, se necessário. Depois use Testar minha DM.'));
 if(s.notice)box.addTextDisplayComponents(text(s.notice));
 const test=e.outbox.filter(t=>t.type==='announcement_dm'&&t.test&&t.userId===s.ownerId).at(-1);if(test)box.addTextDisplayComponents(text(`**Último teste:** ${test.status==='done'?'Recebido na sua DM':test.deliveryReason==='dm_blocked'?'DM bloqueada/indisponível':test.status==='repair_required'?'Envio incerto; registro disponível para análise':'Na fila de envio'}`));
 box.addActionRowComponents(row(button(s,'toggle',p?.enabled?'🔕 Desativar avisos':'🔔 Ativar avisos'),button(s,'test','✉️ Testar minha DM'),button(s,'refresh','🔄 Atualizar')));return payload(footer(box,s));
}
export async function openNotificationPreferences(i,{eventId=getEvent(i.guildId)?.id}={}){if(!eventId)throw userError('A gincana precisa ser aberta antes de configurar avisos.');const member=await i.guild.members.fetch({user:i.user.id,force:true});if(!member||member.user.bot)throw userError('Somente pessoas deste servidor podem configurar avisos.');const s=newSession('np1',{guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user},{eventId,private:true});await i.editReply({...build(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return s;}
export async function handleNotificationInteraction(i){
 if(!i.customId?.startsWith('np1:')&&!i.customId?.startsWith('nd1:'))return false;
 try{
  if(i.customId.startsWith('nd1:')){await i.deferReply({flags:MessageFlags.Ephemeral});const [,gid,eid,uid,action]=i.customId.split(':');if(uid!==i.user.id||action!=='off')throw userError('Este botão altera somente os avisos de quem recebeu a mensagem.');const e=readEvents(gid).find(e=>e.id===eid);if(!e){await i.editReply({content:'Os avisos desta gincana já não estão ativos.'});return true;}if(!e.outbox.some(t=>t.type==='announcement_dm'&&t.userId===uid&&t.messageId===i.message?.id))throw userError('Esta mensagem não corresponde a um aviso recebido.');changeNotificationPreference(gid,eid,uid,false,{actorId:uid,operationId:`int:${i.id}`});await i.editReply({content:'🔕 Avisos desta gincana desativados. Você não receberá as próximas mensagens da fila.'});return true;}
  const s=getSession(i,'np1'),action=i.customId.split(':')[2];await i.deferUpdate();
  if(action==='toggle'){const e=readEvents(i.guildId).find(e=>e.id===s.eventId),enabled=!e?.notificationPreferences?.[i.user.id]?.enabled;changeNotificationPreference(i.guildId,s.eventId,i.user.id,enabled,{actorId:i.user.id,operationId:`int:${i.id}`});s.notice=enabled?'Avisos ativados com sua autorização. Você precisa estar inscrito numa equipe para receber os próximos comunicados.':'Avisos desativados; as mensagens pendentes não serão enviadas para você.';}
  else if(action==='test'){requestDMTest(i.guildId,s.eventId,i.user.id,{actorId:i.user.id,operationId:`int:${i.id}`});s.notice='Teste colocado na fila. Use Atualizar para acompanhar; o intervalo global de 30 segundos também vale para testes.';}
  else if(action!=='refresh')throw userError('Opção de avisos inválida.');await i.editReply(build(s));
 }catch(error){await privateError(i,error);}return true;
}

export async function requireNotificationConsent(i,eventId,resume={}){
 const e=readEvents(i.guildId).find(e=>e.id===eventId);if(!e||['finished','archived'].includes(e.status)||e.notificationPreferences?.[i.user.id]?.consentAt||e.notificationPreferences?.[i.user.id]?.revokedAt)return false;
 const s=newSession('nc1',{guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user},{eventId,private:true,resume});
 const box=container('# 🔔 Comunicados da gincana').addTextDisplayComponents(text('Ao continuar, você concorda em receber na DM os avisos desta gincana enquanto estiver participando. Você pode parar o recebimento pelo botão de qualquer aviso.')).addActionRowComponents(row(button(s,'accept','Continuar'),button(s,'skip','Continuar sem DM')));
 await i.editReply({...payload(footer(box,s)),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return true;
}
export async function handleNotificationConsent(i){
 if(!i.customId?.startsWith('nc1:'))return false;let s,locked=false;
 try{s=getSession(i,'nc1');const action=i.customId.split(':')[2];if(!['accept','skip'].includes(action))throw userError('Opção inválida.');
  if(!i.deferred&&!i.replied)await i.deferUpdate();
  if(s.busy){await i.followUp({content:'Sua escolha está sendo salva. Aguarde a abertura do painel.',flags:MessageFlags.Ephemeral});return true;}
  s.busy=true;locked=true;
  if(!s.completed){const member=await i.guild.members.fetch({user:i.user.id,force:true});if(!member||member.user.bot||getEvent(i.guildId)?.id!==s.eventId)throw userError('A participação mudou. Abra novamente a gincana.');changeNotificationPreference(i.guildId,s.eventId,i.user.id,action==='accept',{actorId:i.user.id,operationId:`int:${i.id}`});s.completed=true;}
  const {openPrivateFive}=await import('./gincanaFivePanels.js');await openPrivateFive(i,s.resume);
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}return true;
}
