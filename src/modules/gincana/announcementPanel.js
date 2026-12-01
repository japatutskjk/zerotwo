import {ContainerBuilder,MediaGalleryBuilder,ButtonBuilder,ButtonStyle,MessageFlags,escapeMarkdown} from 'discord.js';
import {row,text,separator,payload} from '../../services/panels.js';
import {emoji,emojis} from '../../services/emojis.js';
import {panelMedia,mediaHeader,mediaURL} from '../../services/panelMedia.js';
import {discordTime} from './discordTime.js';
import {addPublicationGallery,withPublicationMedia} from './publicationMedia.js';
export const announcementChoices={understood:{label:'Sim',emoji:'confirmacao'},question:{label:'Não entendi',emoji:'duvida'},unavailable:{label:'Não',emoji:'unadd'},ask:{label:'Tirar dúvida',emoji:'duvida'}};
export function announcementPanel(guild,event,record,author){
 const media=panelMedia(guild.id),title=`# ${emoji('megafone')} Central de avisos`,raw={type:17,accent_color:0xe85d98,components:[{type:10,content:title}]};
 if(event.gincanaFlowVersion!==1&&media.thumbnail)mediaHeader(raw,title,guild.iconURL?.({extension:'png',size:256}));
 const box=new ContainerBuilder(raw);
 box.addTextDisplayComponents(text('> Leia o comunicado e escolha uma resposta abaixo.'));
 separator(box);
 box.addTextDisplayComponents(text(`### ${record.title}\n${record.description}`));
 if(record.mediaRef)addPublicationGallery(box,record.mediaRef);
 else if(event.gincanaFlowVersion!==1&&media.enabled&&mediaURL(media.bannerUrl)){box.addTextDisplayComponents(text(`-# ${emoji('sino')} Status da comunidade`));box.addMediaGalleryComponents(new MediaGalleryBuilder({items:[{media:{url:media.bannerUrl},description:'Zero Two • Status da comunidade'}]}));}
 separator(box);
 box.addActionRowComponents(row(...Object.entries(announcementChoices).map(([key,c])=>new ButtonBuilder().setCustomId(`za1:${event.id}:${record.id}:${key}`).setLabel(c.label).setEmoji(emojis[c.emoji]).setStyle(ButtonStyle.Secondary))));
 box.addTextDisplayComponents(text(`-# ${emoji('user')} Publicado por: ${escapeMarkdown(author.name)} · ${discordTime(record.at)}\n-# Suas respostas são privadas e podem ser alteradas.`));
 return withPublicationMedia({...payload(box),flags:MessageFlags.IsComponentsV2},record.mediaRef,{guildId:guild.id,eventId:event.id});
}
