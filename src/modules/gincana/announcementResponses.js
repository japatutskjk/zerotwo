import {feedbackRecipients} from './feedbackDelivery.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {MessageFlags,PermissionFlagsBits as P} from 'discord.js';
import {readEvents,changeEvents} from '../../services/gincanaStore.js';
import {operation} from './operationContext.js';
import {announcementChoices} from './announcementPanel.js';
import {privateError} from '../../services/panels.js';
import {emoji} from '../../services/emojis.js';
import {askInChat,userError} from '../../services/chatPrompt.js';
export async function handleAnnouncementResponse(i){
 if(!i.isMessageComponent?.()||!i.customId?.startsWith('za1:'))return false;
 try{
  const [,eid,aid,choice]=i.customId.split(':');if(!Object.hasOwn(announcementChoices,choice))throw userError('Resposta de aviso inválida.');
  if(!i.deferred&&!i.replied)await i.deferReply({flags:MessageFlags.Ephemeral});
  const member=await i.guild.members.fetch({user:i.user.id,force:true});if(member.user.bot||!i.channel?.permissionsFor(member)?.has(P.ViewChannel))throw userError('É necessário ser membro e ter acesso ao canal deste aviso.');
  const find=()=>{const event=readEvents(i.guildId).find(e=>e.id===eid),record=event?.announcements?.find(a=>a.id===aid),delivery=event?.outbox.find(o=>o.type==='announcement'&&o.announcementId===aid);if(!record||!delivery||delivery.status!=='done'||delivery.messageId!==i.message?.id||delivery.channelId!==i.channelId||(delivery.webhookId&&delivery.webhookId!==i.message.webhookId))throw userError('Este aviso ainda não foi confirmado ou pertence a outra mensagem/canal. Atualize e tente novamente.');return delivery;};find();
  const save=question=>operation({actorId:i.user.id,type:'announcement-response'},()=>changeEvents(i.guildId,events=>{find();const effect=events.find(e=>e.id===eid).outbox.find(o=>o.type==='announcement'&&o.announcementId===aid);effect.feedback??={users:{},receipts:{}};if(effect.feedback.receipts[i.id])return;const at=new Date().toISOString();if(choice!=='ask')effect.feedback.users[i.user.id]={choice,at};effect.feedback.receipts[i.id]=true;
   const event=events.find(e=>e.id===eid);
   for(const recipient of [null,...feedbackRecipients(i.guild,readGincanaConfig(i.guildId))]){
    const key='feedback:'+i.id+':'+(recipient||'room');
    event.outbox.push({key,id:key,type:'notice_feedback',eventId:eid,guildId:i.guildId,announcementId:aid,userId:i.user.id,memberName:member.displayName||i.user.username,avatar:i.user.displayAvatarURL?.({size:128}),choice,question,at,receipt:i.id,recipient,status:'pending',attempts:0,nextAttemptAt:0});
   }}));
  if(choice==='ask'){
   await askInChat(i,emoji('duvida')+' Envie sua dúvida neste canal com até **1.000 caracteres**. A equipe administrativa receberá a pergunta.',async value=>{
    if(!value||value.length>1000)throw userError('Escreva de 1 a 1.000 caracteres. Clique em Tirar dúvida para tentar novamente.');
    save(value);
    return emoji('confirmacao')+' Dúvida registrada para a administração.';
   });return true;
  }
  save(null);
  const selected=announcementChoices[choice];await i.editReply({content:`${emoji(selected.emoji)} **${selected.label}** — resposta registrada.\nSomente você vê esta confirmação. Para mudar, escolha outra opção no aviso.`,allowedMentions:{parse:[]}});
 }catch(error){await privateError(i,error);}return true;
}
