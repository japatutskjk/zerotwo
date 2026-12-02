import { changeEvents, readEvents } from '../../services/gincanaStore.js';
import { changePoints, findTeam, pointMemberId, pointAmount, teamPoints } from '../../services/gincanaService.js';
import { ensureMutable } from './eventService.js';
import { operation, normalizeOperationId } from './operationContext.js';
import { userError } from '../../services/chatPrompt.js';
import {escapeMarkdown} from 'discord.js';
export function adjustmentReason(value){const reason=String(value||'').trim();if(!reason||reason.length>400||reason.includes('\0'))throw userError('Informe um motivo de 1 a 400 caracteres para o ajuste manual.');return reason;}
export function resolveTransaction(event,value){if(typeof value!=='string'||!value)return;return event?.transactions.find(tx=>tx.id===value||tx.transactionId===value||tx.operationId===normalizeOperationId(value));}
export function previewPoints(event, target, action, input) {
  ensureMutable(event, true);
  const amount = pointAmount(String(input));
  const bonus = ['bonus', 'bonusremover'].includes(action);
  const sign = ['remover', 'bonusremover'].includes(action) ? -1 : 1;
  if (!['add', 'remover', 'bonus', 'bonusremover'].includes(action)) throw userError('Use add, remover, bonus ou bonusremover.');
  const userId = bonus ? null : pointMemberId(event,target);
  const team = userId ? event.teams.find(t => t.members.includes(userId)) : findTeam(event, target);
  if (!team) throw userError('Essa pessoa não pertence a uma equipe do evento.');
  const ids = bonus ? [] : userId ? [userId] : [...team.members];
  if (!bonus && !ids.length) throw userError('A equipe está vazia.');
  const values = bonus ? [(team.bonus || 0) + sign * amount] : ids.map(id => (event.scores[id] || 0) + sign * amount);
  if (values.some(v => !Number.isSafeInteger(v) || Math.abs(v) > 1e12)) throw userError('Saldo ultrapassa o limite de ±1 trilhão.');
  return { eventId: event.id, teamId: team.id, userId, target: bonus || !userId ? team.id : userId, action, amount, ids: ids.sort(), bonus, sign, before: bonus ? team.bonus || 0 : Object.fromEntries(ids.map(id => [id, event.scores[id] || 0])), totalBefore: teamPoints(event, team), impact: sign * amount * (bonus ? 1 : ids.length) };
}
export function applyPoints(guildId, request, context) {
  if(context.manual)context={...context,reason:adjustmentReason(context.reason),reasonPrivate:true};
  context={...context,legacyOperationId:context.operationId?.startsWith('message:')?context.operationId:context.legacyOperationId,operationId:normalizeOperationId(context.operationId)};
  return operation(context, () => {
    const event = readEvents(guildId).find(e => e.id === request.eventId);
    if (event?.operations[context.operationId]) return event.operations[context.operationId].result;
    const fresh = previewPoints(event, request.target, request.action, request.amount);
    if (JSON.stringify(fresh) !== JSON.stringify(request)) throw userError('Equipe, integrantes ou pontos mudaram. Refaça a operação para confirmar o impacto atualizado.');
    if (!request.bonus) return changePoints(guildId, request.eventId, request.target, request.action, request.amount);
    return changeEvents(guildId, events => {
      const stored = events.find(e => e.id === request.eventId);
      ensureMutable(stored, true);
      const team = findTeam(stored, request.teamId);
      team.bonus = (team.bonus || 0) + request.sign * request.amount;
      return 1;
    });
  });
}
export function history(event, target) {
  if (!event) throw userError('Nenhum evento criado. Crie um evento antes de consultar o histórico.');
  if (!target) return [...(event?.transactions || [])].reverse();
  const userId = pointMemberId({teams:[...event.teams,...event.deletedTeams]},target);
  const team = userId ? null : findTeam({ ...event, teams: [...event.teams, ...event.deletedTeams] }, target);
  return [...event.transactions].reverse().filter(tx => userId ? JSON.stringify(tx.before?.scores?.[userId]) !== JSON.stringify(tx.after?.scores?.[userId]) : tx.target === team.id || JSON.stringify(tx.before?.teams?.find(t => t.id === team.id)) !== JSON.stringify(tx.after?.teams?.find(t => t.id === team.id)) || [...new Set([...(tx.before?.teams?.find(t=>t.id===team.id)?.members||[]),...(tx.after?.teams?.find(t=>t.id===team.id)?.members||[])])].some(id=>(tx.before?.scores?.[id]||0)!==(tx.after?.scores?.[id]||0)));
}
export function transactionSummary(tx,{privateReasons=false}={}) {
  if(tx.type==='replacement-request'){const previous=new Set((tx.before?.leadershipRequests||[]).map(r=>r.id)),r=tx.after?.leadershipRequests?.find(r=>!previous.has(r.id));return r?`Solicitação ${r.protocol} aguarda staff. Consulte zero.gincana solicitacoes em painel privado.`:'Solicitação registrada; detalhes privados preservados.';}
  const ids=[...new Set([...Object.keys(tx.before?.scores||{}),...Object.keys(tx.after?.scores||{})])];
  const changed=ids.filter(id=>(tx.before?.scores?.[id]||0)!==(tx.after?.scores?.[id]||0));
  const scores=changed.slice(0,3).map(id=>`<@${id}>: ${tx.before?.scores?.[id]||0} → ${tx.after?.scores?.[id]||0}`).join('; ');
  const changedBonus=(tx.after?.teams||[]).filter(t=>(tx.before?.teams?.find(b=>b.id===t.id)?.bonus||0)!==(t.bonus||0));
  const bonus=changedBonus.slice(0,3).map(t=>`Bônus #${t.number}: ${tx.before?.teams?.find(b=>b.id===t.id)?.bonus||0} → ${t.bonus||0}`).join('; ')+(changedBonus.length>3?` (+${changedBonus.length-3} equipe(s))`:'');
  const state=tx.before?.status!==tx.after?.status?`${tx.before?.status||'novo'} → ${tx.after?.status}`:'';
  return [scores+(changed.length>3?` (+${changed.length-3} pessoa(s))`:''),bonus,state,tx.reason?(privateReasons?`Motivo: ${escapeMarkdown(tx.reason)}`:'Motivo registrado; consulte o histórico privado da staff.'):''].filter(Boolean).join('\n')||'Atualização de estrutura/missão (detalhes preservados no lançamento).';
}
export function reverseTransaction(guildId, eventId, transactionId, context) {
  if(context.manual)context={...context,reason:adjustmentReason(context.reason),reasonPrivate:true};
  return operation({ ...context, type: 'reversal', reason: `${context.reason?context.reason+' • ':''}Estorno de ${transactionId}` }, () => changeEvents(guildId, events => {
    const event=events.find(e=>e.id===eventId);ensureMutable(event,true);
    event.reversedTransactions??={};
    const tx=resolveTransaction(event,transactionId);
    if(!tx||!['points','bonus','award'].includes(tx.type))throw userError('Somente lançamentos de pontos, bônus e prêmios podem ser estornados.');
    if(event.reversedTransactions[tx.id])throw userError('Este lançamento já foi estornado.');
    const belongs=award=>typeof award.operationId==='string'&&(award.operationId===tx.id||(typeof tx.operationId==='string'&&normalizeOperationId(award.operationId)===tx.operationId));
    if(tx.type==='award'&&event.missions.some(m=>m.awards.some(a=>belongs(a)&&a.corrections?.length)))throw userError('Este prêmio já foi corrigido. Use `zero.gincana missao corrigir <id> <equipe> <novo valor>`; zero remove o prêmio atual.');
    const ids=[...new Set([...Object.keys(tx.before?.scores||{}),...Object.keys(tx.after?.scores||{})])];
    const deltas=ids.map(id=>[id,(tx.after?.scores?.[id]||0)-(tx.before?.scores?.[id]||0)]).filter(([,delta])=>delta!==0);
    const bonuses=(tx.after?.teams||[]).map(team=>[team.id,(team.bonus||0)-(tx.before?.teams?.find(t=>t.id===team.id)?.bonus||0)]).filter(([,delta])=>delta!==0);
    const values=deltas.map(([id,delta])=>[id,(event.scores[id]||0)-delta]);
    const bonusValues=bonuses.map(([id,delta])=>{
      const team=[...event.teams,...event.deletedTeams].find(t=>t.id===id);if(!team)throw userError('Equipe original indisponível para estorno.');return [team,(team.bonus||0)-delta];
    });
    if([...values.map(([,v])=>v),...bonusValues.map(([,v])=>v)].some(v=>!Number.isSafeInteger(v)||Math.abs(v)>1e12))throw userError('Estorno ultrapassa o limite de saldo.');
    for(const [id,value] of values)event.scores[id]=value;
    for(const [team,value] of bonusValues)team.bonus=value;
    if(tx.type==='award')for(const item of event.missions)for(const award of item.awards)if(belongs(award))award.reversedAt=new Date().toISOString();
    event.reversedTransactions[tx.id]={operationId:context.operationId,transactionId:tx.transactionId||tx.id,at:new Date().toISOString()};
    return transactionId;
  }));
}
