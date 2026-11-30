import {stateLabel} from './presentation.js';
import {openPrivateMission} from './missionPanels.js';
import {randomUUID} from 'node:crypto';
import {StringSelectMenuBuilder,UserSelectMenuBuilder} from 'discord.js';
import {newSession,getSession,decoratedContainer,text,row,button,footer,payload,privateError,MessageFlags,separator} from '../../services/panels.js';
import {getEvent,ownTeam,findTeam,validateMember,teamPoints,normalizeName} from '../../services/gincanaService.js';
import {readGincanaConfig} from '../../services/guildConfig.js';
import {requireAccess} from './access.js';
import {can,leadershipRole} from './capabilities.js';
import {assignLeadership,assignRepresentative,requestReplacement,decideReplacement,submitText,queueTeamNotice,teamStats} from './leadershipService.js';
import {userError} from '../../services/chatPrompt.js';
import {ranking,paginate,displayRanking} from './rankingService.js';
import {form,short,stamp} from './ui.js';
import {flushTeams} from './provisioningService.js';
import {leaveTeam} from './teamService.js';
import {operation} from './operationContext.js';

const session=(source,extra={})=>newSession('gd1',{guild:source.guild,guildId:source.guildId,channel:source.channel,channelId:source.channelId||source.channel?.id,author:source.author||source.user},{guild:source.guild,channel:source.channel,eventId:getEvent(source.guildId)?.id,teamId:ownTeam(getEvent(source.guildId),(source.author||source.user).id)?.id,page:'home',private:false,...extra});
const select=(s,action,placeholder,options)=>row(new StringSelectMenuBuilder().setCustomId(`gd1:${s.id}:${action}:`).setPlaceholder(placeholder).addOptions(options));
const memberSelect=(s,action,label)=>row(new UserSelectMenuBuilder().setCustomId(`gd1:${s.id}:${action}:`).setPlaceholder(label).setMaxValues(1));
export async function openLeadership(source,extra={}){
 await requireAccess(source.guild,(source.author||source.user).id,source.channel);
 const s=session(source,extra),box=decoratedContainer(s,'## 👥 ZERO TWO • PAINEL PESSOAL').addTextDisplayComponents(text('Abra sua visão privada para equipe, liderança e solicitações. Justificativas e entregas não serão publicadas aqui.')).addActionRowComponents(row(button(s,'open','🔐 Abrir painel privado')));
 s.message=await source.channel.send({...payload(footer(box,s)),flags:MessageFlags.IsComponentsV2});return s;
}
export async function openPrivateLeadership(i,extra={}){
 await validateMember(i.guild,i.user.id);
 const access=await requireAccess(i.guild,i.user.id,i.channel),event=getEvent(i.guildId);
 const p=session(i,{private:true,eventId:event?.id,access:access.admin?'admin':'member',page:'home',teamId:ownTeam(event,i.user.id)?.id||(access.admin?event?.teams[0]?.id:null),...extra});
 await i.editReply({...buildLeadershipPanel(p),flags:MessageFlags.IsComponentsV2});p.message=await i.fetchReply?.();return p;
}
export function buildLeadershipPanel(s){
 const event=getEvent(s.guildId),config=readGincanaConfig(s.guildId),admin=s.access==='admin',team=event?.teams.find(t=>t.id===s.teamId),role=leadershipRole(team,s.ownerId),cap=(action,mission)=>can({action,event,team,userId:s.ownerId,admin:action==='replacement.request'?false:admin,config,mission});
 const box=decoratedContainer(s,'## 👥 ZERO TWO • EQUIPE E LIDERANÇA');
 if(!s.private)throw userError('Detalhes de liderança exigem uma sessão privada.');
 if(event?.id!==s.eventId||!config.enabled)throw userError('O evento ou a configuração mudou. Abra outro painel.');
 if(!event)return payload(footer(box.addTextDisplayComponents(text('Nenhum evento criado. Peça à staff para criar uma edição.')),s));
 if(!admin&&(!team||ownTeam(event,s.ownerId)?.id!==team.id))throw userError('Sua equipe mudou ou você está sem equipe.');
 if(s.notice)box.addTextDisplayComponents(text(short(s.notice,300)));
 const back=()=>box.addActionRowComponents(row(button(s,'home','↩️ Meu painel'),button(s,'refresh','🔄 Atualizar')));
 const pages=(part)=>box.addActionRowComponents(row(button(s,'prev','◀️ Anterior').setDisabled(!part.page),button(s,'next','▶️ Próxima').setDisabled(part.page>=part.pages-1)));
 if(s.page==='leaveconfirm'){
  box.addTextDisplayComponents(text(`Sair de #${team.number}? Saldo pessoal permanece; liderança/vice ocupado por você ficará vago. O acesso ao canal será revogado.`));box.addActionRowComponents(row(button(s,'leaveconfirm','✅ Confirmar saída'),button(s,'home','❌ Cancelar')));
 }else if(s.page==='ranking'){
  const part=paginate(displayRanking(event,'equipes',undefined,admin),s.offset||0);s.offset=part.page;box.addTextDisplayComponents(text(`### Ranking de equipes · página ${part.page+1}/${part.pages}\n${part.items.map(t=>`#${t.number} ${short(t.name,50)} — ${t.points} pts`).join('\n')||'Sem equipes.'}`));pages(part);back();
 }else if(s.page==='missions'){
  const part=paginate(event.missions.filter(m=>m.status!=='cancelled'),s.offset||0);s.offset=part.page;box.addTextDisplayComponents(text(`### Missões · página ${part.page+1}/${part.pages}\n${part.items.map(m=>`#${m.number} ${short(m.title,60)} · ${stateLabel(m.status)}\nPrazo: ${m.closesAt?stamp(m.closesAt):'manual'} · protocolos desta equipe: ${(event.leadershipSubmissions||[]).filter(r=>r.teamId===team?.id&&r.missionId===m.id).length}`).join('\n')||'Sem missões.'}`));pages(part);back();
 }else if(s.page==='tickets'||s.page==='submissions'){
  if(s.page==='submissions'&&!admin)throw userError('Esta consulta é exclusiva da staff.');
  const records=s.page==='tickets'?(event.leadershipRequests||[]).filter(r=>admin||(r.teamId===team.id&&r.actorId===s.ownerId)):(event.leadershipSubmissions||[]);
  const part=paginate([...records].reverse(),s.offset||0);s.offset=part.page;
  box.addTextDisplayComponents(text(`### ${s.page==='tickets'?'Solicitações':'Entregas textuais recebidas'}\n${part.total} registro(s) · página ${part.page+1}/${part.pages}`));
  if(part.items.length)box.addActionRowComponents(select(s,s.page==='tickets'?'ticketselect':'submissionselect','Consultar protocolo',part.items.map(r=>({label:`Registro ${part.items.indexOf(r)+1+part.page*10} · ${stateLabel(r.status)}`,value:r.id}))));
  const r=records.find(r=>r.id===s.recordId);
  if(r){box.addTextDisplayComponents(text(`**Protocolo:** registro selecionado\n**Equipe:** #${event.teams.find(t=>t.id===r.teamId)?.number||'arquivada'} · **Estado:** ${stateLabel(r.status)}\n${s.page==='tickets'?`Saída: <@${r.outgoingId}> · Entrada: <@${r.incomingId}>\nJustificativa: ${short(r.reason,400)}\nPrazo: ${stamp(r.expiresAt)}`:`Missão: #${r.missionId}\nEntrega: ${short(r.body,400)}`}`));
   if(s.page==='tickets'&&admin&&r.status==='pending')box.addActionRowComponents(row(button(s,'approve','✅ Aprovar substituição').setDisabled(Date.parse(r.expiresAt)<=Date.now()),button(s,'deny','❌ Negar').setDisabled(Date.parse(r.expiresAt)<=Date.now())));
  }
  pages(part);back();
 }else if(s.page==='approve'){
  if(!admin)throw userError('Somente staff pode aprovar.');const r=event.leadershipRequests?.find(r=>r.id===s.recordId);if(!r)throw userError('Solicitação não encontrada.');
  box.addTextDisplayComponents(text(`**Confirmar esta solicitação?**\nRemover <@${r.outgoingId}> e incluir <@${r.incomingId}> na equipe #${event.teams.find(t=>t.id===r.teamId)?.number||'?'}?\nSaldo de cada pessoa será preservado, bônus permanece na equipe e cargos/acesso serão sincronizados. Líder/vice removido deixa a função vaga.`));
  box.addActionRowComponents(row(button(s,'approveconfirm','✅ Confirmar operação'),button(s,'tickets','❌ Cancelar')));
 }else if(!team){
  box.addTextDisplayComponents(text('Nenhuma equipe disponível. Você pode consultar solicitações e entregas recebidas como staff.'));
  if(admin)box.addActionRowComponents(row(button(s,'tickets','🙋 Solicitações'),button(s,'submissions','📨 Entregas recebidas')));
 }else if(s.page==='replacement'){
  if(!cap('replacement.request'))throw userError('Solicitações não habilitadas para seu perfil.');
  box.addTextDisplayComponents(text(`### Solicitar substituição · #${team.number}\nSaída: ${s.outgoingId?`<@${s.outgoingId}>`:'Escolha um integrante'}\nEntrada: ${s.incomingId?`<@${s.incomingId}>`:'Escolha alguém sem equipe'}\nO pedido não altera integrantes ou cargos. A staff decide após revisão.`));
  box.addActionRowComponents(memberSelect(s,'outgoing','Escolher integrante de saída')).addActionRowComponents(memberSelect(s,'incoming','Escolher pessoa de entrada')).addActionRowComponents(row(button(s,'requestreason','✍️ Justificar e enviar').setDisabled(!s.outgoingId||!s.incomingId)));back();
 }else if(s.page==='representatives'||s.page==='submit'){
  const action=s.page==='representatives'?'representative.assign':'submission.create',eligible=event.missions.filter(m=>cap(action,m)&&(!admin||s.page!=='submit'||m.status==='open'));
  const part=paginate(eligible,s.offset||0);s.offset=part.page;
  box.addTextDisplayComponents(text(`### ${s.page==='representatives'?'Representantes':'Entrega textual'}\nEquipe #${team.number} · ${part.total} missão(ões) disponíveis\n${s.page==='submit'?'Texto e protocolo ficam privados; não recebe anexos nem concede pontos automaticamente.':'Um representante por missão; escolha bloqueada após início, salvo staff com justificativa.'}`));
  if(part.items.length)box.addActionRowComponents(select(s,'missionselect','Escolher missão',part.items.map(m=>({label:`#${m.number} ${m.title}`.slice(0,100),value:m.id}))));
  const mission=eligible.find(m=>m.id===s.missionId);
  if(mission){box.addTextDisplayComponents(text(`Missão #${mission.number} · ${short(mission.title,80)}\nRepresentante: ${event.representatives?.[mission.id]?.[team.id]&&!event.representatives[mission.id][team.id].revokedAt?`<@${event.representatives[mission.id][team.id].userId}>`:'Não definido'}`));
   if(s.page==='representatives')box.addActionRowComponents(memberSelect(s,'representative','Escolher integrante elegível'));
   else box.addActionRowComponents(row(button(s,'submitform','✍️ Enviar texto privado')));
  }if(s.overrideReady&&s.page==='representatives')box.addActionRowComponents(row(button(s,'repoverride','✍️ Justificar substituição')));pages(part);back();
 }else if(s.page==='members'){
  if(!cap('team.members.view'))throw userError('Consulta detalhada de membros não habilitada.');const part=paginate(team.members,s.offset||0);s.offset=part.page;
  box.addTextDisplayComponents(text(`### Integrantes de #${team.number} · página ${part.page+1}/${part.pages}\n${part.items.map(id=>`<@${id}> — ${event.scores[id]||0} pts${team.leaderId===id?' · Líder':team.viceId===id?' · Vice':''}`).join('\n')||'Sem integrantes.'}`));pages(part);back();
 }else if(s.page==='stats'){
  if(!cap('team.stats.view'))throw userError('Estatísticas não habilitadas.');const stats=teamStats(event,team);
  box.addTextDisplayComponents(text(`### Estatísticas reais de #${team.number}\nIntegrantes: ${stats.members}\nSoma individual: ${stats.individualTotal}\nBônus fixo: ${stats.bonus}\nTotal: ${stats.total}\nMédia individual: ${stats.average.toFixed(2)}\nNão inclui métricas de presença ou vitórias que ainda não são registradas.`));back();
 }else{
  const position=displayRanking(event,'equipes',undefined,admin).findIndex(t=>t.id===team.id)+1,requests=(event.leadershipRequests||[]).filter(r=>r.teamId===team.id&&r.status==='pending'&&Date.parse(r.expiresAt)>Date.now()).length;
  box.addTextDisplayComponents(text(`### #${team.number} • ${short(team.name,60)}\n**Perfil:** ${admin?'Administrador':role==='leader'?'Líder':role==='vice'?'Vice':'Membro'} · **Posição:** ${position}º\n**Líder:** ${team.leaderId?`<@${team.leaderId}>`:'Vago'} · **Vice:** ${team.viceId?`<@${team.viceId}>`:'Vago'}\n**Seus pontos:** ${event.scores[s.ownerId]||0} · **Bônus do clã:** ${team.bonus||0}\n**Total:** ${teamPoints(event,team)} · **Integrantes:** ${team.members.length}/${team.maxMembers??config.maxMembersPerTeam}\n**Cor:** ${team.color||'#e85d98'}\nCargo: ${team.roleId?`<@&${team.roleId}>`:'Pendente'} · Canal: ${team.textChannelId?`<#${team.textChannelId}>`:'Pendente'}\nRecursos: ${team.provisionStatus||'legado'}\n${short(team.description||'Sem descrição.',200)}\nSolicitações pendentes: ${requests}`));
  const missions=event.missions.filter(m=>m.status==='open');box.addTextDisplayComponents(text(`**Missões abertas:** ${missions.length}\n${missions.slice(0,3).map(m=>`#${m.number} ${short(m.title,55)} · prazo ${m.closesAt?stamp(m.closesAt):'manual'}`).join('\n')||'Sem prazo competitivo ativo.'}\n**Entregas textuais recebidas:** ${(event.leadershipSubmissions||[]).filter(r=>r.teamId===team.id).length}`));
  separator(box);
  box.addActionRowComponents(row(button(s,'members','👥 Integrantes').setDisabled(!cap('team.members.view')),button(s,'stats','📊 Estatísticas').setDisabled(!cap('team.stats.view')),button(s,'refresh','🔄 Atualizar')));
  box.addActionRowComponents(row(button(s,'representatives','🎮 Representantes').setDisabled(!admin&&!config[(role||'')+'Capabilities']?.includes('representative.assign')),button(s,'submit','📨 Entregar texto').setDisabled(!event.missions.some(m=>cap('submission.create',m))),button(s,'noticeform','📢 Avisar equipe').setDisabled(!cap('team.notice'))));
  box.addActionRowComponents(row(button(s,'replacement','🙋 Solicitar substituição').setDisabled(!cap('replacement.request')),button(s,'tickets','📋 Solicitações')));
  box.addActionRowComponents(row(button(s,'missions','🎯 Missões'),button(s,'ranking','🏆 Ranking')));
  if(team.members.includes(s.ownerId))box.addActionRowComponents(row(button(s,'leave','🚪 Sair da equipe').setDisabled(['finished','archived'].includes(event.status))));
  if(admin){
   box.addActionRowComponents(memberSelect(s,'leaderassign','Nomear líder (integrante da equipe)')).addActionRowComponents(memberSelect(s,'viceassign','Nomear vice (integrante da equipe)'));
   box.addActionRowComponents(row(button(s,'leaderclear','Remover líder'),button(s,'viceclear','Remover vice'),button(s,'submissions','📨 Entregas recebidas')));
  }
 }
 if(admin&&event.teams.length){const filtered=event.teams.filter(t=>!s.teamFilter||normalizeName(t.name).includes(normalizeName(s.teamFilter))||String(t.number)===s.teamFilter.replace(/^#/,''));
  if(filtered.length)box.addActionRowComponents(select(s,'teamselect','Escolher equipe para administrar',filtered.map(t=>({label:`#${t.number} ${t.name}`.slice(0,100),value:t.id}))));
  else box.addTextDisplayComponents(text('Nenhuma equipe corresponde ao filtro. A seleção atual foi preservada.'));
  box.addActionRowComponents(row(button(s,'teamfilter','🔎 Filtrar equipes'),button(s,'filterclear','Limpar filtro').setDisabled(!s.teamFilter)));
 }
 return payload(footer(box,s));
}
export async function handleLeadershipInteraction(i){
 if(!i.customId?.startsWith('gd1:')||(!i.isMessageComponent?.()&&!i.isModalSubmit?.()))return false;
 let s,locked=false;
 try{
  s=getSession(i,'gd1');const action=i.customId.split(':')[2];
  await validateMember(i.guild,i.user.id);
  const access=await requireAccess(i.guild,i.user.id,i.channel),event=getEvent(i.guildId);
  if(event?.id!==s.eventId)throw userError('O evento corrente mudou. Abra outro painel.');
  if(action==='open'){
   await i.deferReply({flags:MessageFlags.Ephemeral});
   await openPrivateLeadership(i,{page:s.page});return true;
  }
  if(!s.private)throw userError('Abra primeiro o painel privado.');
  if(s.busy)throw userError('Este painel já está processando uma ação.');s.busy=true;locked=true;
  const team=event?.teams.find(t=>t.id===s.teamId);s.access=access.admin?'admin':'member';
  if(!access.admin&&ownTeam(event,i.user.id)?.id!==s.teamId)throw userError('Sua equipe mudou. Abra outro painel.');
  const context=()=>({actorId:i.user.id,admin:s.access==='admin',operationId:i.id?`int:${i.id}`:randomUUID()});
  const fresh=async()=>{await validateMember(i.guild,i.user.id);const a=await requireAccess(i.guild,i.user.id,i.channel);s.access=a.admin?'admin':'member';if(getEvent(i.guildId)?.id!==s.eventId)throw userError('Evento mudou.');};
  const check=(capability,mission)=>{if(!can({action:capability,event:getEvent(i.guildId),config:readGincanaConfig(i.guildId),team:getEvent(i.guildId)?.teams.find(t=>t.id===s.teamId),userId:i.user.id,admin:capability==='replacement.request'?false:s.access==='admin',mission}))throw userError('Capacidade indisponível ou autorização revogada.');};
  const admin=()=>{if(s.access!=='admin')throw userError('Somente a staff pode executar esta ação.');};
  if(action==='submitform'&&event.missions.find(m=>m.id===s.missionId)?.engineVersion){await i.deferReply({flags:MessageFlags.Ephemeral});await openPrivateMission(i,{missionId:s.missionId,page:'detail'});return true;}
  const modalActions=['requestreason','noticeform','submitform','deny','repoverride','teamfilter'];
  if(modalActions.includes(action)){
   if(action==='deny'||action==='teamfilter')admin();else check({requestreason:'replacement.request',noticeform:'team.notice',submitform:'submission.create',repoverride:'representative.assign'}[action],event.missions.find(m=>m.id===s.missionId));
   if(action==='requestreason'&&(!s.outgoingId||!s.incomingId))throw userError('Escolha saída e entrada.');
   const token=randomUUID().slice(0,12);s.form={token,action,eventId:s.eventId,teamId:s.teamId,missionId:s.missionId,recordId:s.recordId,outgoingId:s.outgoingId,incomingId:s.incomingId,representativeId:s.representativeId,expires:Math.min(s.expires,Date.now()+600000)};
   await i.showModal(form(s,'formsubmit',action==='teamfilter'?'Filtrar equipes':action==='submitform'?'Entrega textual privada':action==='noticeform'?'Avisar canal da equipe':'Justificativa privada',[['body',action==='teamfilter'?'Nome ou número (vazio limpa)':'Texto (máximo 400)','Descreva aqui',!['deny','teamfilter'].includes(action),action!=='teamfilter']],token));return true;
  }
  await i.deferUpdate();s.notice=null;
  if(i.isModalSubmit?.()){
   const f=s.form;if(!f||f.token!==i.customId.split(':')[3]||f.expires<Date.now()||f.teamId!==s.teamId||f.eventId!==s.eventId||(f.missionId&&f.missionId!==s.missionId))throw userError('Formulário expirado.');s.form=null;
   await fresh();const body=i.fields.getTextInputValue('body');
   if(f.action==='teamfilter'){admin();s.teamFilter=body.trim().slice(0,60);}
   else if(f.action==='requestreason'){
    await validateMember(i.guild,f.incomingId);await fresh();const id=requestReplacement(i.guildId,s.eventId,s.teamId,f.outgoingId,f.incomingId,body,context());s.notice=`Pedido ${id.slice(0,12)} recebido. Nenhum vínculo alterado; aguarda staff.`;s.page='tickets';
   }else if(f.action==='noticeform'){queueTeamNotice(i.guildId,s.eventId,s.teamId,body,context(),{channelId:i.channelId||i.channel.id});s.notice='Aviso salvo para o canal privado; entrega ficará pendente até confirmação da outbox.';s.page='home';}
   else if(f.action==='submitform'){const id=submitText(i.guildId,s.eventId,s.teamId,f.missionId,body,context());s.notice=`Protocolo ${id.slice(0,12)} recebido em privado, sem avaliação ou premiação automática.`;s.page='home';}
   else if(f.action==='deny'){admin();decideReplacement(i.guildId,s.eventId,f.recordId,'deny',context(),{reason:body});s.notice='Solicitação negada.';s.page='tickets';}
   else if(f.action==='repoverride'){admin();await validateMember(i.guild,f.representativeId);await fresh();admin();assignRepresentative(i.guildId,s.eventId,s.teamId,f.missionId,f.representativeId,context(),{reason:body});s.notice='Representante atualizado pela staff, com justificativa.';s.page='representatives';s.overrideReady=false;}
  }else if(['home','tickets','submissions','replacement','representatives','submit','members','stats','ranking','missions'].includes(action)){
   if(action==='submissions')admin();if(action==='replacement')check('replacement.request');if(action==='members')check('team.members.view');if(action==='stats')check('team.stats.view');
   s.page=action;s.offset=0;s.recordId=null;
  }else if(action==='refresh'){}
  else if(action==='filterclear'){admin();s.teamFilter=null;}
  else if(action==='leave'){s.page='leaveconfirm';}
  else if(action==='leaveconfirm'){
   if(s.page!=='leaveconfirm'||!team?.members.includes(i.user.id))throw userError('Confirmação de saída inválida.');await fresh();operation(context(),()=>leaveTeam(i.guildId,s.eventId,s.teamId,i.user.id));await flushTeams(i.guild);await i.editReply(payload(footer(decoratedContainer(s,'## Saída registrada').addTextDisplayComponents(text('Seu saldo foi preservado. Reabra zero.gincana para consultar seu perfil. Acompanhe pendências de acesso com a staff.')),s)));return true;
  }
  else if(action==='prev'||action==='next')s.offset=Math.max(0,(s.offset||0)+(action==='next'?1:-1));
  else if(action==='teamselect'){admin();s.teamId=findTeam(event,i.values[0]).id;s.page='home';s.form=null;s.missionId=null;s.overrideReady=false;}
  else if(action==='missionselect'){s.missionId=i.values[0];s.overrideReady=false;const m=event.missions.find(m=>m.id===s.missionId);check(s.page==='submit'?'submission.create':'representative.assign',m);}
  else if(action==='ticketselect'||action==='submissionselect'){if(action==='submissionselect')admin();s.recordId=i.values[0];}
  else if(['leaderassign','viceassign','leaderclear','viceclear'].includes(action)){
   admin();const id=action.endsWith('clear')?null:await validateMember(i.guild,i.values[0]);await fresh();admin();assignLeadership(i.guildId,s.eventId,s.teamId,action.startsWith('leader')?'leader':'vice',id,context());s.notice='Liderança lógica atualizada; nenhum poder administrativo concedido.';
  }else if(action==='outgoing'||action==='incoming'){
   check('replacement.request');const id=await validateMember(i.guild,i.values[0]);await fresh();check('replacement.request');
   const current=getEvent(i.guildId),own=findTeam(current,s.teamId);if(action==='outgoing'&&!own.members.includes(id))throw userError('Saída precisa pertencer à sua equipe.');if(action==='incoming'&&current.teams.some(t=>t.members.includes(id)))throw userError('Entrada já pertence a uma equipe.');s[action==='outgoing'?'outgoingId':'incomingId']=id;
  }else if(action==='representative'){
   const id=await validateMember(i.guild,i.values[0]);await fresh();const m=getEvent(i.guildId).missions.find(m=>m.id===s.missionId);check('representative.assign',m);
   if(s.access==='admin'&&(m?.status!=='draft'||(m.opensAt&&Date.now()>=Date.parse(m.opensAt)))){s.representativeId=id;s.notice='Escolha uma justificativa para substituir após o início.';s.page='representatives';s.overrideReady=true;}
   else {assignRepresentative(i.guildId,s.eventId,s.teamId,s.missionId,id,context());s.notice='Representante registrado.';}
  }else if(action==='approve'){admin();s.page='approve';}
  else if(action==='approveconfirm'){
   admin();const r=getEvent(i.guildId).leadershipRequests?.find(r=>r.id===s.recordId);if(!r)throw userError('Solicitação não encontrada.');await validateMember(i.guild,r.incomingId);await fresh();admin();decideReplacement(i.guildId,s.eventId,r.id,'approve',context());await flushTeams(i.guild);s.notice='Substituição salva. Confira o estado de sincronização dos recursos no painel da equipe.';s.page='tickets';
  }else throw userError('Ação não reconhecida.');
  const result=buildLeadershipPanel(s);
  await i.editReply(result);
 }catch(error){await privateError(i,error);}finally{if(locked)s.busy=false;}
 return true;
}
