import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {ContainerBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,MessageFlags,PermissionFlagsBits} from 'discord.js';
import {jsonStore} from './jsonStore.js';
import {emoji,emojis} from './emojis.js';
import {userError} from './chatPrompt.js';

const store=jsonStore('config.json');
const gifs=[
 'https://media1.tenor.com/m/cmVNQrF2IscAAAAC/zero-two-hiro.gif',
 'https://media1.tenor.com/m/TeA5u_JwY7oAAAAC/kiss-darling-in-the-franxx.gif',
 'https://media1.tenor.com/m/x126YTmuEGUAAAAC/anime-darling-in-the-franxx.gif',
 'https://media1.tenor.com/m/gKVTbkXjawUAAAAC/darling-in-the-franxx-zero-two.gif',
];
const mention=arg=>/^<@!?(\d{17,20})>$/.exec(arg)?.[1];
const couple=m=>m.users.map(id=>'<@'+id+'>').join(' e ');
export async function marry(message,args){
 const ids=args.map(mention);
 if(ids.length!==2||ids.some(id=>!id)||ids[0]===ids[1])throw userError('Mencione duas pessoas diferentes. Use `zero.casar @pessoa1 @pessoa2`.');
 const members=await Promise.all(ids.map(id=>message.guild.members.fetch(id)));
 if(members.some(m=>m.user.bot))throw userError('Escolha duas pessoas do servidor.');
 const marriage=store.change(message.guildId,{},guild=>{
  guild.marriages??=[];
  const existing=guild.marriages.find(m=>m.users.some(id=>ids.includes(id)));
  if(existing){
   if(existing.users.every(id=>ids.includes(id)))return existing;
   throw userError('Uma dessas pessoas já está casada. Consulte o casal antes de usar `zero.divorciar`.');
  }
  const index=guild.weddingCount||0;
  const entry={id:randomUUID(),users:ids,officiant:message.author.id,gif:gifs[index%gifs.length]};
  guild.weddingCount=index+1;guild.marriages.push(entry);return entry;
 });
 const gif=gifs.includes(marriage.gif)?marriage.gif:gifs[0];
 const name=new URL(gif).pathname.split('/').pop();
 const attachment=fileURLToPath(new URL('../assets/weddings/'+name,import.meta.url));
 const box=new ContainerBuilder().setAccentColor(0xef91ac)
  .addTextDisplayComponents(t=>t.setContent('# '+emoji('love')+' Casamento'))
  .addTextDisplayComponents(t=>t.setContent(emoji('pontinhorosabrilhante')+' '+couple(marriage)+' acabaram de dizer **sim**!'))
  .addMediaGalleryComponents(g=>g.addItems(i=>i.setURL('attachment://'+name).setDescription('Beijo de Zero Two e Hiro')));
 const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('wedding:'+marriage.id).setStyle(ButtonStyle.Secondary).setEmoji(emojis.mensagemcoracao).setLabel('Felicitar o casal'));
 await message.channel.send({flags:MessageFlags.IsComponentsV2,components:[box,row],files:[{attachment,name}],allowedMentions:{users:ids}});
}
export async function congratulate(i){
 if(!i.isButton?.()||!i.customId.startsWith('wedding:'))return false;
 const m=store.read(i.guildId,{}).marriages?.find(v=>v.id===i.customId.slice(8));
 if(!m){await i.reply({content:'Este casamento já terminou.',flags:MessageFlags.Ephemeral});return true;}
 await i.reply({content:emoji('heart')+' Felicidades ao casal, '+couple(m)+'!',allowedMentions:{users:m.users}});return true;
}
export async function divorce(message,args){
 const ids=args.map(mention);
 if(ids.length>2||ids.some(id=>!id)||new Set(ids).size!==ids.length)throw userError('Use `zero.divorciar` para o seu casamento ou `zero.divorciar @pessoa1 @pessoa2`.');
 const wanted=ids.length===2?ids:[message.author.id,...ids];
 const marriage=store.change(message.guildId,{},guild=>{
  const m=guild.marriages?.find(v=>wanted.every(id=>v.users.includes(id)));
  if(!m)throw userError('Nenhum casamento encontrado para essas pessoas neste servidor.');
  if(!m.users.includes(message.author.id)&&m.officiant!==message.author.id&&!message.member?.permissions?.has(PermissionFlagsBits.Administrator))throw userError('O casal, quem celebrou o casamento ou um administrador pode registrar o divórcio.');
  guild.marriages=guild.marriages.filter(v=>v.id!==m.id);return m;
 });
 const box=new ContainerBuilder().setAccentColor(0xaa8295).addTextDisplayComponents(t=>t.setContent('## '+emoji('coracaopartido')+' Divórcio registrado\n'+emoji('pontinhorosabrilhante')+' '+couple(marriage)+' encerraram o casamento.'));
 await message.channel.send({flags:MessageFlags.IsComponentsV2,components:[box],allowedMentions:{users:marriage.users}});
}
