import {ChannelSelectMenuBuilder,ChannelType} from 'discord.js';
import {row,button,text,MessageFlags} from '../../services/panels.js';
import {draftConfig,stageConfig} from './configDraft.js';
import {isOwner} from '../../services/guildConfig.js';
import {publicPanelChannel,requestFixedHub} from './fixedPanels.js';
import {userError} from '../../services/chatPrompt.js';

export function buildPublicPanelConfig(s,c,box){
 box.addTextDisplayComponents(text(`### 📌 Painéis fixos\n**Gincana:** ${c.publicPanels.hubChannelId?`<#${c.publicPanels.hubChannelId}>`:'Escolha o canal'}\n**Inscrições:** ${c.registration.channelId?`<#${c.registration.channelId}>`:'Escolha o canal'}\n**Mini-jogos:** ${c.publicPanels.gameChannelId?`<#${c.publicPanels.gameChannelId}>`:'Escolha o canal'}\n> Salve os destinos antes de publicar. Os painéis compartilhados abrem a participação e os controles pessoais em privado.`));
 for(const [action,label]of [['fixedhubchannel','Canal do painel fixo da gincana'],['registrationchannel','Canal de inscrições da gincana'],['gamepublicchannel','Canal dos painéis de mini-jogos']])box.addActionRowComponents(row(new ChannelSelectMenuBuilder().setCustomId(`config:${s.id}:${action}:`).setPlaceholder(label).setChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setMaxValues(1)));
 const dirty=Object.keys(s.configPatch||{}).length>0;
 box.addActionRowComponents(row(button(s,'publishfixedhub','📌 Publicar gincana').setDisabled(dirty||!c.publicPanels.hubChannelId),button(s,'publishfixedsignup','📝 Publicar inscrições').setDisabled(dirty||!c.registration.channelId),button(s,'gincana','↩️ Voltar')));
}
export async function handlePublicPanelConfig(i,s){
 const action=i.customId.split(':')[2];if(!['fixedhubchannel','gamepublicchannel','publishfixedhub','publishfixedsignup'].includes(action))return false;
 if(!isOwner(i.guild,i.user.id))throw userError('Somente administradores configuram os canais dos painéis.');
 if(['fixedhubchannel','gamepublicchannel'].includes(action)){await i.deferUpdate();const channel=await publicPanelChannel(i.guild,i.values[0]);if(!isOwner(i.guild,i.user.id))throw userError('Permissão de configuração revogada.');const c=draftConfig(s);stageConfig(s,{publicPanels:{...c.publicPanels,[action==='fixedhubchannel'?'hubChannelId':'gameChannelId']:channel.id}});return true;}
 if(Object.keys(s.configPatch||{}).length)throw userError('Clique em Salvar alterações antes de publicar.');
 await i.deferReply({flags:MessageFlags.Ephemeral});
 if(action==='publishfixedhub'){const binding=await requestFixedHub(i.guild,i.user.id);await i.editReply({content:binding?.phase==='ready'?`📌 Painel fixo publicado em <#${binding.channelId}>.`:'A publicação foi salva. Confira permissões e use Publicar novamente para reconciliar.'});}
 else{const {publishSignupNow}=await import('./gincanaFivePanels.js');const task=await publishSignupNow(i);await i.editReply({content:task?.status==='done'?`📝 Inscrições publicadas em <#${task.channelId}>.`:'Publicação salva. Confira os recursos das equipes e as permissões do canal.'});}
 return true;
}
