import {calendarDay} from './discordTime.js';
import {publicUserLabel} from './privacyRules.js';
import {newSession,getSession,decoratedContainer,footer,text,row,button,payload,MessageFlags,privateError} from '../../services/panels.js';
import {StringSelectMenuBuilder,UserSelectMenuBuilder} from 'discord.js';
import {readEvents} from '../../services/gincanaStore.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {requireAccess} from './access.js';
import {displayRanking,paginate,isRankingFrozen} from './rankingService.js';
import {ledgerRanking} from './rankingFilters.js';
import {history,transactionSummary} from './pointsService.js';
import {form,short,stamp} from './ui.js';
import {userError} from '../../services/chatPrompt.js';
import {validateMember} from '../../services/gincanaService.js';
const eventFor=(guildId,eventId)=>readEvents(guildId).find(e=>e.id===eventId);
const make=(source,eventId,extra={})=>newSession('sr1',{guild:source.guild,guildId:source.guildId,channel:source.channel,channelId:source.channelId||source.channel?.id,author:source.author||source.user},{guild:source.guild,channel:source.channel,eventId,kind:'sr1',page:'equipes',offset:0,...extra});
export async function openPrivateRanking(i,eventId,{historyMode=false,target}={}){
 await validateMember(i.guild,i.user.id);
 const a=await requireAccess(i.guild,i.user.id,i.channel);if(historyMode&&!a.admin)throw userError('Histórico é exclusivo da staff.');
 const s=make(i,eventId,{private:true,admin:a.admin,page:historyMode?'history':'equipes',target});await i.editReply({...buildPrivateRanking(s),flags:MessageFlags.IsComponentsV2});s.message=await i.fetchReply?.();return s;
}
export async function openHistoryEntry(message,eventId,target){
 await requireAccess(message.guild,message.author.id,message.channel,true);if(!eventFor(message.guildId,eventId))throw userError('Nenhum evento criado.');
 const s=make(message,eventId,{historyMode:true,target});await message.channel.send({...payload(footer(decoratedContainer(s,'## 📜 Histórico de pontos').addTextDisplayComponents(text('Lançamentos e motivos detalhados são consultados em privado.')).addActionRowComponents(row(button(s,'open','🔐 Consultar histórico'))),s)),flags:MessageFlags.IsComponentsV2});return s;
}
export function buildPrivateRanking(s){
 const event=eventFor(s.guildId,s.eventId);if(!event)throw userError('Evento não encontrado.');
 const box=decoratedContainer(s,s.page==='history'?'## 📜 GINCANA • HISTÓRICO':'## 🏆 GINCANA • RANKING COMPLETO');
 if(s.page==='history'){
  if(!s.admin)throw userError('Histórico é exclusivo da staff.');const part=paginate(history(event,s.target),s.offset,3);s.offset=part.page;
  box.addTextDisplayComponents(text(`${short(event.name,70)} · página ${part.page+1}/${part.pages}\n${part.items.map(tx=>`**${short(tx.type,35)}** · ${tx.at?stamp(tx.at):'Instante legado não registrado'}\nAutor: ${tx.actorId?`<@${tx.actorId}>`:'sistema'} · origem: ${tx.origin||'legado'}\nID: \`${tx.transactionId||tx.id}\`\n${transactionSummary(tx,{privateReasons:true}).slice(0,650)}`).join('\n\n')||'Saldo legado sem histórico disponível.'}`));
  box.addActionRowComponents(row(button(s,'prev','◀️ Anterior').setDisabled(!part.page),button(s,'noop',`📄 ${part.page+1}/${part.pages}`).setDisabled(true),button(s,'next','▶️ Próxima').setDisabled(part.page===part.pages-1)));
 }else{
  let list=displayRanking(event,s.page,s.teamId,s.admin),note='Participantes atuais; pessoas sem equipe mantêm saldo, mas não entram neste ranking.';
  if(s.memberId){list=list.filter(r=>r.id===s.memberId);note='Filtro por participante atual.';}
  if(s.day||s.missionId){const filtered=ledgerRanking(event,{day:s.day,missionId:s.missionId,admin:s.admin,timeZone:readGincanaConfig(s.guildId).timeZone||'America/Sao_Paulo'});list=filtered.rows;note=`${filtered.label}\n${filtered.count} lançamento(s) comprovado(s); ${filtered.unverifiable} sem dados suficientes. Não inclui saldo legado sem prova.`;}
  const part=paginate(list,s.offset);s.offset=part.page;
  box.addTextDisplayComponents(text(`**${short(event.name,70)}**${isRankingFrozen(event)?' · 🔒 Placar público congelado':''}\n${s.admin?'Visão privada de staff: dados atuais.':''}\nPágina ${part.page+1}/${part.pages} · ${part.total} registros\n${part.items.map((t,index)=>`${part.page*10+index+1}º ${t.number?`#${t.number} ${short(t.name,45)}`:publicUserLabel(event,t.id,s.admin)} — **${t.points} pts**`).join('\n')||'Sem dados comprovados para este recorte.'}\n-# ${note}`));
  box.addActionRowComponents(row(button(s,'equipes','👥 Geral'),button(s,'membros','👤 Membros'),button(s,'clear','Limpar filtros')));
  if(event.teams.length)box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`sr1:${s.id}:team:`).setPlaceholder('Integrantes de uma equipe').addOptions(event.teams.map(t=>({label:`#${t.number} ${t.name}`.slice(0,100),value:t.id})))));
  box.addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(`sr1:${s.id}:member:`).setPlaceholder('Filtrar um participante atual').setMaxValues(1)));
  if(event.missions.length){const partM=paginate(event.missions,s.missionPage||0,25);s.missionPage=partM.page;box.addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`sr1:${s.id}:mission:`).setPlaceholder('Bônus comprovado por missão').addOptions(partM.items.map(m=>({label:`#${m.number} ${m.title}`.slice(0,100),value:m.id})))));if(partM.pages>1)box.addActionRowComponents(row(button(s,'missionprev','◀️ Missões').setDisabled(!partM.page),button(s,'missionnext','Missões ▶️').setDisabled(partM.page===partM.pages-1)));}
  box.addActionRowComponents(row(button(s,'day','📅 Filtrar dia'),button(s,'prev','◀️ Anterior').setDisabled(!part.page),button(s,'noop',`📄 ${part.page+1}/${part.pages}`).setDisabled(true),button(s,'next','▶️ Próxima').setDisabled(part.page===part.pages-1)));
 }
 box.addActionRowComponents(row(button(s,'refresh','🔄 Atualizar'),button(s,'back','↩️ Voltar ao geral')));return payload(footer(box,s));
}
export async function handleScoreboardInteraction(i){
 if((!i.isMessageComponent?.()&&!i.isModalSubmit?.())||(!i.customId?.startsWith('sb1:')&&!i.customId?.startsWith('sr1:')))return false;
 let s,locked=false;
 try{
  await validateMember(i.guild,i.user.id);
  if(i.customId.startsWith('sb1:')){
   await i.deferReply({flags:MessageFlags.Ephemeral});const event=eventFor(i.guildId,i.customId.split(':')[1]);if(!event?.scoreboard?.enabled||event.scoreboard.channelId!==i.channelId||(i.message?.id&&i.message.id!==event.scoreboard.messageId))throw userError('Placar substituído ou indisponível. Consulte zero.gincana ranking.');await openPrivateRanking(i,event.id);return true;
  }
  s=getSession(i,'sr1');const action=i.customId.split(':')[2],access=await requireAccess(i.guild,i.user.id,i.channel);s.admin=access.admin;
  if(!eventFor(i.guildId,s.eventId))throw userError('Evento não encontrado.');
  if(action==='open'){await i.deferReply({flags:MessageFlags.Ephemeral});await openPrivateRanking(i,s.eventId,{historyMode:s.historyMode,target:s.target});return true;}
  if(!s.private)throw userError('Abra primeiro a consulta privada.');if(s.busy)throw userError('Aguarde a consulta anterior.');s.busy=true;locked=true;
  if(action==='day'){s.formToken=Date.now().toString(36);s.formExpires=Date.now()+600000;await i.showModal(form(s,'dayinput','Filtrar variação auditada',[['day','Dia DD/MM/AAAA','16/11/2026']],s.formToken));return true;}
  await i.deferUpdate();
  if(action==='dayinput'){
   if(!s.formToken||s.formToken!==i.customId.split(':')[3]||Date.now()>s.formExpires)throw userError('Formulário expirado.');s.formToken=null;const value=calendarDay(i.fields.getTextInputValue('day'));s.day=value;s.missionId=null;s.memberId=null;s.teamId=null;s.offset=0;
  }else if(action==='prev'||action==='next')s.offset=Math.max(0,s.offset+(action==='next'?1:-1));
  else if(action==='missionprev'||action==='missionnext')s.missionPage=Math.max(0,(s.missionPage||0)+(action==='missionnext'?1:-1));
  else if(['equipes','membros','back','clear'].includes(action)){s.page=action==='membros'?'membros':'equipes';s.offset=0;s.day=null;s.teamId=null;s.missionId=null;s.memberId=null;}
  else if(action==='team'){const event=eventFor(i.guildId,s.eventId);if(!event.teams.some(t=>t.id===i.values[0]))throw userError('Equipe inválida.');s.page='membros';s.teamId=i.values[0];s.memberId=null;s.day=null;s.missionId=null;s.offset=0;}
  else if(action==='member'){const event=eventFor(i.guildId,s.eventId);if(!event.teams.some(t=>t.members.includes(i.values[0])))throw userError('Pessoa fora das equipes deste evento.');s.page='membros';s.memberId=i.values[0];s.teamId=null;s.day=null;s.missionId=null;s.offset=0;}
  else if(action==='mission'){const event=eventFor(i.guildId,s.eventId);if(!event.missions.some(m=>m.id===i.values[0]))throw userError('Missão inválida.');s.missionId=i.values[0];s.day=null;s.teamId=null;s.memberId=null;s.offset=0;}
  else if(action!=='refresh')throw userError('Ação inválida.');
  if(s.page==='history'&&!access.admin)throw userError('Histórico é exclusivo da staff.');await i.editReply(buildPrivateRanking(s));
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}
 return true;
}
