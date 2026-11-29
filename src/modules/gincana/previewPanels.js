import {emojis} from '../../services/emojis.js';
import {StringSelectMenuBuilder} from 'discord.js';
import {PREVIEW_ROLES,isBotOwner,selectedPreview,setPermissionPreview} from '../../services/permissionPreview.js';
import {newSession,getSession,container,text,row,button,payload,footer,MessageFlags,privateError} from '../../services/panels.js';
import {getEvent,ownTeam} from '../../services/gincanaService.js';
import {userError} from '../../services/chatPrompt.js';

function assertOwner(userId){if(!isBotOwner(userId))throw userError('Ver como é exclusivo do owner do bot.');}
function build(s){
 const current=selectedPreview(s.guildId,s.ownerId),e=getEvent(s.guildId),box=container('# 👁️ Ver como');
 box.addTextDisplayComponents(text(`**Perfil:** ${current?PREVIEW_ROLES[current.role]:'Permissões reais'}\n> A simulação vale para seus comandos e cliques neste servidor durante 30 minutos. Ela não altera cargos ou integrantes no Discord.`));
 box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`pv1:${s.id}:role:`).setPlaceholder('Escolher perfil para testar').addOptions(Object.entries(PREVIEW_ROLES).map(([value,label])=>({value,label,emoji:emojis.user,description:value==='administrator'?'Configuração e todas as funções.':value==='presenter'?'Operação da gincana sem configuração administrativa.':'Acesso limitado ao perfil e à equipe escolhida.'})))));
 if(current&&['leader','vice','member'].includes(current.role)){
  const team=e?.teams.find(t=>t.id===current.teamId);box.addTextDisplayComponents(text(`**Equipe de referência:** ${team?team.name:'Nenhuma equipe criada'}\n-# A simulação não inscreve sua conta nem cria participantes fictícios. Para jogar, sua conta precisa cumprir os requisitos reais de participação.`));
  if(e?.teams.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`pv1:${s.id}:team:`).setPlaceholder('Escolher equipe de referência').addOptions(e.teams.map(t=>({value:t.id,emoji:emojis.user,label:`Equipe ${t.name}`.slice(0,100),description:'Testar o perfil somente nesta equipe.'})))));
 }
 box.addActionRowComponents(row(button(s,'panel','🏆 Abrir gincana neste perfil'),button(s,'clear','↩️ Sair da simulação')));return payload(footer(box,s));
}
export async function openPreviewEntry(message){assertOwner(message.author.id);const s=newSession('pv1',message,{private:false});s.message=await message.channel.send({...payload(container('# 👁️ Ver como').addTextDisplayComponents(text('Abra a seleção privada de perfis do owner.')).addActionRowComponents(row(button(s,'open','👁️ Escolher perfil')))),flags:MessageFlags.IsComponentsV2});return s;}
async function openPrivate(i){assertOwner(i.user.id);const s=newSession('pv1',{guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user},{private:true});await i.editReply({...build(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return s;}
export async function handlePreviewInteraction(i){
 if(!i.customId?.startsWith('pv0:')&&!i.customId?.startsWith('pv1:'))return false;
 try{
  assertOwner(i.user.id);
  if(i.customId.startsWith('pv0:')){const [,gid,uid]=i.customId.split(':');if(gid!==i.guildId||uid!==i.user.id)throw userError('Este controle pertence a outro servidor ou usuário.');await i.deferReply({flags:MessageFlags.Ephemeral});await openPrivate(i);return true;}
  const s=getSession(i,'pv1'),action=i.customId.split(':')[2];if(action==='open'){await i.deferReply({flags:MessageFlags.Ephemeral});await openPrivate(i);return true;}
  await i.deferUpdate();if(!s.private)throw userError('Abra primeiro a seleção privada.');
  const e=getEvent(i.guildId);
  if(action==='role'){const role=i.values?.[0];if(!Object.hasOwn(PREVIEW_ROLES,role))throw userError('Escolha um dos cinco perfis.');const selected=selectedPreview(i.guildId,i.user.id);setPermissionPreview(i.guildId,i.user.id,role,selected?.teamId||ownTeam(e,i.user.id)?.id||e?.teams[0]?.id||null);}
  else if(action==='team'){const team=e?.teams.find(t=>t.id===i.values?.[0]),preview=selectedPreview(i.guildId,i.user.id);if(!team||!preview)throw userError('Escolha um perfil e uma equipe atual.');setPermissionPreview(i.guildId,i.user.id,preview.role,team.id);}
  else if(action==='clear')setPermissionPreview(i.guildId,i.user.id,null);
  else if(action==='panel'){const {openPrivateFive}=await import('./gincanaFivePanels.js');await openPrivateFive(i);return true;}
  else throw userError('Opção de visualização indisponível.');
  await i.editReply(build(s));
 }catch(error){await privateError(i,error);}return true;
}
