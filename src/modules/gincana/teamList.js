import {EmbedBuilder,escapeMarkdown} from 'discord.js';

export function teamListEmbeds(event){
 const make=()=>new EmbedBuilder().setColor(0xef91ac).setTitle('Equipes da gincana');
 const embeds=[make()];
 if(!event?.teams.length){embeds[0].setDescription('Nenhuma equipe criada.');return embeds;}
 for(const team of [...event.teams].sort((a,b)=>a.number-b.number)){
  const name=escapeMarkdown(team.name.charAt(0).toLocaleUpperCase('pt-BR')+team.name.slice(1));
  const mention=id=>id?'<@'+id+'>':'Vago';
  const members=team.members.filter(id=>id!==team.leaderId&&id!==team.viceId);
  const fields=[];
  const header='**Líder:** '+mention(team.leaderId)+'\n**Vice:** '+mention(team.viceId)+'\n**Membros:**';
  let body=header;
  for(const id of members){const part=' '+mention(id);if(body.length+part.length>1000){fields.push(body);body='**Membros (continuação):**';}body+=part;}
  fields.push(body+(members.length?'':' Nenhum outro integrante.'));
  for(const [i,value] of fields.entries()){
   const title='Equipe '+name+(i?' (continuação)':'');
   if(embeds.at(-1).length+title.length+value.length>5900||embeds.at(-1).data.fields?.length>=25)embeds.push(make());
   embeds.at(-1).addFields({name:title,value});
  }
 }
 return embeds;
}
