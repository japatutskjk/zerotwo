import {randomUUID} from 'node:crypto';
import {PermissionFlagsBits as P,AuditLogEvent,WebhookType} from 'discord.js';
import {readGincanaConfig,setGincanaConfig} from '../../services/guildConfig.js';
import {userError} from '../../services/chatPrompt.js';
import {operation} from './operationContext.js';

const active=new Map();
const save=(gid,cid,value)=>operation({operationId:'announcement-hook:'+randomUUID(),type:'announcement-hook'},()=>{const c=readGincanaConfig(gid);setGincanaConfig(gid,{announcementHooks:{...c.announcementHooks,[cid]:value}});});
export const ownAnnouncementHook=(guild,hook)=>!!hook&&hook.type===WebhookType.Incoming&&hook.applicationId===(guild.client.application?.id||guild.client.user.id)&&hook.owner?.id===guild.client.user.id;
export async function announcementWebhook(guild,channel,{boundId}={}){
 const key=guild.id+':'+channel.id+':'+(boundId||'current');
 if(active.has(key))return active.get(key);
 const work=(async()=>{
  const me=await guild.members.fetchMe({force:true});
  if(!channel.permissionsFor(me)?.has([P.ViewChannel,P.SendMessages,P.ManageWebhooks]))throw userError('Para publicar avisos, o bot precisa Ver canal, Enviar mensagens e Gerenciar webhooks no canal de anúncios. O dono configura o canal em `zero.config gincana` → Publicações e logs → Salvar alterações.');
  if(!channel.fetchWebhooks||!channel.createWebhook)throw userError('Este canal não permite criar o webhook de avisos. Escolha um canal de texto em `zero.config gincana` → Publicações e logs.');
  const hooks=await channel.fetchWebhooks(),state=readGincanaConfig(guild.id).announcementHooks?.[channel.id];
  const id=boundId||state?.id;
  if(id){const hook=hooks.get(id);if(!ownAnnouncementHook(guild,hook)||hook.channelId!==channel.id||!hook.token)throw userError('O webhook de avisos foi removido ou não pertence ao Zero Two. O dono pode preparar um novo vínculo em `zero.config gincana` → Publicações e logs → Visual dos avisos. Publicações anteriores são preservadas.');return hook;}
  if(state?.phase==='creating'){
   if(!state.marker?.startsWith(`zero-two-avisos:${guild.id}:${channel.id}:`))throw userError('A intenção de criação do webhook está inválida. Revise um backup verificado antes de continuar.');
   const logs=await guild.fetchAuditLogs({type:AuditLogEvent.WebhookCreate,limit:100});
   const matches=[...logs.entries.values()].filter(e=>e.executorId===guild.client.user.id&&e.reason===state.marker).map(e=>hooks.get(e.targetId)).filter(h=>ownAnnouncementHook(guild,h)&&h.channelId===channel.id);
   if(matches.length!==1)throw userError('A criação do webhook ficou incerta. Confira a auditoria e a permissão Ver registro de auditoria; nenhum webhook será duplicado.');
   save(guild.id,channel.id,{phase:'ready',id:matches[0].id});return matches[0];
  }
  const marker=`zero-two-avisos:${guild.id}:${channel.id}:${randomUUID()}`;save(guild.id,channel.id,{phase:'creating',marker});
  let hook;
  try{hook=await channel.createWebhook({name:'Zero Two • Avisos',reason:marker});}
  catch(error){if([400,403,429].includes(error.status))save(guild.id,channel.id,{phase:'pending'});throw error;}
  save(guild.id,channel.id,{phase:ownAnnouncementHook(guild,hook)?'ready':'repair_required',id:hook.id});
  if(!ownAnnouncementHook(guild,hook))throw userError('O Discord não vinculou o webhook à aplicação do Zero Two. Botões interativos exigem um webhook pertencente à aplicação. Confira o vínculo antes de publicar.');
  return hook;
 })();active.set(key,work);try{return await work;}finally{active.delete(key);}
}
export async function announcementAuthor(guild,record){
 if(record.actorId){try{const member=await guild.members.fetch({user:record.actorId,force:true}),user=member.user;return {name:(member.displayName||user.globalName||user.username||'Membro do servidor').slice(0,80),avatar:user.displayAvatarURL?.({extension:'png',size:256})};}catch(error){if(![10007,10013].includes(Number(error.code)))throw error;}}
 return record.author?.name?record.author:{name:'Zero Two',avatar:guild.client.user.displayAvatarURL?.({extension:'png',size:256})};
}
