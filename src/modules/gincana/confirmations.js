import { updateMember, deleteTeam, leaveTeam } from './teamService.js';
import { getEvent, findTeam } from '../../services/gincanaService.js';
import { isOwner, resetGincanaConfig } from '../../services/guildConfig.js';
import { userError } from '../../services/chatPrompt.js';
import { pending } from './session.js';
import { previewPoints, applyPoints, reverseTransaction, adjustmentReason } from './pointsService.js';
import { requestScoreboard } from './scoreboardService.js';
import { operation } from './operationContext.js';
import { transitionEvent } from './eventService.js';
import { updateMission } from './missionService.js';
import { transferMember, requestRepair, restoreTeam, editTeam, teamFingerprint } from './teamService.js';
export function confirmPoints(s,target,action,amount,reason){
  const event=getEvent(s.guildId),request=previewPoints(event,target,action,amount),team=findTeam(event,request.teamId);
  const signed=`${request.sign===1?'+':'−'}${request.amount}`;
  pending(s,{kind:'points',request,summary:`**Confirmar pontuação • #${team.number} ${team.name.replace(/[@`*_~]/g,'')}**\n${request.bonus?`${signed} de bônus fixo da equipe (sem mudar os saldos individuais).`:request.userId?`${signed} ponto(s) somente para <@${request.userId}>.`:`${signed} por integrante × ${request.ids.length} integrantes = ${request.impact>=0?'+':''}${request.impact} no total da equipe.`}\nTotal atual: **${request.totalBefore}** → **${request.totalBefore+request.impact}**\nSe participantes, saldos ou estado mudarem, esta confirmação será recusada.`});
  s.pending.requiresReason=true;if(reason!==undefined)s.pending.reason=adjustmentReason(reason);
}
export function confirmDelete(s,target){const event=getEvent(s.guildId),team=findTeam(event,target);pending(s,{kind:'delete',teamId:team.id,expectedTeam:teamFingerprint(team),summary:`Arquivar **#${team.number} ${team.name.replace(/[@`*_~]/g,'')}** e seus ${team.members.length} integrantes?\nTotal: ${team.members.reduce((n,id)=>n+(event.scores[id]||0),team.bonus||0)} · bônus: ${team.bonus||0}.\nCargo: ${team.roleId||'não criado'} · canal: ${team.textChannelId||'não criado'}.\nCargos de participantes serão revogados e o canal gerenciado ficará restrito à staff. Canal, mensagens, pontos pessoais e histórico serão preservados; nada será apagado fisicamente.`});}
export function confirmEvent(s,action){const event=getEvent(s.guildId);if(!event)throw userError('Nenhum evento criado.');pending(s,{kind:'event',action,requiresReason:action==='reabrir',summary:`Confirmar **${action}** o evento **${event.name.replace(/[@`*_~]/g,'')}**?${action==='finalizar'?'\nA classificação será congelada e o evento ficará somente para leitura.':''}${action==='reabrir'?'\nSomente um dono pode reabrir. Voltará pausado; o histórico anterior será mantido.':''}`});}
export function confirmAward(s,missionId,target){const team=findTeam(getEvent(s.guildId),target);pending(s,{kind:'award',missionId,teamId:team.id,summary:`Confirmar prêmio da missão **#${missionId}** à equipe **#${team.number} ${team.name.replace(/[@`*_~]/g,'')}**?\nO prêmio será bônus fixo e não poderá ser distribuído duas vezes para esta equipe.`});}
export function executeConfirmation(s,guild,userId){
 const p=s.pending;if(!p)throw userError('Confirmação expirada.');
 if(p.done)return p.result;
 if(getEvent(s.guildId)?.id!==p.eventId)throw userError('O evento ativo mudou. Refaça a operação.');
 const current=getEvent(s.guildId),selected=[...(current?.teams||[]),...(current?.deletedTeams||[])].find(t=>t.id===p.teamId);
 if(p.expectedTeam&&(!selected||teamFingerprint(selected)!==p.expectedTeam))throw userError('A equipe mudou. Revise a confirmação novamente.');
 if(p.expectedDestination&&teamFingerprint(findTeam(current,p.destinationId))!==p.expectedDestination)throw userError('O destino mudou. Revise a transferência.');
 if(p.requiresReason&&(!s.private||!p.reason))throw userError('Informe o motivo e confirme no painel privado.');
 const context={actorId:userId,operationId:p.operationId,type:p.kind,target:p.teamId||p.request?.target,manual:!!p.requiresReason,reason:p.requiresReason?adjustmentReason(p.reason):undefined,reasonPrivate:!!p.requiresReason};
 const result=operation(context,()=>{
  if(p.kind==='resetconfig'){
   if(!isOwner(guild,userId))throw userError('Somente o dono do bot ou do servidor pode redefinir configurações.');
   return resetGincanaConfig(s.guildId);
  }
  if(p.kind==='scoreboardrepair')return requestScoreboard(s.guildId,p.eventId,{repair:true,adoptMessageId:p.adoptMessageId});
  if(p.kind==='points')return applyPoints(s.guildId,p.request,context);
  if(p.kind==='reversal')return reverseTransaction(s.guildId,p.eventId,p.transactionId,context);
  if(p.kind==='delete')return deleteTeam(s.guildId,p.eventId,p.teamId);
  if(p.kind==='leave')return leaveTeam(s.guildId,p.eventId,p.teamId,userId);
  if(p.kind==='removemember')return updateMember(s.guildId,p.eventId,p.teamId,'remove',p.userId);
  if(p.kind==='transfermember')return transferMember(s.guildId,p.eventId,p.teamId,p.userId,p.destinationId);
  if(p.kind==='repairteam')return requestRepair(s.guildId,p.eventId,p.teamId);
  if(p.kind==='restoreteam')return restoreTeam(s.guildId,p.eventId,p.teamId);
  if(p.kind==='editteam')return editTeam(s.guildId,p.eventId,p.teamId,p.values);
  if(p.kind==='event')return transitionEvent(s.guildId,p.eventId,p.action,isOwner(guild,userId),context.reason);
  if(p.kind==='award')return updateMission(s.guildId,p.eventId,p.missionId,'premiar',p.teamId,context);
  if(p.kind==='missioncorrection')return updateMission(s.guildId,p.eventId,p.missionId,'corrigir',{teamId:p.teamId,amount:p.amount,expected:p.expected},context);
  throw userError('Operação não reconhecida.');
 });
 p.done=true;p.result=result;return result;
}
