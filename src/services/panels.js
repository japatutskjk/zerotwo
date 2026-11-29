import {isOwner,readGincanaConfig} from './guildConfig.js';
import {organizePanel,registerPanelLifetime,forgetPanelLifetime} from './panelPolicy.js';
import {panelMedia,mediaURL,mediaHeader} from './panelMedia.js';
import {uiText,compactUI,controlEmoji,controlLabel,symbolOnly} from './emojis.js';
import {guidedError} from '../modules/gincana/commandGuidance.js';
import {reportCommandError} from './errorReporter.js';
import { randomUUID } from 'node:crypto';
import {isBotOwner} from './permissionPreview.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, escapeMarkdown } from 'discord.js';
import { userError } from './chatPrompt.js';
export { ButtonStyle, MessageFlags };
export function row(...components){return new ActionRowBuilder({components:components.map(component=>{
 const data=component.toJSON();
 if(data.type===2&&data.label){if(symbolOnly(data.label))delete data.emoji;else data.emoji??=controlEmoji(data.label);data.label=controlLabel(data.label);}
 if(data.type===3&&data.options)data.options=data.options.map(option=>({...option,emoji:option.emoji||controlEmoji(option.label),label:controlLabel(option.label)}));
 return data;
})});}
export const text = content => new TextDisplayBuilder().setContent(uiText(content));
export const container = title => new ContainerBuilder().setAccentColor(0xe85d98).addTextDisplayComponents(text(title));
export const separator = box => box.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
export function decoratedContainer(session, title, subtitle = '') {
  const heading=String(title).replace(/^#{1,3}\s*/,'# ').replace(/GINCANA • /,'');
  const box=new ContainerBuilder().setAccentColor(0xe85d98).addTextDisplayComponents(text(`${heading}${subtitle?`\n-# ${subtitle}`:''}`));
  if(!session.noMedia&&session.kind==='g2'&&(session.page||'home')==='home'){
    const media=panelMedia(session.guildId),raw=box.toJSON();if(media.thumbnail)mediaHeader(raw,raw.components[0].content,session.guildIcon);
    if(media.enabled&&mediaURL(media.bannerUrl))raw.components.push({type:12,items:[{media:{url:media.bannerUrl},description:'Zero Two • Status da comunidade'}]});
    return new ContainerBuilder(raw);
  }
  return box;
}

export function footer(box, session) {
  const content = `-# Comando executado por: ${escapeMarkdown(session.username || 'Você')}`;
  box.addTextDisplayComponents(text(content+(session.persistent?' · Painel da organização':' · Painel válido por 10 minutos')));
  if(session.private&&session.kind!=='pv1'&&session.guildId&&isBotOwner(session.ownerId))box.addActionRowComponents(row(new ButtonBuilder().setCustomId(`pv0:${session.guildId}:${session.ownerId}`).setLabel('Ver como').setEmoji(controlEmoji('Administrador')).setStyle(ButtonStyle.Secondary)));
  return box;
}
// Até três divisórias: cabeçalho, conteúdo/ações e rodapé. Não cresce além do orçamento CV2.
function arranged(component){const raw=organizePanel(component.toJSON?.()||structuredClone(component));if(raw.type!==17)return component;const displays=[];const collect=n=>{if(n.type===10)displays.push(n);for(const child of n.components||[])collect(child);};collect(raw);if(displays.reduce((total,n)=>total+n.content.length,0)>4000)for(const n of displays)n.content=compactUI(n.content);const count=n=>1+(n.components||[]).reduce((v,c)=>v+count(c),0)+(n.accessory?count(n.accessory):0);let budget=40-count(raw),added=0;const original=raw.components,output=[];for(let n=0;n<original.length;n++){const node=original[n],previous=output.at(-1),isFooter=node.type===10&&node.content?.includes('Comando executado por:'),header=n===1&&[9,10,12].includes(original[0].type),controls=node.type===1&&previous?.type===10&&!output.some(c=>c.type===1);if(budget>0&&added<Math.max(0,3-original.filter(c=>c.type===14).length)&&previous&&previous.type!==14&&(header||isFooter||controls)){output.push({type:14,divider:true,spacing:1});budget--;added++;}output.push(node);}raw.components=output;return new ContainerBuilder(raw);}
export const payload = component => ({ components: [arranged(component)], allowedMentions: { parse: [] } });
export const customId = (session, action, target = '') => `${session.kind}:${session.id}:${action}:${target}`;
export const button = (session, action, label, style = ButtonStyle.Secondary, target = '') => new ButtonBuilder().setCustomId(customId(session, action, target)).setLabel(controlLabel(label)).setEmoji(controlEmoji(label)).setStyle(style);
export const PANEL_TTL = 10 * 60_000;
const sessions = new Map();
export function invalidateGuildPanels(gid){for(const [id,s]of sessions)if(s.guildId===gid){sessions.delete(id);forgetPanelLifetime(id);}}
export function newSession(kind, message, extra = {}) {
  const session = { kind, id: randomUUID(), guildId: message.guildId, channelId: message.channelId || message.channel?.id, ownerId: message.author.id, username: message.author.username || message.author.id, avatar: message.author.displayAvatarURL?.({ extension: 'png', size: 128 }), guildIcon: message.guild?.iconURL?.({ extension: 'png', size: 256 }), expires: Date.now() + PANEL_TTL, ...extra };
  session.guild=message.guild||session.guild;const c=readGincanaConfig(session.guildId);session.persistent=!!(isOwner(session.guild,session.ownerId)||c.adminUserId===session.ownerId||!!(c.adminRoleId&&session.guild?.members?.cache?.get(session.ownerId)?.roles?.cache?.has(c.adminRoleId))||c.presenterIds?.includes(session.ownerId));if(session.persistent)session.expires=Number.MAX_SAFE_INTEGER;
  sessions.set(session.id, session);registerPanelLifetime(session.id,session.expires);
  return session;
}
export function getSession(interaction, kind, {allowPublic=false}={}) {
  const [, id] = interaction.customId.split(':');
  const session = sessions.get(id);
  if (!session || session.kind !== kind || session.guildId !== interaction.guildId || session.expires < Date.now()) throw userError('Este painel expirou. Abra outro pelo comando.');
  if (session.ownerId !== interaction.user.id && !(allowPublic && !session.private)) throw userError('Somente quem abriu este painel pode usá-lo. Abra o seu pelo comando.');
  if (session.channelId && interaction.channelId && session.channelId !== interaction.channelId) throw userError('Este painel pertence a outro canal.');
  if (session.message?.id && interaction.message?.id && session.message.id !== interaction.message.id) throw userError('Esta interação não pertence à mensagem do painel.');
  if(interaction.message?.id&&interaction.webhook?.editMessage)session.render=body=>interaction.webhook.editMessage(interaction.message.id,body);
  return session;
}
export async function privateError(interaction, error) {
  void reportCommandError(error,interaction);
  const content = guidedError(error,interaction);
  const response = { content, components: [], allowedMentions: { parse: [] } };
  let replyV2=!!interaction.message?.flags?.has?.(MessageFlags.IsComponentsV2);
  if(interaction.ephemeral===true&&interaction.fetchReply&&(interaction.deferred||interaction.replied)){try{const reply=await interaction.fetchReply();replyV2=!!reply?.flags?.has?.(MessageFlags.IsComponentsV2);}catch{}}
  if ((interaction.deferred || interaction.replied) && replyV2) {
    if (interaction.followUp) await interaction.followUp({ ...response, flags: MessageFlags.Ephemeral }).catch(failure => { void reportCommandError(failure,interaction,{action:'error_response'}); });
  } else if (interaction.deferred || interaction.replied) await interaction.editReply(response).catch(failure => { void reportCommandError(failure,interaction,{action:'error_response'}); });
  else await interaction.reply({ ...response, flags: MessageFlags.Ephemeral }).catch(failure => { void reportCommandError(failure,interaction,{action:'error_response'}); });
}
const cleanup = setInterval(() => {
  void expireSessions();
}, 5_000);
cleanup.unref();

export async function expireSessions(now = Date.now()) {
  for (const [id, session] of sessions) {
    if (session.expires > now) continue;
    sessions.delete(id);forgetPanelLifetime(id);
    if (!session.message?.edit || !session.message?.components) continue;
    try {
      const message=session.message.fetch?await session.message.fetch():session.message;
      const disable = node => { const data=node.toJSON?.() || structuredClone(node); if([2,3,5,6,7,8].includes(data.type))data.disabled=true;if(data.type===10&&data.content?.includes('Comando executado por:'))data.content=data.content.replace(/Painel válido por 10 minutos|Painel da organização/,'Painel expirado · reabra pelo comando');if(data.components)data.components=data.components.map(disable);return data; };
      await message.edit({components:message.components.map(disable),allowedMentions:{parse:[]}});
    } catch { /* Mensagem removida ou indisponível: os cliques continuam recusados pelo prazo. */ }
  }
}
