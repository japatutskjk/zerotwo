import {leaveWithRole} from './roster.js';
import {sendPanelView} from '../../services/cloud/runtime.js';
const navigation=new Set(['home','teams','ranking','missions','points','events','summary','history','eventhistory','refresh','team','mission','prev','next','rankprev','ranknext','memberprev','membernext','historyprev','historynext','rankequipes','rankmembros','backteam','selectevent']);
import {discordTime,userTime} from './discordTime.js';
import {openPrivateHelp} from '../../commands/utilitys/ajuda.js';
import {publishCreatedMission} from './missionPublication.js';
import {openPrivateRecognition} from './recognitionPanels.js';
import {openPrivateMission} from './missionPanels.js';
import {openPrivateGames} from './gamePanels.js';
import {openPrivateLive} from './livePanels.js';
import {openPrivateRegistration} from './registrationPanels.js';
import {leadershipRole} from './capabilities.js';
import { createTeam, updateMember } from './teamService.js';
﻿import { randomUUID } from 'node:crypto';
import { UserSelectMenuBuilder } from 'discord.js';
import { getSession, privateError, payload, decoratedContainer, footer, row, text, button, MessageFlags } from '../../services/panels.js';
import { requireAccess } from './access.js';
import { buildScreen, form, v2 } from './ui.js';
import { newScreen, pending, publications, screens, refreshScreens, acquireScreen } from './session.js';
import { getEvent, ownTeam, findTeam, parseUserId, validateMember, activateEvent } from '../../services/gincanaService.js';
import { isOwner } from '../../services/guildConfig.js';
import { confirmPoints, confirmDelete, confirmEvent, confirmAward, executeConfirmation } from './confirmations.js';
import { createEvent, editEvent, transitionEvent, requireCurrentEvent } from './eventService.js';
import { createMission, mission, updateMission, editMission } from './missionService.js';
import { operation } from './operationContext.js';
import { userError } from '../../services/chatPrompt.js';
import { notify, auditOperation } from './auditService.js';
import { diagnoseTeam, flushTeams } from './provisioningService.js';
import { teamFingerprint } from './teamService.js';
import { StringSelectMenuBuilder } from 'discord.js';
import { openPrivateLeadership } from './leadershipPanels.js';
import { openPrivateRanking } from './scoreboardInteractions.js';
import { adjustmentReason } from './pointsService.js';
const forms=new Set(['create','teamedit','adjustreason','pointsadd','pointsremove','bonus','bonusremove','missioncreate','missionedit','missionaward','eventcreate','eventedit']);
const adminPages=new Set(['points','history','events','summary','eventhistory']);
async function update(i,s){await i.editReply(buildScreen(s));}
async function publicRanking(i){
 const token=i.customId.split(':')[1],p=publications.get(token);
 await i.deferReply({flags:MessageFlags.Ephemeral});
 if(!p||p.expires<Date.now()||p.guildId!==i.guildId||p.channelId!==(i.channelId||i.channel?.id))throw userError('Esta prévia expirou. Use `zero.gincana ranking`.');
 await requireAccess(i.guild,i.user.id,i.channel);
 if(getEvent(i.guildId)?.id!==p.eventId)throw userError('O evento corrente mudou. Gere uma nova prévia com `zero.gincana ranking`.');
 const s=await newScreen(i,{page:'ranking',rankingKind:p.rankingKind,rankingTeamId:p.rankingTeamId,private:true});
 await sendPanelView(()=>i.editReply({...buildScreen(s),flags:v2}));
 s.message=await i.fetchReply?.();
}
export async function handleInteraction(i){
 const component=i.isMessageComponent?.(),modal=i.isModalSubmit?.();
 if((!component&&!modal)||(!i.customId?.startsWith('g2:')&&!i.customId?.startsWith('g2pub:')))return false;
 let auditId;
 let release;
 try{
  if(i.customId.startsWith('g2pub:')){await publicRanking(i);return true;}
  let s=getSession(i,'g2');const [, ,rawAction,target]=i.customId.split(':');const action=rawAction==='navigate'?i.values?.[0]:rawAction;if(rawAction==='navigate'&&!['points','events','games','live','recognition','summary','resetconfig','leave'].includes(action))throw userError('Escolha uma área válida no menu.');
  release=acquireScreen(s.id);
  if(!release)throw userError('Este painel já está processando uma ação. Aguarde e tente novamente.');
  if(!forms.has(action)) {
    if(['recognition','games','live','help'].includes(action)||(['missionprivate','registrations','ranking','personal','scorehistory','m_points','m_reason'].includes(action)&&!s.private))await i.deferReply({flags:MessageFlags.Ephemeral});
    else await i.deferUpdate();
  }
  const access=await requireAccess(i.guild,i.user.id,i.channel,false,i.member),event=getEvent(s.guildId),team=ownTeam(event,i.user.id);
  s.access=access.admin?'admin':leadershipRole(team,i.user.id)||'member';
  const admin=()=>{if(!access.admin)throw userError('Esta ação é exclusiva dos administradores da gincana.');};
  const context={actorId:i.user.id,operationId:i.id?`int:${i.id}`:randomUUID(),type:action};
  auditId=context.operationId;
  if(action==='help'){await openPrivateHelp(i);return true;}if(action==='missionprivate'){await openPrivateMission(i,{missionId:s.missionId,page:'detail'});return true;}
  if(action==='recognition'){await openPrivateRecognition(i);return true;}
  if(action==='games'){await openPrivateGames(i,{eventId:event?.id});return true;}
  if(action==='live'){await openPrivateLive(i,{eventId:event?.id});return true;}
  if(action==='registrations'){if(s.private)await i.deferReply({flags:MessageFlags.Ephemeral});await openPrivateRegistration(i,event?.id);return true;}
  if(action==='personal'){await openPrivateLeadership(i);return true;}
  if(action==='scorehistory'){admin();await openPrivateRanking(i,event?.id,{historyMode:true,target:s.historyTarget});return true;}
  if(action==='ranking'&&!s.private){
   const privateSession=await newScreen(i,{page:'ranking',rankingKind:'equipes',private:true});
   await sendPanelView(()=>i.editReply({...buildScreen(privateSession),flags:v2}));
   privateSession.message=await i.fetchReply?.();return true;
  }
  if(forms.has(action)){
   admin();s.formEventId=event?.id;
   let fields,title,submit;
   if(action==='adjustreason'){if(!s.pending?.requiresReason)throw userError('Ajuste não disponível.');fields=[['reason','Motivo obrigatório','Justifique o ajuste',true,true,s.pending.reason||'']];title='Justificar ajuste privado';submit='m_reason';}
   else if(action==='create'){fields=[['name','Nome da equipe','Vermelha']];title='Criar equipe';submit='m_create';}
   else if(action==='teamedit'){const selected=findTeam(event,s.teamId);fields=[['name','Nome da equipe','Rubro',true,false,selected.name],['color','Cor hexadecimal','#e85d98',true,false,selected.color||'#e85d98'],['description','Descrição','Objetivo do clã',false,true,selected.description||'']];title='Editar equipe';submit='m_teamedit';}
   else if(['pointsadd','pointsremove','bonus','bonusremove'].includes(action)) {s.pointsAction={pointsadd:'add',pointsremove:'remover',bonus:'bonus',bonusremove:'bonusremover'}[action];fields=[['target','Nome/número da equipe ou @membro/ID','1'],['amount','Quantidade de pontos','10'],['reason','Motivo obrigatório','Justifique o ajuste',true,true]];title='Alterar pontuação';submit='m_points';}
   else if(action==='missionaward'){if(!s.missionId)throw userError('Selecione uma missão.');fields=[['target','Nome ou número da equipe','1']];title='Premiar missão';submit='m_award';s.formMissionId=s.missionId;}
   else if(action==='eventcreate'||action==='eventedit'){fields=[['name','Nome do evento','Guerra de Clãs'],['description','Descrição opcional','Objetivo da competição',false,true]];title=action==='eventcreate'?'Criar evento':'Editar evento';submit=action==='eventcreate'?'m_event':'m_eventedit';}
   else {
    if(action==='missionedit')s.formMissionId=s.missionId;
    fields=[['title','Título da missão','Caça ao tesouro'],['points','Pontos em bônus fixo','10'],['description','Descrição opcional','Como concluir a missão',false,true],['limit','Máximo de equipes vencedoras (opcional)','3',false],['window','Horários Discord: abertura | fim (opcional)','5m | 1h',false]];
    title=action==='missionedit'?'Editar missão':'Criar missão';submit=action==='missionedit'?'m_missionedit':'m_mission';
   }
   const prefill=values=>fields.map(([id,label,placeholder,required=true,long=false])=>[id,label,placeholder,required,long,values[id]??'']);
   if(action==='eventedit')fields=prefill({name:event?.name,description:event?.description});
   if(action==='missionedit'){
    const item=mission(event,s.missionId),values={title:item.title,points:item.points,description:item.description,limit:item.winnerLimit??'',window:item.opensAt||item.closesAt?`${item.opensAt?discordTime(item.opensAt):''} | ${item.closesAt?discordTime(item.closesAt):''}`:''};
    fields=prefill(values);
   }
   const token=randomUUID().slice(0,12);s.forms??={};
   s.forms[token]={eventId:s.formEventId,pendingId:s.pending?.id,pointsAction:s.pointsAction,missionId:s.formMissionId,teamId:s.teamId,expectedTeam:action==='teamedit'?teamFingerprint(findTeam(event,s.teamId)):null,expectedMission:action==='missionedit'?JSON.stringify(mission(event,s.missionId)):null,expectedEvent:action==='eventedit'?JSON.stringify({name:event?.name,description:event?.description,status:event?.status}):null,expires:Date.now()+600_000};
   await i.showModal(form(s,submit,title,fields,token));return true;
  }
  if(modal){
   admin();await requireAccess(i.guild,i.user.id,i.channel,true);
   const submission=s.forms?.[target];if(!submission||submission.consumed||submission.expires<Date.now())throw userError('Formulário expirado ou já enviado. Abra novamente.');
   submission.consumed=true;
   const value=id=>i.fields.getTextInputValue(id)?.trim()||'';
   if(action!=='m_event')requireCurrentEvent(s.guildId,submission.eventId);
   if(action==='m_reason'){
    if(!s.pending||s.pending.id!==submission.pendingId)throw userError('Confirmação substituída. Refaça o ajuste.');const reason=adjustmentReason(value('reason')),request=structuredClone(s.pending);
    s=await newScreen(i,{private:true,page:'confirm'});s.pending={...request,reason,originAssigned:true};s.message=await i.fetchReply?.();await update(i,s);return true;
   }
   if(action==='m_points'&&!s.private)s=await newScreen(i,{private:true,page:'confirm'});
   if(action==='m_create'){const result=operation(context,()=>createTeam(s.guildId,value('name'),submission.eventId));s.teamId=result.teamId;s.page='team';}
   else if(action==='m_teamedit'){const selected=findTeam(event,submission.teamId);if(teamFingerprint(selected)!==submission.expectedTeam)throw userError('Equipe alterada enquanto o formulário estava aberto. Reabra a edição.');pending(s,{kind:'editteam',teamId:selected.id,expectedTeam:submission.expectedTeam,values:{name:value('name'),color:value('color'),description:value('description')},summary:`Salvar nome ${value('name').replace(/[@`*_~]/g,'').slice(0,60)}, cor ${value('color').replace(/[@`*_~]/g,'').slice(0,10)} e descrição da equipe #${selected.number}?\nCargo e canal gerenciados serão renomeados. IDs, integrantes e pontos serão preservados.`});}
   else if(action==='m_points'){confirmPoints(s,value('target'),submission.pointsAction,value('amount'),value('reason'));s.pending.operationId=context.operationId;}
   else if(action==='m_award'){confirmAward(s,submission.missionId,value('target'));s.pending.operationId=context.operationId;}
   else if(action==='m_event'){operation(context,()=>createEvent(s.guildId,value('name'),value('description')));s.page='events';}
   else if(action==='m_eventedit'){if(submission.expectedEvent!==JSON.stringify({name:event?.name,description:event?.description,status:event?.status}))throw userError('O evento mudou enquanto você editava. Reabra o formulário.');operation(context,()=>editEvent(s.guildId,submission.eventId,value('name'),value('description')));s.page='events';}
   else if(action==='m_mission'||action==='m_missionedit'){
    const rawWindow=value('window').split('|');if(rawWindow.length>2)throw userError('Use abertura | fechamento.');const current=action==='m_missionedit'?mission(event,submission.missionId):null;if(current&&submission.expectedMission!==JSON.stringify(current))throw userError('A missão mudou enquanto você editava. Reabra o formulário.');const receivedAt=Date.now(),window=rawWindow.map((v,n)=>userTime(v.trim(),{now:receivedAt,original:n===0?current?.opensAt:current?.closesAt}));const limit=value('limit')?Number(value('limit')):null;
    if(action==='m_mission'){s.missionId=operation(context,()=>createMission(s.guildId,submission.eventId,value('title'),value('points'),value('description'),limit,window[0]||null,window[1]||null));s.creationNotice=publishCreatedMission(s.guildId,submission.eventId,s.missionId,{actorId:i.user.id,username:i.user.username});}
    else {operation(context,()=>editMission(s.guildId,submission.eventId,submission.missionId,{title:value('title'),points:value('points'),description:value('description'),winnerLimit:limit,opensAt:window[0]||null,closesAt:window[1]||null}));s.missionId=submission.missionId;}
    s.page='mission';
   }
   if(s.pending&&!s.pending.originAssigned){s.pending.operationId=i.id?`int:${i.id}`:s.pending.operationId;s.pending.originAssigned=true;}
  if(action==='m_create')await flushTeams(i.guild);await update(i,s);await refreshScreens(s.guildId,s);return true;
  }
  if(action==='selectevent'){admin();s.page='events';}
  else if(['home','teams','ranking','missions','help','points','events','summary','history','eventhistory'].includes(action)){
   if(adminPages.has(action))admin();
   s.page=action;if(action==='ranking'){s.rankPage=0;s.rankingKind='equipes';s.rankingTeamId=null;}
  } else if(action==='refresh'){
   if(!access.admin&&adminPages.has(s.page))s.page='home';
  } else if(action==='team') {s.teamId=findTeam(event,i.values[0]).id;s.memberPage=0;s.page='team';s.provisionNotice=null;}
  else if(action==='mission') {s.missionId=mission(event,i.values[0]).id;s.page='mission';}
  else if(action==='event') {admin();operation(context,()=>activateEvent(s.guildId,i.values[0]));s.page='events';}
  else if(['prev','next'].includes(action)){
   const key={teams:'listPage',missions:'missionPage',events:'eventPage',eventhistory:'listPage'}[s.page];if(!key)throw userError('Página inválida.');if(['events','eventhistory'].includes(s.page))admin();s[key]=Math.max(0,(s[key]||0)+(action==='next'?1:-1));
  } else if(['rankprev','ranknext','memberprev','membernext','historyprev','historynext'].includes(action)){
   const key=action.startsWith('rank')?'rankPage':action.startsWith('member')?'memberPage':'historyPage';if(key==='historyPage')admin();s[key]=Math.max(0,(s[key]||0)+(action.endsWith('next')?1:-1));
  } else if(action==='rankequipes'||action==='rankmembros'){s.rankingKind=action==='rankequipes'?'equipes':'membros';s.rankingTeamId=null;s.rankPage=0;s.page='ranking';}
  else if(action==='resetconfig'){
   admin();if(!isOwner(i.guild,i.user.id))throw userError('Somente o dono do bot ou do servidor pode redefinir configurações.');
   pending(s,{kind:'resetconfig',summary:'**Redefinir as configurações da gincana deste servidor?**\nA gincana será desativada. Cargo/usuário administrador, canais selecionados, seleção de evento corrente e canais de publicação/auditoria voltarão ao padrão.\n**Eventos, equipes, integrantes, missões, pontos e histórico serão preservados.**\nDepois, reconfigure em `zero.config gincana`.'});
  }
  else if(action==='delete'){admin();confirmDelete(s,s.teamId);}
  else if(action==='teamsync'){admin();const report=await diagnoseTeam(i.guild,event.id,s.teamId);s.provisionNotice=report.issues.join(' ')||'Sem divergências nos dados observáveis. Nenhuma mudança externa realizada.';}
  else if(action==='teamrepair'){admin();const selected=findTeam(event,s.teamId);pending(s,{kind:'repairteam',teamId:selected.id,expectedTeam:teamFingerprint(selected),summary:`Reparar #${selected.number}?\nCargo: ${selected.roleId||'criar'} · canal: ${selected.textChannelId||'criar privado'}.\nReconciliará cargos dos participantes e substituirá permissões pelo acesso configurado, removendo acessos extras. Preserva mensagens. Administrator global continua com acesso.`});}
  else if(action==='leave'){
   if(!team)throw userError('Você não pertence a uma equipe.');
   pending(s,{kind:'leave',teamId:team.id,summary:`Deseja sair da equipe **#${team.number} ${team.name.replace(/[@`*_~]/g,'')}**?\nSeus pontos individuais serão preservados.${team.leaderId===i.user.id?' Você deixará de ser líder e a equipe ficará sem líder.':''}`});
  } else if(action==='cancelconfirm'){
   if(!s.pending||s.pending.id!==target)throw userError('Confirmação expirada.');s.page=s.pending.previousPage||'home';s.pending=null;
  } else if(action==='confirm'){
   const p=s.pending;if(!p||p.id!==target)throw userError('Confirmação expirada.');
   if(event?.id!==p.eventId)throw userError('O evento corrente mudou. Refaça a confirmação.');
   if(p.kind!=='leave')admin();
   await requireAccess(i.guild,i.user.id,i.channel,p.kind!=='leave');
   if(s.pending!==p)throw userError('Esta confirmação foi substituída. Confira o painel e tente novamente.');
   requireCurrentEvent(s.guildId,p.eventId);
   if(p.kind==='leave'&&(!team||team.id!==p.teamId||event?.id!==p.eventId))throw userError('Sua equipe mudou. Abra o painel novamente.');
   if(p.kind==='missioncancel')operation({actorId:i.user.id,operationId:p.operationId,type:'mission-cancel'},()=>updateMission(s.guildId,p.eventId,p.missionId,'cancelar'));
   else if(!p.done&&['removemember','leave'].includes(p.kind))await leaveWithRole(i.guild,p.eventId,p.teamId,p.userId||i.user.id,()=>executeConfirmation(s,i.guild,i.user.id));
   else executeConfirmation(s,i.guild,i.user.id);
   if(p.kind==='resetconfig')await i.followUp?.({content:'✅ Configurações redefinidas. Os dados da competição foram preservados. Use `zero.config gincana` para reconfigurar e ativar.',flags:MessageFlags.Ephemeral});
   s.page=p.kind==='leave'?'home':p.previousPage==='confirm'?'home':p.previousPage||'home';
   auditId=p.operationId;
   if(p.kind==='event'&&['iniciar','finalizar'].includes(p.action)){
    const announcement=await notify(i.guild,`${getEvent(s.guildId)?.name}: evento ${p.action==='iniciar'?'iniciado':'finalizado'}. ${p.action==='finalizar'?'Classificação congelada no histórico.':''}`,{publication:true,operationId:p.operationId});if(announcement)await i.followUp?.({content:announcement,flags:MessageFlags.Ephemeral});
   }
  } else if(['add','remove','leader','transfer'].includes(action)){
   admin();const selected=findTeam(event,s.teamId);s.memberAction={id:randomUUID().slice(0,12),eventId:event.id,teamId:selected.id,action};
   const box=decoratedContainer(s,`## 👤 ${action==='remove'?'Remover':'Selecionar'} integrante`).addTextDisplayComponents(text(`Equipe #${selected.number}. Escolha uma pessoa do servidor.`)).addActionRowComponents(row(new UserSelectMenuBuilder().setCustomId(`g2:${s.id}:userselect:${s.memberAction.id}`).setPlaceholder('Selecionar pessoa').setMaxValues(1))).addActionRowComponents(row(button(s,'backteam','↩️ Voltar')));
   await i.editReply(payload(footer(box,s)));return true;
  } else if(action==='backteam'){s.page='team';s.memberAction=null;s.transferRequest=null;}
  else if(action==='userselect'){
   admin();const request=s.memberAction;if(!request||request.id!==target||request.eventId!==event?.id)throw userError('Seleção expirada.');
   const selected=findTeam(event,request.teamId),value=i.values[0];const id=request.action==='remove'?parseUserId(value):await validateMember(i.guild,value);
   if(!id)throw userError('ID inválido.');await requireAccess(i.guild,i.user.id,i.channel,true);
   requireCurrentEvent(s.guildId,request.eventId);
   if(request.action==='transfer'){
    if(!selected.members.includes(id))throw userError('Escolha um integrante da equipe de origem.');
    const destinations=event.teams.filter(t=>t.id!==selected.id&&t.members.length<50);if(!destinations.length)throw userError('Não há equipe de destino disponível.');
    s.transferRequest={id:randomUUID().slice(0,12),eventId:event.id,teamId:selected.id,userId:id,expectedTeam:teamFingerprint(selected)};s.memberAction=null;
    const box=decoratedContainer(s,'## 🔀 Transferir integrante').addTextDisplayComponents(text('Escolha a equipe de destino. A operação exigirá confirmação.')).addActionRowComponents(row(new StringSelectMenuBuilder().setCustomId(`g2:${s.id}:transferdest:${s.transferRequest.id}`).setPlaceholder('Equipe de destino').addOptions(destinations.map(t=>({label:`#${t.number} ${t.name}`.slice(0,100),value:t.id}))))).addActionRowComponents(row(button(s,'backteam','↩️ Voltar')));
    await i.editReply(payload(footer(box,s)));return true;
   }
   if(request.action==='remove')pending(s,{kind:'removemember',teamId:selected.id,userId:id,summary:`Remover <@${id}> da equipe **#${selected.number}**? Seus pontos individuais serão preservados.`});
   else {operation(context,()=>updateMember(s.guildId,event.id,selected.id,request.action,id));s.page='team';}
   s.memberAction=null;
  } else if(action==='transferdest'){
   admin();const request=s.transferRequest;if(!request||request.id!==target||request.eventId!==event?.id)throw userError('Transferência expirada.');
   const from=findTeam(event,request.teamId),to=findTeam(event,i.values[0]);if(teamFingerprint(from)!==request.expectedTeam)throw userError('A equipe de origem mudou. Refaça a transferência.');
   pending(s,{kind:'transfermember',requiresReason:!!event.transferLocked,teamId:from.id,userId:request.userId,destinationId:to.id,expectedTeam:teamFingerprint(from),expectedDestination:teamFingerprint(to),summary:`Transferir <@${request.userId}> da equipe #${from.number} para #${to.number}?\nPontos individuais preservados; bônus permanece na origem. Acesso antigo será revogado antes do novo.`});s.transferRequest=null;
  } else if(['eventstart','eventfinish','eventreopen','eventpause'].includes(action)){
   admin();const verb={eventstart:'iniciar',eventfinish:'finalizar',eventreopen:'reabrir',eventpause:event?.status==='paused'?'retomar':'pausar'}[action];
   if(verb==='reabrir'&&!isOwner(i.guild,i.user.id))throw userError('Somente os donos podem reabrir.');
   confirmEvent(s,verb);
  } else if(['missionopen','missionclose','missioncancel'].includes(action)){
   admin();const verb={missionopen:'abrir',missionclose:'encerrar',missioncancel:'cancelar'}[action];
   if(verb==='cancelar')pending(s,{kind:'missioncancel',missionId:s.missionId,summary:`Cancelar missão #${s.missionId}? Os prêmios já registrados serão preservados.`});
   else operation(context,()=>updateMission(s.guildId,event?.id,s.missionId,verb));
  }
  if(!access.admin&&adminPages.has(s.page))throw userError('Esta página é exclusiva dos administradores.');
  if(navigation.has(action)){await sendPanelView(()=>update(i,s));return true;}
  if(['confirm','userselect'].includes(action))await flushTeams(i.guild);await update(i,s);await refreshScreens(s.guildId,s);
 }catch(error){await privateError(i,error);}
 finally { release?.();try {const warning=await auditOperation(i.guild,auditId);if(warning)await i.followUp?.({content:warning,flags:MessageFlags.Ephemeral});}catch{} }
 return true;
}
