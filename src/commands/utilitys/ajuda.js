import {sendPanelView} from '../../services/cloud/runtime.js';
import {getSession,newSession,privateError,MessageFlags} from '../../services/panels.js';
import {userError} from '../../services/chatPrompt.js';
import {contextualHelp,resolveHelpProfile} from '../../modules/gincana/helpContent.js';
export const buildHelpPanel=contextualHelp;
export async function handleHelpInteraction(i){
 if(!i.isMessageComponent?.()||!i.customId?.startsWith('ajuda:'))return false;
 try{let s=getSession(i,'ajuda',{allowPublic:true});const action=i.customId.split(':')[2],shared=s.ownerId!==i.user.id;if(shared){await i.deferReply({flags:MessageFlags.Ephemeral});s=newSession('ajuda',{guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user},{page:s.page,helpPage:s.helpPage,private:true});}
  const page=['help-prev','help-next','help-topic'].includes(action)?s.page:action==='catalogo-select'?i.values?.[0]:action;
  if(!['catalogo','administracao','gincana','voz','jogos','reconhecimento','missoes','participar','equipes','pontos','configuracao'].includes(page))throw userError('Esta categoria não está disponível.');
  if(!i.deferred&&!i.replied)await i.deferUpdate();s.helpProfile=await resolveHelpProfile(i.guild,i.user.id);
  if(action==='help-topic'){if(!/^\d{1,2}$/.test(i.values?.[0]||''))throw userError('Assunto inválido.');s.helpPage=Number(i.values[0]);}else if(action==='help-prev')s.helpPage=(s.helpPage||0)-1;else if(action==='help-next')s.helpPage=(s.helpPage||0)+1;else s.helpPage=0;
  s.page=page;await sendPanelView(()=>i.editReply({...buildHelpPanel(s),flags:MessageFlags.IsComponentsV2}));if(shared)s.message=await i.fetchReply?.();
 }catch(error){await privateError(i,error);}return true;
}
export default {name:'ajuda',async execute(message){const s=newSession('ajuda',message,{page:'catalogo',helpProfile:await resolveHelpProfile(message.guild,message.author.id)});s.message=await sendPanelView(()=>message.channel.send({...buildHelpPanel(s),flags:MessageFlags.IsComponentsV2}));}};

export async function openPrivateHelp(i){const s=newSession('ajuda',{guild:i.guild,guildId:i.guildId,channel:i.channel,channelId:i.channelId,author:i.user},{page:'catalogo',helpProfile:await resolveHelpProfile(i.guild,i.user.id)});await sendPanelView(()=>i.editReply({...buildHelpPanel(s),flags:MessageFlags.IsComponentsV2}));s.message=await i.fetchReply?.();return s;}

export async function openGincanaHelp(message){const s=newSession('ajuda',message,{page:'gincana',helpProfile:await resolveHelpProfile(message.guild,message.author.id)});s.message=await sendPanelView(()=>message.channel.send({...buildHelpPanel(s),flags:MessageFlags.IsComponentsV2}));return s;}
