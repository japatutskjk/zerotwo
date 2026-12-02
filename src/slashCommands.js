import {stageChange} from './modules/gincana/stages.js';
import {ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits} from 'discord.js';
import {handlePrefixCommand} from './prefixCommands.js';

const routes = {
  evento:'Abra ou feche o dia da gincana.',
  ajuda: 'Consulte os catálogos de comandos da Zero Two.',
  gincana: 'Abra seu painel ou execute um comando da gincana.',
  config: 'Configure a gincana neste servidor.',
  equipe: 'Crie equipes da gincana com um limite de participantes.',
  ranking: 'Consulte a classificação da gincana.',
  ping: 'Consulte a latência da Zero Two.',
};

export async function registerSlashCommands(client) {
  const manager = client.application.commands;
  const existing = await manager.fetch();
  for (const [name, description] of Object.entries(routes)) {
    const options = name==='evento'?[{type:1,name:'abrir',description:'Criar canais e anunciar o dia',options:[{type:3,name:'nome',description:'Nome dos canais',required:true,max_length:85},{type:4,name:'dia',description:'Número do dia',min_value:1,max_value:5}]},{type:1,name:'fechar',description:'Encerrar o dia e excluir seus dois canais'}]:name==='gincana'?[{type:1,name:'status',description:'Consultar a situação atual'},{type:1,name:'painel',description:'Abrir seu painel'},{type:1,name:'executar',description:'Usar outro comando da gincana',options:[{type:3,name:'comando',description:'Comando e argumentos',required:true}]}]:name==='config' ? [{
      type: ApplicationCommandOptionType.String, name: 'comando',
      description: name === 'gincana' ? 'Ex.: equipe criar Azul, Verde | 10 ou ranking' : 'Ex.: automatica ou gincana',
      max_length: 1500,
    }] : name === 'equipe' ? [
      {type:ApplicationCommandOptionType.String, name:'nomes', description:'Nomes das equipes separados por vírgula', required:true},
      {type:ApplicationCommandOptionType.Integer, name:'limite', description:'Máximo de membros em cada equipe', required:true, min_value:1, max_value:50},
    ] : [];
    const data = {name, description, options};
    const current = existing.find(cmd => cmd.name === name && cmd.type === 1);
    if (!current) await manager.create(data);
    else if (!current.equals(data)) await manager.edit(current.id, data);
  }
}

export async function handleSlashCommand(i) {
  if (!i.isChatInputCommand?.() || !Object.hasOwn(routes, i.commandName)) return false;
  const ephemeral = MessageFlags.Ephemeral;
  if (!i.inGuild() || !i.channel?.isSendable() || !i.memberPermissions?.has(i.channel.isThread() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages)) {
    await i.reply({content:'Use este comando em um canal onde você possa enviar mensagens.',flags:ephemeral});
    return true;
  }
  await i.deferReply({flags:ephemeral});
  if(i.commandName==='evento'){
    try{await i.editReply(await stageChange(i.guild,i.user.id,i.options.getSubcommand()==='fechar'?'close':'open',i.options.getString('nome'),i.options.getInteger('dia')));}catch(error){await i.editReply(error.publicMessage||'Confira as permissões de criar canais e anunciar.');}return true;
  }
  let content = ('zero.' + i.commandName + ' ' + (i.options.getString('comando') || '')).trimEnd();
  if(i.commandName==='gincana'&&i.options.getSubcommand(false)==='status')content='zero.gincana status';
  if(i.commandName==='equipe') content='zero.gincana equipe criar '+i.options.getString('nomes',true)+' | '+i.options.getInteger('limite',true);
  if(i.commandName==='ranking') content='zero.gincana ranking';
  const message = {
    content, id:i.id, createdTimestamp:i.createdTimestamp, client:i.client,
    guild:i.guild, guildId:i.guildId, channel:i.channel, channelId:i.channelId,
    member:i.member, author:i.user, inGuild:()=>true,
    reply:payload=>i.channel.send(payload),
  };
  await handlePrefixCommand(message);
  await i.editReply('Comando processado neste canal.');
  return true;
}
