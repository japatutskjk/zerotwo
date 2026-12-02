import ajudaCommand from '../../commands/utilitys/ajuda.js';
import {handleFiveCommand} from './gincanaFivePanels.js';
import {publishCreatedMission} from './missionPublication.js';
import {usageProblem,guidedError,commandUsage} from './commandGuidance.js';
import {reportCommandError} from '../../services/errorReporter.js';
import {openDiagnosticEntry} from './diagnosticPanels.js';
import {openRecognitionEntry} from './recognitionPanels.js';
import {openGameEntry} from './gamePanels.js';
import {openLiveEntry} from './livePanels.js';
import {openSchedulerEntry} from './schedulerPanels.js';
import {openMissionEntry} from './missionPanels.js';
import {createTypedMission} from './missionEngine.js';
import {missionTemplates} from './missionTemplates.js';
import {openRegistrationEntry} from './registrationPanels.js';
import {openEditionEntry} from './editionPanels.js';
import {requestScoreboard,pinScoreboard,freezeRanking} from './scoreboardService.js';
import {openHistoryEntry} from './scoreboardInteractions.js';
import { createTeam, updateMember } from './teamService.js';
﻿import { randomUUID } from 'node:crypto';
import { ContainerBuilder, ButtonBuilder } from 'discord.js';
import { openScreen, newScreen, publications, pending } from './session.js';
import { buildScreen, v2, short, stamp } from './ui.js';
import { requireAccess } from './access.js';
import { getEvent, findTeam, parseUserId, validateMember, activateEvent } from '../../services/gincanaService.js';
import { readEvents } from '../../services/gincanaStore.js';
import { isOwner, readGincanaConfig } from '../../services/guildConfig.js';
import { userError } from '../../services/chatPrompt.js';
import { operation } from './operationContext.js';
import { createEvent, editEvent, findEvent, requireCurrentEvent } from './eventService.js';
import { createMission, mission, updateMission } from './missionService.js';
import { confirmPoints, confirmDelete, confirmEvent, confirmAward } from './confirmations.js';
import { transactionSummary, resolveTransaction } from './pointsService.js';
import { customId, button, row, payload, decoratedContainer, footer, text, ButtonStyle } from '../../services/panels.js';
import { notify, auditOperation } from './auditService.js';
import { diagnoseTeam, flushTeams, provisioningSummary } from './provisioningService.js';
import { teamFingerprint } from './teamService.js';
import { openLeadership } from './leadershipPanels.js';
import { assignLeadership } from './leadershipService.js';
export const sendText=(m,content)=>m.reply({content,allowedMentions:{parse:[],repliedUser:false}});
export function tokens(input){const found=input.match(/"(?:[^"\\]|\\.)*"|\S+/g)||[];return found.map(value=>value.startsWith('"')?value.slice(1,-1).replace(/\\"/g,'"'):value);}
async function confirmMessage(m,prepare){const eventId=getEvent(m.guildId)?.id;const s=await newScreen(m);requireCurrentEvent(m.guildId,eventId);prepare(s);if(m.id&&s.pending)s.pending.operationId=`message:${m.id}`;s.message=await m.channel.send({...buildScreen(s),flags:v2});return s;}
const adminActions=new Set(['criar','remover','lider','pontos','evento']);
export async function executeCommand(message,args=[]){
 let auditId;
 try{
  if (args[0]?.toLowerCase() === 'evento' && args[1]?.toLowerCase() === 'selecionar') {
    const events = readEvents(message.guildId);
    const configured = readGincanaConfig(message.guildId).activeEventId;
    const open = events.filter(item => !['finished', 'archived'].includes(item.status));
    if (!events.some(item => item.id === configured) && open.length > 1) {
      if (!isOwner(message.guild, message.author.id)) throw userError('Peça ao dono para selecionar a edição atual.');
      const selected = findEvent(message.guildId, args.slice(2).join(' '));
      activateEvent(message.guildId, selected.id);
      await sendText(message, 'Edição atual selecionada.');
      return;
    }
  }
  if(await handleFiveCommand(message,args))return;
  const [first,...rest]=args;const action=first?.toLowerCase();
  const access=await requireAccess(message.guild,message.author.id,message.channel);
  const invalid=usageProblem('gincana',args);if(invalid)throw userError(invalid);
  const event=getEvent(message.guildId);
  const ctx={actorId:message.author.id,operationId:message.id?`msg:${message.id}`:randomUUID(),type:action||'panel'};
  auditId=ctx.operationId;
  if(action==='diagnostico'){await openDiagnosticEntry(message);return;}
  if(['estatisticas','conquistas','historico','hall','revisao','premios'].includes(action)){await openRecognitionEntry(message,{page:{estatisticas:'stats',conquistas:'achievements',historico:'hall',hall:'hall',revisao:'alerts',premios:'staff'}[action],adminRequired:['revisao','premios'].includes(action)});return;}
  if(action==='minijogo'){if(rest[0]&&!['criar','listar','abrir','encerrar','resultado','cancelar'].includes(rest[0]))throw userError('Use minijogo criar|listar|abrir|encerrar|resultado|cancelar.');await openGameEntry(message,{intent:rest[0],adminRequired:!!rest[0]&&rest[0]!=='listar'});return;}
  if(['presenca','arena'].includes(action)){const modes=action==='presenca'?['status','diagnostico','validar','configurar','criar']:['criar','listar','abrir','encerrar','resultado','cancelar'];if(rest[0]&&!modes.includes(rest[0]))throw userError('Ação indisponível; use o painel Voz/Arena.');const adminRequired=!!rest[0]&&!['status','listar'].includes(rest[0]);await openLiveEntry(message,{type:action==='presenca'?'voice':'arena',intent:rest[0],teamRef:rest.slice(1).join(' '),adminRequired});return;}
  if(['anuncios','automacao','agendamentos'].includes(action)){await openSchedulerEntry(message);return;}
  if(action==='entregas'){const evaluating=rest[0]==='avaliar';if(evaluating)await requireAccess(message.guild,message.author.id,message.channel,true);await openMissionEntry(message,{protocol:evaluating?rest[1]:undefined,missionId:!evaluating&&rest[0]?mission(event,rest[0]).id:undefined,page:'submissions',adminRequired:evaluating});return;}
  if(action==='missao'){const verb=rest[0]?.toLowerCase(),target=rest[1]?event?.missions.find(m=>m.id===rest[1]||String(m.number)===rest[1]):null;if(['modelo','modelos'].includes(verb)){await requireAccess(message.guild,message.author.id,message.channel,true);if(verb==='modelo'&&rest[1]==='myroth'){await openMissionEntry(message,{planNumber:Number(rest[2]),adminRequired:true});return;}if(verb==='modelo'&&rest[1]){const id=createTypedMission(message.guildId,event?.id,rest.slice(2).join(' ')||missionTemplates[rest[1]]?.label||rest[1],rest[1],{...ctx,admin:true});await sendText(message,publishCreatedMission(message.guildId,event?.id,id,{actorId:message.author.id,username:message.author.username}));}else await openMissionEntry(message,{adminRequired:true});return;}if((verb==='criar'&&rest.length===1)||['publicar','agendar','pausar','retomar','participantes','resultado','editar'].includes(verb)||target?.engineVersion){const adminOnly=!['ver','resultado','listar'].includes(verb);if(adminOnly)await requireAccess(message.guild,message.author.id,message.channel,true);if(verb==='listar'){await openMissionEntry(message);return;}if(verb!=='criar'&&!target)throw userError('Missão não encontrada.');const intent=['agendar','abrir','pausar','retomar','encerrar','cancelar'].includes(verb)?verb:undefined;await openMissionEntry(message,{missionId:target?.id,page:verb==='resultado'?'results':verb==='participantes'?'participants':'detail',intent,adminRequired:adminOnly});return;}}
  if(action==='inscricoes'){if(rest[0]&&!['abrir','fechar','listar','sortear','espera','exportar','publicar','reparar','configurar'].includes(rest[0]))throw userError('Use inscricoes [abrir|fechar|listar|sortear|espera|exportar|publicar|reparar|configurar].');const page={listar:'list',espera:'wait',sortear:'home',exportar:'list'}[rest[0]]||'home';if(rest[0])await requireAccess(message.guild,message.author.id,message.channel,true);await openRegistrationEntry(message,page,rest[0]);return;}
  if(['lideranca','lider','solicitacoes','entregas'].includes(action)&&((action==='lider'&&rest[0]&&['representantes','entregar','solicitar-substituicao','avisar'].includes(rest[0].toLowerCase()))||action==='lideranca'||action==='solicitacoes'||action==='entregas')){
   if(['solicitacoes','entregas'].includes(action))await requireAccess(message.guild,message.author.id,message.channel,true);
   // Prefixes never ingest private reasons/answers. Start with a private interaction.
   const page=action==='solicitacoes'?'tickets':action==='entregas'?'submissions':action==='lider'?({representantes:'representatives',entregar:'submit','solicitar-substituicao':'replacement',avisar:'home'}[rest[0].toLowerCase()]):'home';
   await openLeadership(message,{page});return;
  }
  if(action==='vice'){
   await requireAccess(message.guild,message.author.id,message.channel,true);requireCurrentEvent(message.guildId,event?.id);
   const team=findTeam(event,rest.slice(0,-1).join(' ')),input=rest.at(-1),id=input?.toLowerCase()==='remover'?null:await validateMember(message.guild,input||'');await requireAccess(message.guild,message.author.id,message.channel,true);requireCurrentEvent(message.guildId,event?.id);
   assignLeadership(message.guildId,event.id,team.id,'vice',id,{...ctx,admin:true});await sendText(message,'✅ Vice atualizado. A função é lógica e não concede administração.');return;
  }
  if(action==='minha'&&rest.join(' ').toLowerCase()==='equipe'){await openLeadership(message);return;}
  if(action==='meus'&&rest.join(' ').toLowerCase()==='pontos'){await sendText(message,`Seus pontos neste evento: **${event?.scores?.[message.author.id]||0}**. Bônus pertence à equipe e aparece separado no painel.`);return;}
  if(action==='sair'){
   const team=event?.teams.find(t=>t.members.includes(message.author.id));if(!team)throw userError('Você não pertence a uma equipe.');
   await confirmMessage(message,s=>pending(s,{kind:'leave',teamId:team.id,summary:`Sair da equipe #${team.number}? Seus pontos permanecem. Liderança/vice ficará vago se ocupado por você.`}));return;
  }
  if(!action||['painel','meu'].includes(action)){await openScreen(message);return;}
  if(action==='ajuda'){await ajudaCommand.execute(message);return;}
  if(action==='equipes'){
   if(rest[0]?.toLowerCase()==='sincronizar'){
    await requireAccess(message.guild,message.author.id,message.channel,true);
    const reports=[];for(const team of event?.teams||[])reports.push(await diagnoseTeam(message.guild,event.id,team.id));
    await sendText(message,reports.map(r=>`Equipe ${event.teams.find(t=>t.id===r.teamId).number}: ${r.issues.join(' ')||'Sem divergências nos dados observáveis.'}`).join('\n').slice(0,1900)||'Nenhuma equipe.');return;
   }
   await openScreen(message,{page:'teams'});return;
  }
  if(action==='equipe'&&rest.length){
   const parsed=tokens(rest.join(' ')),sub=parsed.at(-1)?.toLowerCase();
   if(parsed.length>1&&['sincronizar','reparar','membros'].includes(sub)){
    const selected=findTeam(event,parsed.slice(0,-1).join(' '));
    if(sub==='membros'){await openScreen(message,{page:'team',teamId:selected.id});return;}
    await requireAccess(message.guild,message.author.id,message.channel,true);
    if(sub==='sincronizar'){const report=await diagnoseTeam(message.guild,event.id,selected.id);await sendText(message,`Equipe #${selected.number}: ${report.issues.join(' ')||'Sem divergências nos dados observáveis.'}\n${provisioningSummary(selected)}\n${report.membershipScope}`);return;}
    await confirmMessage(message,s=>pending(s,{kind:'repairteam',teamId:selected.id,expectedTeam:teamFingerprint(selected),summary:`Reparar recursos da equipe #${selected.number}?\nCargo: ${selected.roleId||'criar novo'} · canal: ${selected.textChannelId||'criar privado'}.\nReconciliará vínculos e permissões com a configuração salva, removendo acessos extras. Recursos e mensagens serão preservados. Administrator global continua com acesso.`}));return;
   }
   if(parsed.length>1&&parsed[0]?.toLowerCase()==='editar'){const t=findTeam(event,parsed.slice(1).join(' '));await requireAccess(message.guild,message.author.id,message.channel,true);await openScreen(message,{page:'team',teamId:t.id});await sendText(message,'Use ✏️ Editar no detalhe da equipe para revisar nome, cor e descrição antes de salvar.');return;}
   if(parsed.length>1&&parsed[0]?.toLowerCase()==='restaurar'){
    await requireAccess(message.guild,message.author.id,message.channel,true);
    const value=parsed.slice(1).join(' '),selected=findTeam({teams:event?.deletedTeams||[]},value);if(!selected)throw userError('Equipe arquivada não encontrada. Use número fixo ou ID.');
    await confirmMessage(message,s=>pending(s,{kind:'restoreteam',teamId:selected.id,expectedTeam:teamFingerprint(selected),summary:`Restaurar #${selected.number} ${selected.name.replace(/[@`*_~]/g,'')}?\nRecursos serão reutilizados quando disponíveis. A equipe volta vazia, sem reatribuir acessos antigos; pontos e histórico são preservados.`}));return;
   }
   const transferAt=parsed.findIndex(v=>v.toLowerCase()==='transferir');
   if(transferAt>0&&parsed.length>transferAt+2){
    await requireAccess(message.guild,message.author.id,message.channel,true);
    const from=findTeam(event,parsed.slice(0,transferAt).join(' ')),id=await validateMember(message.guild,parsed[transferAt+1]||''),to=findTeam(event,parsed.slice(transferAt+2).join(' '));
    await requireAccess(message.guild,message.author.id,message.channel,true);requireCurrentEvent(message.guildId,event.id);
    await confirmMessage(message,s=>pending(s,{kind:'transfermember',requiresReason:!!event.transferLocked,teamId:from.id,userId:id,destinationId:to.id,expectedTeam:teamFingerprint(from),expectedDestination:teamFingerprint(to),summary:`Transferir <@${id}> de #${from.number} para #${to.number}?\nPontos pessoais acompanham a pessoa; bônus fica na origem. O acesso antigo será revogado antes do novo.`}));return;
   }
   const verb=rest.at(-2)?.toLowerCase();const operationName={adicionar:'add',add:'add',remover:'remove'}[verb];
   if(!operationName){const t=findTeam(event,rest.join(' '));await openScreen(message,{page:'team',teamId:t.id});return;}
   await requireAccess(message.guild,message.author.id,message.channel,true);
   requireCurrentEvent(message.guildId,event?.id);
   const team=findTeam(event,rest.slice(0,-2).join(' ')),value=rest.at(-1);
   const id=operationName==='remove'?parseUserId(value):await validateMember(message.guild,value);if(!id)throw userError('Mencione um membro ou informe um ID válido.');
   await requireAccess(message.guild,message.author.id,message.channel,true);
   requireCurrentEvent(message.guildId,event?.id);
   if(operationName==='remove'){
    if(!team.members.includes(id))throw userError('Essa pessoa não pertence à equipe.');
    await confirmMessage(message,s=>pending(s,{kind:'removemember',teamId:team.id,userId:id,summary:`Remover <@${id}> da equipe **#${team.number}**?\nOs pontos individuais serão preservados.${team.leaderId===id?' A equipe ficará sem líder.':''}`}));return;
   }
   operation({...ctx,target:team.id},()=>updateMember(message.guildId,event.id,team.id,operationName,id));
   await flushTeams(message.guild);await sendText(message,`✅ Vínculo salvo. ${provisioningSummary(findTeam(getEvent(message.guildId),team.id))}`);return;
  }
  if(action==='ranking'){
   const verb=rest[0]?.toLowerCase();
   if(['publicar','atualizar','reparar','fixar','congelar','descongelar','configurar'].includes(verb)){
    await requireAccess(message.guild,message.author.id,message.channel,true);requireCurrentEvent(message.guildId,event?.id);if(!event)throw userError('Nenhum evento criado.');
    if(verb==='configurar'){await sendText(message,'O dono configura o canal e a política em zero.config gincana → Ranking ao vivo → Salvar alterações.');return;}
    if(verb==='fixar'){await pinScoreboard(message.guild,event.id);await sendText(message,'✅ Placar fixado.');return;}
    if(verb==='reparar'){const id=rest[1];if(id&&!/^\d{17,20}$/.test(id))throw userError('Informe um ID de mensagem válido.');await confirmMessage(message,s=>pending(s,{kind:'scoreboardrepair',adoptMessageId:id,summary:'Reparar o placar? Uma mensagem apagada poderá ser recriada; resposta incerta exige reconciliação. O bot não apaga mensagens. Mudança de canal só ocorre se a mensagem anterior não existir mais.'}));return;}
    if(['congelar','descongelar'].includes(verb)){operation(ctx,()=>freezeRanking(message.guildId,event.id,verb==='congelar',ctx));await sendText(message,verb==='congelar'?'🔒 Divulgação do ranking congelada.':'🔓 Ranking liberado; atualização enfileirada.');return;}
    requestScoreboard(message.guildId,event.id,{renew:verb==='publicar'});await sendText(message,'✅ Atualização do placar enfileirada. Só será confirmada após resposta do Discord; os pontos continuam salvos.');return;
   }
   const mode=rest[0]?.toLowerCase()||'equipes';let rankingKind=mode==='membros'?'membros':'equipes',rankingTeamId;
   if(mode==='equipe'){rankingTeamId=findTeam(event,rest.slice(1).join(' ')).id;rankingKind='membros';}
   else if(!['equipes','membros'].includes(mode))throw userError('Use `zero.gincana ranking [equipes|membros|equipe <nome ou #>]`.');
   const s=await newScreen(message,{page:'ranking',rankingKind,rankingTeamId});
   const publicId=randomUUID().slice(0,12);publications.set(publicId,{guildId:message.guildId,channelId:message.channelId||message.channel?.id,eventId:event?.id,rankingKind,rankingTeamId,expires:Date.now()+3_600_000});
   const screen=buildScreen(s),raw=screen.components[0].toJSON();
   // A prévia é estática. A navegação passa para uma sessão privada independente.
   raw.components=raw.components.filter(component=>component.type!==1);
   const footerComponent=raw.components.pop();
   const box=new ContainerBuilder(raw).addActionRowComponents(row(new ButtonBuilder().setCustomId(`g2pub:${publicId}`).setLabel('🏆 Abrir ranking completo').setStyle(ButtonStyle.Primary)));
   box.addTextDisplayComponents(footerComponent);
   await message.channel.send({...payload(box),files:screen.files,flags:v2});return;
  }
  if(action==='missao'){
   const [sub,...tail]=rest;const verb=sub?.toLowerCase()||'listar';
   if(verb==='listar'){await openScreen(message,{page:'missions'});return;}
   if(verb==='ver'){const item=mission(event,tail[0]);await openScreen(message,{page:'mission',missionId:item.id});return;}
   await requireAccess(message.guild,message.author.id,message.channel,true);
   requireCurrentEvent(message.guildId,event?.id);
   if(verb==='criar'){
    const parsed=tokens(tail.join(' ')),points=parsed.pop(),title=parsed.join(' ');
    const id=operation(ctx,()=>createMission(message.guildId,event?.id,title,points));await sendText(message,publishCreatedMission(message.guildId,event?.id,id,{actorId:message.author.id,username:message.author.username}));return;
   }
   if(verb==='premiar'){await confirmMessage(message,s=>confirmAward(s,tail[0],tail.slice(1).join(' ')));return;}
   if(verb==='corrigir'){
    const item=mission(event,tail[0]),amount=tail.at(-1),team=findTeam(event,tail.slice(1,-1).join(' ')),award=item.awards.find(a=>a.teamId===team.id);
    if(!award)throw userError('Esta equipe ainda não recebeu prêmio desta missão.');
    await confirmMessage(message,s=>pending(s,{kind:'missioncorrection',requiresReason:true,missionId:item.id,teamId:team.id,amount,expected:JSON.stringify({points:award.points,reversedAt:award.reversedAt||null}),summary:`Corrigir prêmio da missão #${item.number}, equipe #${team.number}: **${award.reversedAt?0:award.points} → ${amount}** ponto(s) de bônus?\nA diferença será lançada em auditoria; o histórico original será mantido.`}));return;
   }
   if(['abrir','encerrar','cancelar'].includes(verb)){
    if(verb==='cancelar'){await confirmMessage(message,s=>{s.pending={id:randomUUID().slice(0,12),operationId:ctx.operationId,kind:'missioncancel',eventId:event?.id,missionId:tail[0],summary:`Cancelar a missão #${tail[0]}? Prêmios já concedidos não serão apagados.`,previousPage:'missions'};s.page='confirm'});return;}
    operation(ctx,()=>updateMission(message.guildId,event?.id,tail[0],verb));await sendText(message,'✅ Missão atualizada.');return;
   }
   throw userError('Use `zero.gincana missao listar|ver|criar|abrir|encerrar|premiar|cancelar`.');
  }
  if(adminActions.has(action)){await requireAccess(message.guild,message.author.id,message.channel,true);requireCurrentEvent(message.guildId,event?.id);}
  if(action==='criar'){if(!event)throw userError('Abra a gincana com zero.gincana abrir <nome> antes de criar as equipes.');const result=operation(ctx,()=>createTeam(message.guildId,rest.join(' ')));await flushTeams(message.guild);const created=findTeam(getEvent(message.guildId),result.teamId);await sendText(message,`✅ Equipe #${created.number} registrada. ${provisioningSummary(created)} O novo evento começa em preparação.`);return;}
  if(action==='remover'){await confirmMessage(message,s=>confirmDelete(s,rest.join(' ')));return;}
  if(action==='lider'){
   const team=findTeam(event,rest.slice(0,-1).join(' '));
   if(rest.at(-1)?.toLowerCase()==='remover'){
    await requireAccess(message.guild,message.author.id,message.channel,true);
    assignLeadership(message.guildId,event.id,team.id,'leader',null,{...ctx,admin:true});
    await flushTeams(message.guild);await sendText(message,'Liderança removida. O integrante continua na equipe.');return;
   }
   const id=await validateMember(message.guild,rest.at(-1)||'');await requireAccess(message.guild,message.author.id,message.channel,true);
   requireCurrentEvent(message.guildId,event?.id);
   operation({...ctx,target:team.id},()=>updateMember(message.guildId,event.id,team.id,'leader',id));await flushTeams(message.guild);await sendText(message,`✅ Líder definido. ${provisioningSummary(findTeam(getEvent(message.guildId),team.id))}`);return;
  }
  if(action==='pontos'){
   const [sub,...tail]=rest;const verb=sub?.toLowerCase();
   if(verb==='historico'){await openHistoryEntry(message,event?.id,tail.join(' ')||undefined);return;}
   if(verb==='estornar'){const tx=resolveTransaction(event,tail[0]);if(!tx)throw userError('Lançamento não encontrado.');await confirmMessage(message,s=>pending(s,{kind:'reversal',requiresReason:true,transactionId:tail[0],summary:`Estornar o lançamento \`${tail[0]}\` por compensação?\n**Lançamento original:**\n${transactionSummary(tx).slice(0,1000)}\nO histórico original será preservado. Os saldos atuais receberão a alteração inversa, sem alterar a participação nas equipes.`,previousPage:'history'}));return;}
   let input=[...tail],inlineReason;
   if(['bonus','bonusremover'].includes(verb)&&!/^\d+$/.test(input.at(-1)||'')){
    const parsed=tokens(input.join(' '));let at=-1;for(let n=parsed.length-2;n>0;n--)if(/^\d+$/.test(parsed[n])){at=n;break;}if(at<1)throw userError('Use bonus <equipe> <quantidade> [motivo].');inlineReason=parsed.slice(at+1).join(' ');input=parsed.slice(0,at+1);
   }
   const amount=input.pop(),target=input.join(' ');await confirmMessage(message,s=>confirmPoints(s,target,verb,amount,inlineReason));return;
  }
  if(action==='evento'){
   const [sub,...tail]=rest;const verb=sub?.toLowerCase()||'listar';
   if(['modelo','importar'].includes(verb)&&tail[0]?.toLowerCase()==='myroth'){await openEditionEntry(message,'template');return;}
   if(verb==='reabrir'&&tail[0]){await openEditionEntry(message,'reopen',findEvent(message.guildId,tail[0]).id);return;}
   if(verb==='editar'&&tail.length===1&&readEvents(message.guildId).some(e=>e.id===tail[0])){await openEditionEntry(message,'edit',tail[0]);return;}
   if(verb==='historico'){await openEditionEntry(message,'history',tail[0]?findEvent(message.guildId,tail[0]).id:event?.id);return;}
   if(verb==='listar'){await openScreen(message,{page:'events'});return;}
   if(verb==='criar'){const id=operation(ctx,()=>createEvent(message.guildId,tail.join(' ')));await sendText(message,`✅ Evento criado em preparação. ID: \`${id}\``);return;}
   if(verb==='editar'){const target=readEvents(message.guildId).find(e=>e.id===tail[0]);operation(ctx,()=>editEvent(message.guildId,target?.id||event?.id,(target?tail.slice(1):tail).join(' ').replace(/^"(.*)"$/,'$1'),target?.description||event?.description||''));await sendText(message,'✅ Nome do evento atualizado. Descrição pode ser alterada pelo painel.');return;}
   if(verb==='selecionar'){operation(ctx,()=>activateEvent(message.guildId,findEvent(message.guildId,tail.join(' ')).id));await sendText(message,'✅ Evento corrente selecionado.');return;}
   if(['iniciar','finalizar','reabrir','pausar','retomar','arquivar'].includes(verb)){if(verb==='reabrir'&&!isOwner(message.guild,message.author.id))throw userError('Somente os donos podem reabrir.');await confirmMessage(message,s=>confirmEvent(s,verb));return;}
   throw userError('Use `zero.gincana evento listar|criar|selecionar|iniciar|pausar|retomar|finalizar|arquivar|reabrir|historico`.');
  }
  await sendText(message,'Subcomando não reconhecido. '+commandUsage('gincana',args));await ajudaCommand.execute(message);
 }catch(error){void reportCommandError(error,message,{command:'gincana',operationId:auditId});await sendText(message,guidedError(error,message,{command:'gincana',args}));}
 finally { try { const warning=await auditOperation(message.guild,auditId);if(warning)await sendText(message,warning); } catch(error) { void reportCommandError(error,message,{command:'gincana',action:'audit'}); /* O ledger continua sendo a fonte de verdade. */ } }
}
