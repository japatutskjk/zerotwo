import {topPortraits} from './cardPortraits.js';
import {addCard} from './imageCard.js';
import {emoji} from '../../services/emojis.js';
import {gincanaProfile} from './profile.js';
import {stateLabel,kindLabel,dateLabel} from './presentation.js';
import {publicUserLabel} from './privacyRules.js';
import { escapeMarkdown, StringSelectMenuBuilder, ModalBuilder, LabelBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { decoratedContainer, footer, text, row, button, separator, payload, customId, MessageFlags, ButtonStyle } from '../../services/panels.js';
import { getEvent, ownTeam, teamPoints, findTeam } from '../../services/gincanaService.js';
import { readEvents } from '../../services/gincanaStore.js';
import { readGincanaConfig, isOwner } from '../../services/guildConfig.js';
import { ranking, paginate, displayRanking, isRankingFrozen } from './rankingService.js';
import { statusNames } from './eventService.js';
import { history, transactionSummary } from './pointsService.js';
import { provisioningSummary } from './provisioningService.js';
export const short = (value,n=45)=>escapeMarkdown(String(value).length>n?String(value).slice(0,n-1)+'…':String(value));
export const stamp = value => dateLabel(value??new Date().toISOString());
const rankMark = index => ['ranking1','ranking2','ranking3'][index]&&emoji(['ranking1','ranking2','ranking3'][index]) || `${index+1}º`;
const option = (value,label,description)=>({value,label:String(label).slice(0,100),...(description?{description:String(description).slice(0,100)}:{})});
function controls(s,box){separator(box);return box;}
function back(s,box,target='home'){box.addActionRowComponents(row(button(s,target,'↩️ Voltar'),button(s,'refresh','🔄 Atualizar')));}
function pagination(s,box,part,previous='prev',next='next'){
 box.addActionRowComponents(row(button(s,previous,'◀️ Anterior').setDisabled(!part.page),button(s,'noop',`📄 ${part.page+1}/${part.pages}`).setDisabled(true),button(s,next,'▶️ Próxima').setDisabled(part.page===part.pages-1)));
}
export function buildScreen(s) {
 const event=getEvent(s.guildId),team=ownTeam(event,s.ownerId),page=s.page||'home';
 if(page==='home'&&event?.gincanaFlowVersion===1){const profile=gincanaProfile(s.guild||{id:s.guildId},s.ownerId,event,{admin:s.access==='admin'}),box=decoratedContainer({...s,noMedia:true},'# 🏆 Gincana',`Visualizando como: ${profile.label}`);box.addTextDisplayComponents(text('Continue no seu painel pessoal para ver equipes, inscrições e os cinco desafios.'));box.addActionRowComponents(row(button(s,'fivehome','✨ Abrir meu painel',ButtonStyle.Primary)));return payload(footer(box,s));}
 const visibleRanking=(e,kind,teamId)=>displayRanking(e,kind,teamId,!!(s.private&&s.access==='admin'));
 const shownPoints=t=>isRankingFrozen(event)&&!(s.private&&s.access==='admin')?(visibleRanking(event).find(r=>r.id===t.id)?.points??'oculto'):teamPoints(event,t);
 let card;
 let box=decoratedContainer(s,`## ${page==='home'?'🏆 ZERO TWO • GINCANA':titles[page]||'🏆 GINCANA'}`);
 if(!readGincanaConfig(s.guildId).enabled)return payload(footer(box.addTextDisplayComponents(text('🔴 Gincana desativada. Reabra após a ativação.')),s));
 if(page==='home') {
  box.addTextDisplayComponents(text(`-# Painel ${s.access==='admin'?'do administrador':s.access==='leader'?'do líder':s.access==='vice'?'do vice':'do membro'}`));
  const teams=event?.teams||[],participants=teams.reduce((n,t)=>n+t.members.length,0);
  box.addTextDisplayComponents(text(event?`${emoji('setapng')} **${short(event.name,80)}** · ${statusNames[event.status]}\n> ${event.status==='running'?'A Gincana está em andamento. Confira as informações abaixo.':'Confira o estado do evento e as opções disponíveis abaixo.'}\n\n${emoji('pontinhorosabrilhante')} **Equipes participando:** ${teams.length}\n${emoji('pontinhorosabrilhante')} **Membros participantes:** ${participants}\n${emoji('pontinhorosabrilhante')} **Sua equipe:** ${team?short(team.name):'Você ainda não está em uma equipe.'}\n-# Última atualização em: ${stamp()}`:'Nenhum evento criado. Um administrador pode criar o evento e suas equipes.'));
  const top=visibleRanking(event).slice(0,3);if(top.length)box.addTextDisplayComponents(text(top.map((item,i)=>`${rankMark(i)} #${item.number} • ${short(item.name,30)} — **${item.points} pts**`).join('\n')));
  if(s.access==='admin') {
   if(['finished','archived'].includes(event?.status)) {
    box.addTextDisplayComponents(text('**Este evento foi encerrado e está somente para leitura.**\nPara continuar, selecione outro evento ou crie um novo. Se encerrou por engano, um dono pode reabri-lo; ele voltará pausado e deverá ser retomado.'));
    box.addActionRowComponents(row(button(s,'selectevent','📅 Selecionar evento',ButtonStyle.Primary),button(s,'eventcreate','➕ Novo evento'),button(s,'eventreopen','🔓 Reabrir evento').setDisabled(!s.guild||!isOwner(s.guild,s.ownerId))));
   }

   controls(s,box);
   box.addTextDisplayComponents(text('### 🧭 Acesso rápido\n> Escolha uma área. As opções de gestão ficam no menu abaixo.'));
   box.addActionRowComponents(row(button(s,'teams','👥 Equipes',ButtonStyle.Primary),button(s,'ranking','🏆 Ranking'),button(s,'missions','🎯 Missões'),button(s,'registrations','📝 Inscrições')));
   const areas=[['points','⭐ Pontuação'],['events','📅 Evento'],['games','🎮 Minijogos'],['live','🎙️ Voz e Arena'],['recognition','🏅 Resultados'],['summary','📊 Resumo'],...(s.guild&&isOwner(s.guild,s.ownerId)?[['resetconfig','⚙️ Redefinir configurações']]:[])];
   box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'navigate')).setPlaceholder('⚙️ Outras áreas da gincana').addOptions(areas.map(([value,label])=>({value,label})))));


  } else {
   if(team){const position=visibleRanking(event).findIndex(item=>item.id===team.id)+1;box.addTextDisplayComponents(text(`### #${team.number} • ${short(team.name)}\n**Perfil:** ${team.leaderId===s.ownerId?'Líder':'Membro'} · **Posição:** ${position}º\n**Seus pontos:** ${event.scores[s.ownerId]||0}\n**Equipe:** ${shownPoints(team)} pts · ${team.members.length} integrantes`));}
   else box.addTextDisplayComponents(text('Você ainda não está em uma equipe. Explore as equipes e missões; peça a um administrador para incluir você.'));
   controls(s,box);box.addActionRowComponents(row(button(s,'teams','👥 Equipes',ButtonStyle.Primary),button(s,'ranking','🏆 Ranking'),button(s,'missions','🎯 Missões'),button(s,'registrations','📝 Inscrições')));
   box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'navigate')).setPlaceholder('📂 Mais opções').addOptions([{value:'recognition',label:'🏅 Resultados e conquistas'},{value:'games',label:'🎮 Minijogos'},{value:'live',label:'🎙️ Voz e Arena'},...(team&&!['finished','archived'].includes(event?.status)?[{value:'leave',label:'🚪 Sair da equipe'}]:[])])));

  }
  box.addActionRowComponents(row(button(s,'personal','👤 Meu painel'),button(s,'help','❔ Ajuda'),button(s,'refresh','🔄 Atualizar')));
 } else if(page==='teams') {
  const part=paginate(event?.teams||[],s.listPage||0);s.listPage=part.page;
  box.addTextDisplayComponents(text(`${part.total} equipe(s) · página ${part.page+1}/${part.pages}\n${part.items.map(t=>`**#${t.number} • ${short(t.name,35)}** — ${shownPoints(t)} pts · ${t.members.length} integrantes`).join('\n')||'Nenhuma equipe criada.'}`));
  if(part.items.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'team')).setPlaceholder('Selecionar equipe').addOptions(part.items.map(t=>option(t.id,`#${t.number} • ${t.name}`)))));
  controls(s,box);if(s.access==='admin')box.addActionRowComponents(row(button(s,'create','➕ Criar equipe',ButtonStyle.Success).setDisabled(['finished','archived'].includes(event?.status))));pagination(s,box,part);back(s,box);
 } else if(page==='team') {
  const selected=event?.teams.find(t=>t.id===s.teamId);
  if(!selected){s.page='teams';return buildScreen(s);}
  if((isRankingFrozen(event)&&!s.private)||(s.access!=='admin'&&(!s.private||team?.id!==selected.id))){
   box.addTextDisplayComponents(text(`### #${selected.number} • ${short(selected.name,60)}\nTotal público: ${shownPoints(selected)} pts · ${selected.members.length} integrantes.\nDetalhes privados ficam disponíveis somente para a própria equipe.`));
   controls(s,box);box.addActionRowComponents(row(button(s,'personal','🔐 Meu painel privado')));back(s,box,'teams');return payload(footer(box,s));
  }
  const part=paginate(selected.members,s.memberPage||0);s.memberPage=part.page;
  box.addTextDisplayComponents(text(`### #${selected.number} • ${short(selected.name,60)}\n**Líder:** ${selected.leaderId?publicUserLabel(event,selected.leaderId,s.access==='admin'):'Não definido'}\n**Total:** ${teamPoints(event,selected)} pts · **Bônus próprio:** ${selected.bonus||0}\n**Integrantes:** ${part.total} · página ${part.page+1}/${part.pages}\n${part.items.map(id=>`${publicUserLabel(event,id,s.access==='admin')} — ${event.scores[id]||0} pts`).join('\n')||'Equipe sem integrantes.'}`));
  if(s.access==='admin')box.addTextDisplayComponents(text(`${provisioningSummary(selected)}\nCargo: ${selected.roleId?`<@&${selected.roleId}>`:'Pendente'} · Canal: ${selected.textChannelId?`<#${selected.textChannelId}>`:'Pendente'}${selected.provisionError?`\n${short(selected.provisionError,250)}`:''}${s.provisionNotice?`\n**Diagnóstico:** ${short(s.provisionNotice,350)}`:''}`));
  box.addTextDisplayComponents(text(`**Vice:** ${selected.viceId?publicUserLabel(event,selected.viceId,s.access==='admin'):'Vago'} · **Cor:** ${selected.color||'#e85d98'}\n**Pontos dos integrantes:** ${teamPoints(event,selected)-(selected.bonus||0)} · **Limite:** ${selected.maxMembers??readGincanaConfig(s.guildId).maxMembersPerTeam}\n**Posição:** ${visibleRanking(event).findIndex(t=>t.id===selected.id)+1}º`));
  controls(s,box);
  if(s.access==='admin') {
   const locked=['finished','archived'].includes(event.status);
   box.addActionRowComponents(row(button(s,'create','➕ Criar',ButtonStyle.Success).setDisabled(locked),button(s,'delete','🗑️ Excluir',ButtonStyle.Danger).setDisabled(locked)));
   box.addActionRowComponents(row(button(s,'add','👤 Adicionar').setDisabled(locked),button(s,'remove','➖ Remover integrante').setDisabled(locked||!selected.members.length),button(s,'leader','👑 Definir líder').setDisabled(locked)));
   box.addActionRowComponents(row(button(s,'transfer','🔀 Transferir').setDisabled(locked||!selected.members.length||event.teams.length<2),button(s,'teamedit','✏️ Editar').setDisabled(locked)));
   box.addActionRowComponents(row(button(s,'teamsync','🔎 Sincronizar'),button(s,'teamrepair','🔧 Reparar')));
   box.addActionRowComponents(row(button(s,'personal','👑 Liderança • privado')));
  }
  pagination(s,box,part,'memberprev','membernext');back(s,box,'teams');
 } else if(page==='ranking') {
  const list=visibleRanking(event,s.rankingKind||'equipes',s.rankingTeamId),part=paginate(list,s.rankPage||0);s.rankPage=part.page;
  card=addCard(box,{guild:s.guild,kind:'Ranking',title:event?.name||'Gincana',subtitle:s.rankingKind==='membros'?'CLASSIFICAÇÃO INDIVIDUAL':'CLASSIFICAÇÃO POR EQUIPE',stats:[['Página',(part.page+1)+'/'+part.pages]],rows:part.items.map((item,i)=>[(part.page*10+i+1)+'º   '+(item.name||'Participante'),item.points+' pts',item.number?topPortraits(event,item.id,{admin:s.private&&s.access==='admin'}):[]])});
  box.addTextDisplayComponents(text(`**${event?short(event.name):'Nenhum evento'}** · ${statusNames[event?.status]||'—'}\n**${s.rankingKind==='membros'?'Participantes atuais':'Equipes'}:** ${part.total} · página ${part.page+1}/${part.pages}\n${part.items.map((item,i)=>`${rankMark(part.page*10+i)} ${part.page*10+i+1}º ${item.number?`#${item.number} • ${short(item.name,28)}`:publicUserLabel(event,item.id,s.access==='admin')} — **${item.points} pts**`).join('\n')||'Nenhum resultado disponível.'}\n-# Atualizado em ${stamp()}\n-# Desempate: ${s.rankingKind==='membros'?'ID do usuário':'menor número fixo da equipe'}. Sem equipe não entra no ranking individual.`));
  controls(s,box);box.addActionRowComponents(row(button(s,'rankequipes','👥 Equipes'),button(s,'rankmembros','👤 Membros')));pagination(s,box,part,'rankprev','ranknext');back(s,box);
 } else if(page==='points') {
  const locked=event?.status!=='running';
  box.addTextDisplayComponents(text('Pontos de equipe são distribuídos **por integrante**. Bônus é um saldo fixo da equipe. Você verá o impacto antes de confirmar.'));
  if(locked)box.addTextDisplayComponents(text(`**Pontuação bloqueada: ${statusNames[event?.status]||'nenhum evento'}.**\nAbra Evento para iniciar/retomar, selecionar outro ou criar um novo.`));
  controls(s,box);box.addActionRowComponents(row(button(s,'pointsadd','➕ Adicionar pontos',ButtonStyle.Success).setDisabled(locked),button(s,'pointsremove','➖ Remover pontos',ButtonStyle.Danger).setDisabled(locked)));
  box.addActionRowComponents(row(button(s,'bonus','⭐ Bônus da equipe').setDisabled(locked),button(s,'bonusremove','➖ Remover bônus').setDisabled(locked)));box.addActionRowComponents(row(button(s,'history','📜 Histórico'),button(s,'events','📅 Evento')));back(s,box);
 } else if(page==='history') {
  if(!s.private){box.addTextDisplayComponents(text('Lançamentos e motivos detalhados são consultados em privado pela staff.'));box.addActionRowComponents(row(button(s,'scorehistory','🔐 Consultar histórico')));back(s,box,'points');return payload(footer(box,s));}
  const list=history(event,s.historyTarget),part=paginate(list,s.historyPage||0,5);s.historyPage=part.page;
  box.addTextDisplayComponents(text(`**${part.total} lançamento(s)** · página ${part.page+1}/${part.pages}\n${part.items.map(tx=>`**${short(tx.type,25)}** · ${tx.at?stamp(tx.at):'Instante legado não registrado'}\nPor ${tx.actorId?`<@${tx.actorId}>`:'sistema'} · ID \`${tx.id}\`\n${transactionSummary(tx,{privateReasons:true}).slice(0,500)}`).join('\n\n')||'Saldo legado sem histórico disponível. Lançamentos anteriores ao upgrade não foram inventados.'}`));
  controls(s,box);pagination(s,box,part,'historyprev','historynext');back(s,box,'points');
 } else if(page==='missions') {
  const part=paginate(event?.missions||[],s.missionPage||0);s.missionPage=part.page;
  box.addTextDisplayComponents(text(`${part.total} missão(ões) · página ${part.page+1}/${part.pages}\n${part.items.map(m=>`**#${m.number} • ${short(m.title,35)}** — ${m.points} pts de bônus\n${stateLabel(m.status)} · ${m.awards.length} prêmio(s) distribuído(s)`).join('\n\n')||'Nenhuma missão criada.'}`));
  if(part.items.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'mission')).setPlaceholder('Ver missão').addOptions(part.items.map(m=>option(m.id,`#${m.number} • ${m.title}`)))));
  controls(s,box);if(s.access==='admin')box.addActionRowComponents(row(button(s,'missioncreate','➕ Criar missão').setDisabled(!event||['finished','archived'].includes(event.status))));pagination(s,box,part);back(s,box);
 } else if(page==='mission') {
  if(s.creationNotice)box.addTextDisplayComponents(text(s.creationNotice));
  const m=event?.missions.find(item=>item.id===s.missionId);if(!m){s.page='missions';return buildScreen(s);}
  box.addTextDisplayComponents(text(`### 🎯 #${m.number} • ${short(m.title,80)}\n${short(m.description||'Sem descrição.',400)}\n**Prêmio:** ${m.points} pts em bônus próprio da equipe\n**Estado:** ${stateLabel(m.status)} · **Vencedoras:** ${m.awards.length}/${m.winnerLimit||'sem limite'}\n**Abertura:** ${m.opensAt?stamp(m.opensAt):'Manual'} · **Fechamento:** ${m.closesAt?stamp(m.closesAt):'Manual'}\n${m.awards.map(a=>`Equipe #${event.teams.find(t=>t.id===a.teamId)?.number||event.deletedTeams.find(t=>t.id===a.teamId)?.number||'?'}: ${a.reversedAt?'prêmio estornado':`+${a.points} pts`} — ${stamp(a.at)}`).join('\n')||'Prêmio ainda não distribuído.'}`));
  controls(s,box);if(s.access==='admin') {
   const locked=['finished','archived'].includes(event.status);
   box.addActionRowComponents(row(button(s,'missionopen','🔓 Abrir').setDisabled(locked||m.status!=='draft'),button(s,'missionclose','🔒 Encerrar').setDisabled(locked||m.status!=='open'),button(s,'missioncancel','❌ Cancelar',ButtonStyle.Danger).setDisabled(locked||m.status==='cancelled')));
   box.addActionRowComponents(row(button(s,'missionaward','🏅 Premiar equipe',ButtonStyle.Success).setDisabled(m.status!=='open'||event.status!=='running'),button(s,'missionedit','✏️ Editar').setDisabled(locked||!!m.awards.length)));
  }box.addActionRowComponents(row(button(s,'missionprivate','🔐 Entregas / modelo privado')));back(s,box,'missions');
 } else if(page==='events') {
  const events=readEvents(s.guildId),part=paginate(events,s.eventPage||0);s.eventPage=part.page;
  box.addTextDisplayComponents(text(`**Atual:** ${event?short(event.name):'Nenhum'} · ${statusNames[event?.status]||'—'}\n${part.items.map(e=>`**${short(e.name)}** — ${statusNames[e.status]}`).join('\n\n')||'Nenhum evento criado.'}`));
  if(part.items.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(customId(s,'event')).setPlaceholder('Selecionar evento corrente').addOptions(part.items.map(e=>option(e.id,e.name,statusNames[e.status])))));
  controls(s,box);box.addActionRowComponents(row(button(s,'eventcreate','➕ Criar evento'),button(s,'eventedit','✏️ Editar').setDisabled(!event||['finished','archived'].includes(event.status)),button(s,'eventstart','▶️ Iniciar').setDisabled(event?.status!=='preparation'),button(s,'eventpause',event?.status==='paused'?'▶️ Retomar':'⏸️ Pausar').setDisabled(!['running','paused'].includes(event?.status))));
  box.addActionRowComponents(row(button(s,'eventfinish','🏁 Encerrar competição',ButtonStyle.Danger).setDisabled(!['running','paused'].includes(event?.status)),button(s,'eventreopen','🔓 Reabrir').setDisabled(!['finished','archived'].includes(event?.status)),button(s,'eventhistory','📚 Histórico')));pagination(s,box,part);back(s,box);
 } else if(page==='eventhistory') {
  const snapshots=readEvents(s.guildId).flatMap(e=>(e.history||[]).map(snapshot=>({...snapshot,eventId:e.id}))).reverse(),part=paginate(snapshots,s.listPage||0,5);
  s.listPage=part.page;box.addTextDisplayComponents(text(part.items.map(h=>`**${short(h.name)}** · ${stamp(h.at)}\n${h.ranking.slice(0,3).map((t,i)=>`${rankMark(i)} #${t.number} ${short(t.name,22)}: ${t.points} pts`).join('\n')}`).join('\n\n')||'Nenhum encerramento registrado.'));controls(s,box);pagination(s,box,part);back(s,box,'events');
 } else if(page==='summary') {
  box.addTextDisplayComponents(text(event?`**${short(event.name,80)}**\nEstado: ${statusNames[event.status]}\nEquipes: ${event.teams.length} · excluídas: ${event.deletedTeams.length}\nParticipantes: ${event.teams.reduce((n,t)=>n+t.members.length,0)}\nMissões: ${event.missions.length} · lançamentos: ${event.transactions.length}\nCriado: ${event.createdAt?stamp(event.createdAt):'Legado'}\nInício: ${event.startedAt?stamp(event.startedAt):'Não registrado'}\nFim: ${event.finishedAt?stamp(event.finishedAt):'Não finalizado'}`:'Nenhum evento criado.'));controls(s,box);back(s,box);
 } else if(page==='confirm') {
  const p=s.pending,needsReason=p?.requiresReason&&(!s.private||!p.reason);
  box.addTextDisplayComponents(text(needsReason?'Ajuste manual: informe o motivo em formulário privado antes de revisar e confirmar. Nenhuma pontuação foi alterada.':(p?.summary||'Confirmação expirada.')));
  if(p?.reason&&s.private)box.addTextDisplayComponents(text('Motivo privado: '+short(p.reason,400)));
  controls(s,box);if(p?.requiresReason)box.addActionRowComponents(row(button(s,'adjustreason','✍️ '+(p.reason?'Editar motivo':'Justificar ajuste'))));
  box.addActionRowComponents(row(button(s,'confirm','✅ Confirmar',ButtonStyle.Danger,p?.id).setDisabled(!!needsReason),button(s,'cancelconfirm','❌ Cancelar',ButtonStyle.Secondary,p?.id)));
 } else {
  const c=readGincanaConfig(s.guildId);
  box.addTextDisplayComponents(text(`**Consulta**\n\`zero.gincana inscricoes\` · participar, desistir e consultar fila em privado\n\`zero.gincana\` · \`zero.gincana equipes\` · \`zero.gincana meu\`\n\`zero.gincana equipe <nome|#>\`\n\`zero.gincana ranking equipes|membros\`\n\`zero.gincana missao listar\`\n\n${s.access==='admin'?'**Gestão**\n`zero.gincana inscricoes abrir|fechar|listar|sortear|espera|exportar`\n`zero.gincana evento editar <id>` · `zero.gincana evento reabrir <id>`\n`zero.gincana evento modelo myroth` · prévia e confirmação do dono\n`zero.gincana criar <nome>`\n`zero.gincana pontos add|remover <alvo> <n>`\n`zero.gincana pontos bonus|bonusremover <equipe> <n>`\n`zero.gincana evento criar Nome` · `zero.gincana evento iniciar`\n`zero.gincana missao criar "Título" <pontos>`\n\n':''}Pontos de equipe: +10 × 3 pessoas = +30. Bônus de equipe: +10 no total.\nCanais: ${c.commandChannels.mode==='all'?'todos':c.commandChannels.ids.slice(0,8).map(id=>`<#${id}>`).join(', ')||'nenhum'}\nEvento: ${statusNames[event?.status]||'Nenhum'}\nCatálogo completo: \`zero.ajuda\`.`));controls(s,box);back(s,box);
 }
 return {...payload(footer(box,s)),attachments:[],...(card?{files:[card]}:{})};
}
const titles={teams:'👥 GINCANA • EQUIPES',team:'👥 GINCANA • EQUIPE',ranking:'🏆 GINCANA • RANKING',points:'⭐ GINCANA • PONTUAÇÃO',history:'📜 GINCANA • HISTÓRICO',missions:'🎯 GINCANA • MISSÕES',mission:'🎯 GINCANA • MISSÃO',events:'📅 GINCANA • EVENTOS',eventhistory:'📚 GINCANA • ENCERRAMENTOS',summary:'📊 GINCANA • RESUMO',confirm:'⚠️ GINCANA • CONFIRMAÇÃO',help:'❔ GINCANA • AJUDA'};
export function form(s,action,title,fields,token='') {
 const modal=new ModalBuilder().setCustomId(customId(s,action,token)).setTitle(title.slice(0,45));
 for(const [id,label,placeholder,required=true,long=false,value] of fields){
  const input=new TextInputBuilder().setCustomId(id).setStyle(long?TextInputStyle.Paragraph:TextInputStyle.Short).setPlaceholder(placeholder.slice(0,100)).setRequired(required).setMaxLength(long?400:100);
  if(value!==undefined&&value!==null&&String(value)!=='')input.setValue(String(value));
  modal.addLabelComponents(new LabelBuilder().setLabel(label.slice(0,45)).setTextInputComponent(input));
 }
 return modal;
}
export const v2=MessageFlags.IsComponentsV2;
