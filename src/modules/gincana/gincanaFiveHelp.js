import {emoji,categoryEmoji,commandEmoji} from '../../services/emojis.js';
import {StringSelectMenuBuilder} from 'discord.js';
import {decoratedContainer,text,row,button,payload,footer,customId} from '../../services/panels.js';
import {availableGincanaCommands,commandCategories} from './commandCatalog.js';

export function fiveHelp(s){
 const profile=s.helpProfile||{},page=s.page||'catalogo',all=availableGincanaCommands(profile),box=decoratedContainer({...s,noMedia:true},'# 📚 Comandos da gincana');
 const options=commandCategories.filter(([value])=>value==='gincana'||availableGincanaCommands(profile,value).length).map(([value,label])=>({value,label,emoji:categoryEmoji(value),description:value==='gincana'?'Todos os comandos permitidos ao seu perfil.':'Comandos agrupados por assunto.'}));
 if(page==='catalogo')box.addTextDisplayComponents(text(`Escolha uma categoria para consultar os **${all.length} comandos e atalhos** do seu perfil.\n> **[Painel]** abre controles. **[Comando por chat]** usa argumentos na mensagem. **[Comando/Painel]** combina os dois.\n-# Use nomes ou números das equipes. Campos entre < > devem ser substituídos pelos valores reais.`));
 else{
  const entries=availableGincanaCommands(profile,page),pages=Math.max(1,Math.ceil(entries.length/5));s.helpPage=Math.max(0,Math.min(s.helpPage||0,pages-1));
  box.addTextDisplayComponents(text(`**${commandCategories.find(([value])=>value===page)?.[1]||'Gincana'}** · página ${s.helpPage+1}/${pages}\n> As ações ainda respeitam as permissões, a equipe e o estado da gincana.`));
  for(const entry of entries.slice(s.helpPage*5,s.helpPage*5+5))box.addTextDisplayComponents(text(emoji(commandEmoji(entry.syntax,entry.category).name)+' **['+entry.type+']** `'+entry.syntax+'`\n> '+entry.description));
  if(!entries.length)box.addTextDisplayComponents(text('Nenhum comando desta categoria está disponível para o perfil atual.'));
  if(pages>1)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'help-topic')).setPlaceholder('Ir para uma página').addOptions(Array.from({length:pages},(_,n)=>({label:'Página '+(n+1),value:String(n),emoji:commandEmoji(entries[n*5]?.syntax||'',page),description:entries[n*5]?.syntax.slice(0,100)||'Continuar comandos',default:n===s.helpPage})))));
  box.addActionRowComponents(row(button(s,'help-prev','◀️ Anterior').setDisabled(!s.helpPage),button(s,'help-next','Próxima ▶️').setDisabled(s.helpPage>=pages-1),button(s,'catalogo','📚 Catálogo'),...(page==='administracao'?[button(s,'gincana','🏆 Todos da gincana')]:[])));
 }
 box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'catalogo-select')).setPlaceholder('Escolher categoria').addOptions(options)));
 return payload(footer(box,s));
}
