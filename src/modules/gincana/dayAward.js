import {readFile} from 'node:fs/promises';
import {EmbedBuilder,ButtonBuilder,ButtonStyle,ActionRowBuilder} from 'discord.js';
import {requireAccess} from './access.js';
import {findTeam,getEvent} from '../../services/gincanaService.js';
import {userError} from '../../services/chatPrompt.js';
import {imageFromChat,fetchPublicationImage,imageExtension,publicationUploadLimit} from './publicationMedia.js';
import {changeEvents} from '../../services/gincanaStore.js';

const pending=new Set();
export async function awardDay(message,args){
 const match=/^(.+)\s+dia\s+([1-5])$/i.exec(args.join(' '));
 if(!match)throw userError('Use zero.gincana premiar <equipe> dia <1 a 5>.');
 const {guild,guildId,author,channel}=message;
 const authorize=()=>requireAccess(guild,author.id,channel,true);
 await authorize();
 const event=getEvent(guildId),team=findTeam(event,event?.teams.find(t=>t.name.toLowerCase().replace(/[ao]$/,'')===match[1].toLowerCase().replace(/[ao]$/,''))?.id||match[1]),day=match[2];
 const key=[guildId,event.id,day].join(':');
 if(pending.has(key))throw userError('Já existe uma premiação em andamento para esse dia.');
 pending.add(key);
 try{
  const standard=day==='1'&&/^amarel[ao]$/i.test(team.name)&&guildId==='1488578511563395194';
  await message.reply('Envie no chat o anexo ou o link direto da imagem da premiação.'+(standard?' Para usar a arte da Equipe Amarela com 30 pontos, escreva `padrão`.':'')+' Para sair, escreva `cancelar`.');
  const responses=await channel.awaitMessages({filter:m=>m.author.id===author.id&&!m.content.startsWith('zero.'),max:1,time:600000});
  const response=responses.first();
  if(!response||response.content.trim().toLowerCase()==='cancelar')return message.reply('Premiação cancelada.');
  const bytes=standard&&/^padr[aã]o$/i.test(response.content.trim())?await readFile(new URL('./premio-myroth-amarela.jpg',import.meta.url)):await fetchPublicationImage(imageFromChat(response).url,{limit:publicationUploadLimit(message)});
  const name='premiacao-dia-'+day+'.'+imageExtension(bytes);
  const {config}=await authorize();
  const current=getEvent(guildId);
  if(current?.id!==event.id||!current.teams.some(t=>t.id===team.id))throw userError('A gincana ou a equipe mudou. Abra a premiação novamente.');
  const ids=[config.publicationChannelId,config.recognition.hallChannelId];
  if(ids.some(id=>!id))throw userError('Configure os canais de avisos e Hall da Fama em zero.config gincana.');
  const saved=current.dayAwards?.[day];
  if(saved&&saved.teamId!==team.id)throw userError('Esse dia já tem outra equipe premiada.');
  for(const id of new Set(ids)){
   if(saved?.messages?.[id])continue;
   const destination=await guild.channels.fetch(id);
   const post=await destination.send({embeds:[new EmbedBuilder().setTitle('🏆 Vencedora do dia '+day).setDescription('Parabéns, **Equipe '+team.name+'**!').setImage('attachment://'+name)],files:[{attachment:bytes,name}],components:[new ActionRowBuilder().addComponents(...[['ranking','Ver ranking'],['team','Ver minha equipe']].map(([page,label])=>new ButtonBuilder().setCustomId('dayaward:'+event.id+':'+page).setLabel(label).setStyle(ButtonStyle.Secondary)))],allowedMentions:{parse:[]}});
   changeEvents(guildId,events=>{const e=events.find(v=>v.id===event.id);e.dayAwards??={};e.dayAwards[day]??={teamId:team.id,messages:{}};e.dayAwards[day].messages[id]=post.id;});
  }
  await message.reply('Premiação registrada nos canais de avisos e Hall da Fama.');
 }finally{pending.delete(key);}
}
